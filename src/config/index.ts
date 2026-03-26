import 'dotenv/config';

export const config = {
  databaseUrl: process.env.DATABASE_URL || 'postgresql://crawler:crawler_secret@localhost:5433/goparty_crawler',
  backendDatabaseUrl: process.env.BACKEND_DATABASE_URL || 'postgresql://goparty:goparty_secret@localhost:5432/goparty',
  crawl: {
    city: process.env.CRAWL_CITY || 'Blumenau',
    baseUrl: process.env.CRAWL_BASE_URL || 'https://www.pensanoevento.com.br',
    schedule: process.env.CRAWL_SCHEDULE || '0 6 * * *',
    maxConcurrency: parseInt(process.env.MAX_CONCURRENCY || '2', 10),
    requestDelayMs: parseInt(process.env.REQUEST_DELAY_MS || '1000', 10),
  },
  nominatim: {
    userAgent: process.env.NOMINATIM_USER_AGENT || 'GoPartyCrawler/1.0',
    baseUrl: 'https://nominatim.openstreetmap.org',
  },
  logLevel: process.env.LOG_LEVEL || 'info',
} as const;

export const SOURCE_SITE = 'pensanoevento.com.br';

export const EVENT_TYPES = ['Baladas', 'Shows', 'Eventos'] as const;
export type PensaEventType = (typeof EVENT_TYPES)[number];
