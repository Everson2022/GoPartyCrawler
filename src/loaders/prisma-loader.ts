import { PrismaClient } from '@prisma/client';
import type { TransformedEvent } from '../transformers/event.transformer.js';
import type { TransformedVenue } from '../transformers/venue.transformer.js';
import type { ScrapedEvent } from '../types/scraped-event.js';
import { SOURCE_SITE } from '../config/index.js';
import { computeDataHash } from '../utils/dedup.js';
import { logger } from '../utils/logger.js';

const prisma = new PrismaClient();

export interface LoadResult {
  created: number;
  updated: number;
  skipped: number;
}

export async function connectDb(): Promise<void> {
  await prisma.$connect();
  logger.info('Connected to staging database');
}

export async function disconnectDb(): Promise<void> {
  await prisma.$disconnect();
  logger.info('Disconnected from staging database');
}

export async function upsertStaged(
  event: TransformedEvent,
  scraped: ScrapedEvent,
  venue: TransformedVenue,
): Promise<'created' | 'updated' | 'skipped'> {
  const dataHash = computeDataHash(scraped);

  const existing = await prisma.stagedEvent.findUnique({
    where: {
      sourceSite_sourceId: {
        sourceSite: SOURCE_SITE,
        sourceId: scraped.sourceId,
      },
    },
  });

  if (existing) {
    if (existing.dataHash === dataHash) {
      await prisma.stagedEvent.update({
        where: { id: existing.id },
        data: { lastCrawledAt: new Date() },
      });
      logger.debug(`Skipped (unchanged): ${event.title}`);
      return 'skipped';
    }

    // Data changed — update and reset syncedAt so it gets re-synced
    await prisma.stagedEvent.update({
      where: { id: existing.id },
      data: {
        dataHash,
        title: event.title,
        description: event.description,
        locationName: event.locationName,
        address: event.address,
        imageUrl: event.imageUrl,
        category: event.category,
        date: event.date,
        startTime: event.startTime,
        latitude: event.latitude,
        longitude: event.longitude,
        price: event.price,
        isFree: event.isFree,
        tags: event.tags,
        galleryUrls: event.galleryUrls,
        venueName: venue.name,
        venueAddress: venue.address,
        venueCategory: venue.category,
        venuePhone: venue.phone,
        venueInstagram: venue.instagramHandle,
        syncedAt: null,
        lastCrawledAt: new Date(),
      },
    });

    logger.info(`Updated (staging): ${event.title}`);
    return 'updated';
  }

  // New event
  await prisma.stagedEvent.create({
    data: {
      sourceId: scraped.sourceId,
      sourceSite: SOURCE_SITE,
      sourceUrl: scraped.sourceUrl,
      dataHash,
      title: event.title,
      description: event.description,
      locationName: event.locationName,
      address: event.address,
      imageUrl: event.imageUrl,
      category: event.category,
      date: event.date,
      startTime: event.startTime,
      latitude: event.latitude,
      longitude: event.longitude,
      price: event.price,
      isFree: event.isFree,
      tags: event.tags,
      galleryUrls: event.galleryUrls,
      venueName: venue.name,
      venueAddress: venue.address,
      venueCategory: venue.category,
      venuePhone: venue.phone,
      venueInstagram: venue.instagramHandle,
      lastCrawledAt: new Date(),
    },
  });

  logger.info(`Created (staging): ${event.title}`);
  return 'created';
}

export async function loadAll(
  events: Array<{ transformed: TransformedEvent; scraped: ScrapedEvent; venue: TransformedVenue }>,
): Promise<LoadResult> {
  const result: LoadResult = { created: 0, updated: 0, skipped: 0 };

  for (const item of events) {
    try {
      const action = await upsertStaged(item.transformed, item.scraped, item.venue);
      result[action]++;
    } catch (err) {
      logger.error(`Failed to stage event: ${item.transformed.title}`, { error: err });
      result.skipped++;
    }
  }

  return result;
}
