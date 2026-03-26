import * as cheerio from 'cheerio';
import type { ScrapedEvent, ScrapedOffer, ScrapedLocation } from '../types/scraped-event.js';
import type { PensaEventType } from '../config/index.js';
import { logger } from '../utils/logger.js';

interface SchemaOrgEvent {
  '@type': string;
  name?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  image?: string | string[];
  location?: {
    '@type'?: string;
    name?: string;
    address?: {
      '@type'?: string;
      streetAddress?: string;
      addressLocality?: string;
      addressRegion?: string;
      postalCode?: string;
      addressCountry?: string;
    };
  };
  offers?: SchemaOrgOffer | SchemaOrgOffer[];
  organizer?: {
    name?: string;
  };
}

interface SchemaOrgOffer {
  '@type'?: string;
  name?: string;
  price?: string | number;
  priceCurrency?: string;
  availability?: string;
  url?: string;
}

export function extractSchemaOrg(
  html: string,
  sourceUrl: string,
  eventType: PensaEventType,
): ScrapedEvent | null {
  const $ = cheerio.load(html);

  const jsonLdScripts = $('script[type="application/ld+json"]');
  let eventData: SchemaOrgEvent | null = null;

  jsonLdScripts.each((_, el) => {
    try {
      const raw = $(el).html();
      if (!raw) return;
      const parsed = JSON.parse(raw);

      if (parsed['@type'] === 'Event') {
        eventData = parsed;
      } else if (Array.isArray(parsed)) {
        const found = parsed.find((item: { '@type'?: string }) => item['@type'] === 'Event');
        if (found) eventData = found;
      }
    } catch {
      // skip invalid JSON-LD
    }
  });

  if (!eventData) {
    logger.warn('No Schema.org Event found', { url: sourceUrl });
    return null;
  }

  const data = eventData as SchemaOrgEvent;

  const sourceId = extractSourceId(sourceUrl);
  if (!sourceId) {
    logger.warn('Could not extract sourceId from URL', { url: sourceUrl });
    return null;
  }

  const title = cleanTitle(data.name?.trim());
  if (!title) {
    logger.warn('Event has no title', { url: sourceUrl });
    return null;
  }

  const location = extractLocation(data);
  const offers = extractOffers(data);
  const images = extractImages(data);

  return {
    sourceId,
    sourceUrl,
    eventType,
    title,
    description: data.description?.trim() || '',
    startDate: data.startDate || '',
    endDate: data.endDate,
    imageUrl: images[0] || '',
    galleryUrls: images.slice(1),
    location,
    offers,
    tags: [],
    phone: undefined,
    instagramHandle: undefined,
  };
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#039;/g, "'");
}

function cleanTitle(title: string | undefined): string | undefined {
  if (!title) return title;
  return decodeHtmlEntities(title.replace(/\s*\|\s*Pensanoevento$/i, '').trim());
}

function extractSourceId(url: string): string | null {
  // URL pattern: /sitev2/eventos/[ID]/[slug]
  const match = url.match(/\/eventos\/(\d+)\//);
  return match ? match[1] : null;
}

function extractLocation(data: SchemaOrgEvent): ScrapedLocation {
  const loc = data.location;
  const addr = loc?.address;

  const parts: string[] = [];
  if (addr?.streetAddress) parts.push(addr.streetAddress);
  if (addr?.addressLocality) parts.push(addr.addressLocality);
  if (addr?.addressRegion) parts.push(addr.addressRegion);
  if (addr?.postalCode) parts.push(addr.postalCode);

  return {
    name: loc?.name?.trim() || 'Local não informado',
    streetAddress: addr?.streetAddress,
    city: addr?.addressLocality,
    state: addr?.addressRegion,
    postalCode: addr?.postalCode,
    fullAddress: parts.join(', ') || 'Endereço não informado',
  };
}

function extractOffers(data: SchemaOrgEvent): ScrapedOffer[] {
  if (!data.offers) return [];

  const rawOffers = Array.isArray(data.offers) ? data.offers : [data.offers];

  return rawOffers
    .filter((o) => o.price !== undefined)
    .map((o) => ({
      name: o.name || 'Ingresso',
      price: parseFloat(String(o.price)) || 0,
      currency: o.priceCurrency || 'BRL',
      availability: o.availability,
    }));
}

function extractImages(data: SchemaOrgEvent): string[] {
  if (!data.image) return [];
  if (typeof data.image === 'string') return [data.image];
  if (Array.isArray(data.image)) return data.image.filter((i) => typeof i === 'string');
  return [];
}
