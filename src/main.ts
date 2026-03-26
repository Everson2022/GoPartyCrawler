import 'dotenv/config';
import { Cron } from 'croner';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { discoverEventUrls } from './crawlers/listing.crawler.js';
import { extractEventDetails } from './crawlers/detail.crawler.js';
import { transformEvent } from './transformers/event.transformer.js';
import { transformVenue } from './transformers/venue.transformer.js';
import { geocode } from './loaders/geocoder.js';
import { connectDb, disconnectDb, loadAll } from './loaders/prisma-loader.js';
import { syncToBackend } from './sync/sync.js';

async function runCrawl(): Promise<void> {
  const startTime = Date.now();
  logger.info('=== GoPartyCrawler starting ===');
  logger.info(`City: ${config.crawl.city}`);

  try {
    await connectDb();

    // Phase 1: Discover event URLs
    logger.info('--- Phase 1: Discovering event URLs ---');
    const discovered = await discoverEventUrls();

    if (discovered.length === 0) {
      logger.warn('No events discovered. Exiting.');
      await disconnectDb();
      return;
    }

    // Phase 2: Extract event details
    logger.info('--- Phase 2: Extracting event details ---');
    const scrapedEvents = await extractEventDetails(discovered);

    if (scrapedEvents.length === 0) {
      logger.warn('No events extracted. Exiting.');
      await disconnectDb();
      return;
    }

    // Phase 3: Transform and geocode
    logger.info('--- Phase 3: Transforming and geocoding ---');
    const loadItems: Array<{
      transformed: ReturnType<typeof transformEvent> & {};
      scraped: (typeof scrapedEvents)[0];
      venue: ReturnType<typeof transformVenue>;
    }> = [];

    for (const scraped of scrapedEvents) {
      const coords = await geocode(scraped.location.fullAddress);

      const transformed = transformEvent(scraped, coords);
      if (!transformed) continue;

      const venue = transformVenue(scraped, coords);
      loadItems.push({ transformed, scraped, venue });
    }

    // Phase 4: Load into staging database
    logger.info('--- Phase 4: Loading into staging ---');
    const stageResult = await loadAll(loadItems);

    logger.info(`Staging: ${stageResult.created} created, ${stageResult.updated} updated, ${stageResult.skipped} skipped`);

    // Phase 5: Sync to production database
    logger.info('--- Phase 5: Syncing to production ---');
    const syncResult = await syncToBackend();

    // Summary
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    logger.info('=== Crawl complete ===');
    logger.info(`Duration: ${elapsed}s`);
    logger.info(`Staging: ${stageResult.created} created, ${stageResult.updated} updated, ${stageResult.skipped} skipped`);
    logger.info(`Production: ${syncResult.eventsCreated} events created, ${syncResult.eventsUpdated} updated`);
    logger.info(`Production: ${syncResult.venuesCreated} venues created, ${syncResult.venuesReused} reused`);

    await disconnectDb();
  } catch (err) {
    logger.error('Crawl failed', { error: err });
    await disconnectDb();
    process.exit(1);
  }
}

// Entry point
const isScheduled = process.argv.includes('--scheduled');

if (isScheduled) {
  logger.info(`Scheduled mode: cron="${config.crawl.schedule}"`);

  // Run immediately on start
  runCrawl().catch((err) => logger.error('Initial crawl failed', { error: err }));

  // Schedule subsequent runs
  new Cron(config.crawl.schedule, () => {
    runCrawl().catch((err) => logger.error('Scheduled crawl failed', { error: err }));
  });

  logger.info('Scheduler active. Press Ctrl+C to stop.');
} else {
  // Single run mode
  runCrawl()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
