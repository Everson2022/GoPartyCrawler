import { config } from '../config/index.js';
import type { DiscoveredEvent } from './listing.crawler.js';
import type { ScrapedEvent } from '../types/scraped-event.js';
import { extractSchemaOrg } from '../extractors/schema-org.extractor.js';
import { enrichWithHtmlData } from '../extractors/html.extractor.js';
import { logger } from '../utils/logger.js';

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url: string, retries = 3): Promise<string> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'GoPartyCrawler/1.0 (+https://goparty.com)',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'pt-BR,pt;q=0.9',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`);
      }

      return await response.text();
    } catch (err) {
      if (attempt === retries) throw err;
      logger.warn(`Retry ${attempt}/${retries} for ${url}`, { error: err });
      await sleep(2000 * attempt);
    }
  }
  throw new Error(`Failed after ${retries} retries: ${url}`);
}

export async function extractEventDetails(
  discoveredEvents: DiscoveredEvent[],
): Promise<ScrapedEvent[]> {
  const events: ScrapedEvent[] = [];

  for (let i = 0; i < discoveredEvents.length; i++) {
    const discovered = discoveredEvents[i];
    logger.info(`Extracting [${i + 1}/${discoveredEvents.length}]: ${discovered.title}`);

    try {
      const html = await fetchWithRetry(discovered.url);
      const scraped = extractSchemaOrg(html, discovered.url, 'Eventos');

      if (scraped) {
        // Enrich with API data that we already have
        if (!scraped.location.name || scraped.location.name === 'Local não informado') {
          scraped.location.name = discovered.venueName;
        }

        const enriched = enrichWithHtmlData(html, scraped);
        events.push(enriched);
        logger.debug(`Extracted: ${enriched.title}`);
      } else {
        logger.warn(`No data extracted from: ${discovered.url}`);
      }
    } catch (err) {
      logger.error(`Failed to extract event from: ${discovered.url}`, { error: err });
    }

    // Rate limiting
    if (i < discoveredEvents.length - 1) {
      await sleep(config.crawl.requestDelayMs);
    }
  }

  logger.info(`Extraction complete: ${events.length}/${discoveredEvents.length} events extracted`);
  return events;
}
