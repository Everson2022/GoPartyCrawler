import { chromium } from 'playwright';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

export interface DiscoveredEvent {
  url: string;
  title: string;
  date: string;
  imageUrl: string;
  venueName: string;
  city: string;
  state: string;
}

interface ApiEvent {
  url: string;
  evento: string;
  data: string;
  dataDescricao: string;
  capaURL: string;
  local: string;
  cidade: string;
  estado: string;
  distance_km: number | null;
}

interface ApiResponse {
  data: ApiEvent[];
  meta: {
    path: string;
    per_page: number;
    next_cursor: string | null;
    prev_cursor: string | null;
  };
}

interface ApiTokens {
  csrfToken: string;
  cookies: string;
}

const BLUMENAU_CITY_ID = '9';

async function getApiTokens(): Promise<ApiTokens> {
  logger.info('Obtaining API tokens via browser...');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  let csrfToken = '';

  // Intercept the first API call to capture the CSRF token
  page.on('request', (request) => {
    if (request.url().includes('/api/eventos/busca') && !csrfToken) {
      csrfToken = request.headers()['x-csrf-token'] || '';
    }
  });

  await page.goto(
    `${config.crawl.baseUrl}/sitev2/eventos/busca?cidade=${encodeURIComponent(config.crawl.city)}`,
    { waitUntil: 'networkidle' },
  );

  const cookies = await page.context().cookies();
  const cookieString = cookies.map((c) => `${c.name}=${c.value}`).join('; ');

  await browser.close();

  if (!csrfToken) {
    throw new Error('Failed to obtain CSRF token');
  }

  logger.info('API tokens obtained');
  return { csrfToken, cookies: cookieString };
}

async function fetchApiPage(
  tokens: ApiTokens,
  cursor?: string,
): Promise<ApiResponse> {
  const url = new URL(`${config.crawl.baseUrl}/sitev2/api/eventos/busca`);
  url.searchParams.set('cidades[]', BLUMENAU_CITY_ID);
  if (cursor) {
    url.searchParams.set('cursor', cursor);
  }

  const response = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'x-csrf-token': tokens.csrfToken,
      'x-public-token': 'pne-site-api',
      Cookie: tokens.cookies,
      Referer: `${config.crawl.baseUrl}/sitev2/eventos/busca?cidade=${encodeURIComponent(config.crawl.city)}`,
    },
  });

  if (!response.ok) {
    throw new Error(`API returned ${response.status}: ${await response.text()}`);
  }

  return (await response.json()) as ApiResponse;
}

export async function discoverEventUrls(): Promise<DiscoveredEvent[]> {
  const discovered: DiscoveredEvent[] = [];
  const seenUrls = new Set<string>();

  // Step 1: Get CSRF token and cookies via a single browser visit
  const tokens = await getApiTokens();

  // Step 2: Paginate through the API
  let cursor: string | undefined;
  let pageNum = 0;

  do {
    pageNum++;
    const response = await fetchApiPage(tokens, cursor);

    for (const event of response.data) {
      if (!seenUrls.has(event.url)) {
        seenUrls.add(event.url);
        discovered.push({
          url: event.url,
          title: event.evento,
          date: event.data,
          imageUrl: event.capaURL,
          venueName: event.local?.trim(),
          city: event.cidade,
          state: event.estado,
        });
      }
    }

    logger.info(`API page ${pageNum}: ${response.data.length} events (total: ${discovered.length})`);

    cursor = response.meta.next_cursor || undefined;

    // Small delay between API calls
    if (cursor) {
      await new Promise((r) => setTimeout(r, 300));
    }
  } while (cursor);

  logger.info(`Discovery complete: ${discovered.length} unique events found via API`);
  return discovered;
}
