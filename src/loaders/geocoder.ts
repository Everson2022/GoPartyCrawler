import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { normalizeAddress } from '../utils/dedup.js';

interface Coordinates {
  lat: number;
  lng: number;
}

const CACHE_FILE = 'geocode-cache.json';
const BLUMENAU_FALLBACK: Coordinates = { lat: -26.9194, lng: -49.0661 };

let cache: Record<string, Coordinates> = {};

function loadCache(): void {
  try {
    if (existsSync(CACHE_FILE)) {
      const data = readFileSync(CACHE_FILE, 'utf-8');
      cache = JSON.parse(data);
      logger.debug(`Geocode cache loaded: ${Object.keys(cache).length} entries`);
    }
  } catch {
    cache = {};
  }
}

function saveCache(): void {
  try {
    writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), 'utf-8');
  } catch (err) {
    logger.error('Failed to save geocode cache', { error: err });
  }
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function geocode(address: string): Promise<Coordinates> {
  if (Object.keys(cache).length === 0) {
    loadCache();
  }

  const normalized = normalizeAddress(address);
  if (cache[normalized]) {
    logger.debug(`Geocode cache hit: ${address}`);
    return cache[normalized];
  }

  try {
    // Rate limit: 1 request per second for Nominatim
    await sleep(1100);

    const params = new URLSearchParams({
      q: address,
      format: 'json',
      limit: '1',
      countrycodes: 'br',
    });

    const response = await fetch(`${config.nominatim.baseUrl}/search?${params}`, {
      headers: {
        'User-Agent': config.nominatim.userAgent,
      },
    });

    if (!response.ok) {
      throw new Error(`Nominatim returned ${response.status}`);
    }

    const results = (await response.json()) as Array<{ lat: string; lon: string }>;

    if (results.length > 0) {
      const coords: Coordinates = {
        lat: parseFloat(results[0].lat),
        lng: parseFloat(results[0].lon),
      };

      cache[normalized] = coords;
      saveCache();

      logger.debug(`Geocoded: ${address} → ${coords.lat}, ${coords.lng}`);
      return coords;
    }

    logger.warn(`Nominatim returned no results for: ${address}`);
  } catch (err) {
    logger.warn(`Geocoding failed for: ${address}`, { error: err });
  }

  // Fallback to Blumenau center
  cache[normalized] = BLUMENAU_FALLBACK;
  saveCache();
  return BLUMENAU_FALLBACK;
}
