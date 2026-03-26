import { PrismaClient } from '@prisma/client';
import pg from 'pg';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

const prisma = new PrismaClient();

export interface SyncResult {
  eventsCreated: number;
  eventsUpdated: number;
  venuesCreated: number;
  venuesReused: number;
}

export async function syncToBackend(): Promise<SyncResult> {
  const result: SyncResult = {
    eventsCreated: 0,
    eventsUpdated: 0,
    venuesCreated: 0,
    venuesReused: 0,
  };

  const pool = new pg.Pool({ connectionString: config.backendDatabaseUrl });

  try {
    // Get all unsynced staged events
    const pending = await prisma.stagedEvent.findMany({
      where: { syncedAt: null },
      orderBy: { date: 'asc' },
    });

    if (pending.length === 0) {
      logger.info('Sync: nothing to sync');
      return result;
    }

    logger.info(`Sync: ${pending.length} events to sync`);

    const venueCache = new Map<string, string>(); // venueKey → venueId

    for (const staged of pending) {
      try {
        // 1. Upsert venue in production DB
        const venueKey = staged.venueName.trim().toLowerCase();
        let venueId = venueCache.get(venueKey);

        if (!venueId) {
          venueId = await upsertVenue(pool, staged);
          const isNew = venueId.startsWith('new:');
          if (isNew) {
            venueId = venueId.slice(4);
            result.venuesCreated++;
          } else {
            result.venuesReused++;
          }
          venueCache.set(venueKey, venueId);
        }

        // 2. Upsert event in production DB
        const eventAction = await upsertEvent(pool, staged);
        if (eventAction === 'created') result.eventsCreated++;
        else result.eventsUpdated++;

        // 3. Mark as synced
        await prisma.stagedEvent.update({
          where: { id: staged.id },
          data: { syncedAt: new Date() },
        });
      } catch (err) {
        logger.error(`Sync failed for: ${staged.title}`, { error: err });
      }
    }
  } finally {
    await pool.end();
  }

  return result;
}

async function upsertVenue(
  pool: pg.Pool,
  staged: {
    venueName: string;
    venueAddress: string;
    venueCategory: string;
    latitude: number;
    longitude: number;
    imageUrl: string;
    venuePhone: string | null;
    venueInstagram: string | null;
  },
): Promise<string> {
  // Try to find existing venue
  const existing = await pool.query(
    `SELECT id FROM venues WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) LIMIT 1`,
    [staged.venueName],
  );

  if (existing.rows.length > 0) {
    return existing.rows[0].id;
  }

  // Create new venue
  const insertResult = await pool.query(
    `INSERT INTO venues (id, name, description, address, "imageUrl", category, latitude, longitude, phone, "instagramHandle", "createdAt", "updatedAt")
     VALUES (gen_random_uuid(), $1, $2, $3, $4, $5::text::"VenueCategory", $6, $7, $8, $9, NOW(), NOW())
     RETURNING id`,
    [
      staged.venueName.trim(),
      `Local de eventos em Blumenau`,
      staged.venueAddress,
      staged.imageUrl,
      staged.venueCategory,
      staged.latitude,
      staged.longitude,
      staged.venuePhone,
      staged.venueInstagram,
    ],
  );

  logger.info(`Sync: created venue "${staged.venueName}" (${insertResult.rows[0].id})`);
  return `new:${insertResult.rows[0].id}`;
}

async function upsertEvent(
  pool: pg.Pool,
  staged: {
    sourceId: string;
    sourceSite: string;
    sourceUrl: string;
    title: string;
    description: string;
    locationName: string;
    address: string;
    imageUrl: string;
    category: string;
    date: Date;
    startTime: string;
    latitude: number;
    longitude: number;
    price: number;
    isFree: boolean;
    tags: string[];
    galleryUrls: string[];
  },
): Promise<'created' | 'updated'> {
  // Check if event already exists by matching sourceUrl in title+date
  // We use locationName + date + startTime as natural key since we don't have crawl_sources in prod
  const existing = await pool.query(
    `SELECT id FROM events WHERE title = $1 AND date = $2 AND "startTime" = $3 LIMIT 1`,
    [staged.title, staged.date, staged.startTime],
  );

  if (existing.rows.length > 0) {
    // Update existing event
    await pool.query(
      `UPDATE events SET
        description = $1, "locationName" = $2, address = $3, "imageUrl" = $4,
        category = $5::text::"EventCategory", latitude = $6, longitude = $7,
        price = $8, "isFree" = $9, tags = $10, "galleryUrls" = $11, "updatedAt" = NOW()
       WHERE id = $12`,
      [
        staged.description,
        staged.locationName,
        staged.address,
        staged.imageUrl,
        staged.category,
        staged.latitude,
        staged.longitude,
        staged.price,
        staged.isFree,
        staged.tags,
        staged.galleryUrls,
        existing.rows[0].id,
      ],
    );
    logger.debug(`Sync: updated event "${staged.title}"`);
    return 'updated';
  }

  // Create new event
  await pool.query(
    `INSERT INTO events (id, title, description, "locationName", address, "imageUrl",
      category, date, "startTime", latitude, longitude, price, "isFree",
      tags, "galleryUrls", "createdAt", "updatedAt")
     VALUES (gen_random_uuid(), $1, $2, $3, $4, $5,
      $6::text::"EventCategory", $7, $8, $9, $10, $11, $12,
      $13, $14, NOW(), NOW())`,
    [
      staged.title,
      staged.description,
      staged.locationName,
      staged.address,
      staged.imageUrl,
      staged.category,
      staged.date,
      staged.startTime,
      staged.latitude,
      staged.longitude,
      staged.price,
      staged.isFree,
      staged.tags,
      staged.galleryUrls,
    ],
  );

  logger.info(`Sync: created event "${staged.title}"`);
  return 'created';
}
