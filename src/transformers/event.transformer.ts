import type { EventCategory } from '../config/categories.js';
import type { ScrapedEvent } from '../types/scraped-event.js';
import { mapEventCategory } from '../config/categories.js';
import { transformPrice } from './price.transformer.js';
import { logger } from '../utils/logger.js';

export interface TransformedEvent {
  title: string;
  description: string;
  locationName: string;
  address: string;
  imageUrl: string;
  category: EventCategory;
  date: Date;
  startTime: string;
  latitude: number;
  longitude: number;
  price: number;
  isFree: boolean;
  tags: string[];
  galleryUrls: string[];
}

export function transformEvent(
  scraped: ScrapedEvent,
  coordinates: { lat: number; lng: number },
): TransformedEvent | null {
  if (!scraped.title || !scraped.startDate || !scraped.location.fullAddress) {
    logger.warn('Skipping event with missing required fields', {
      sourceId: scraped.sourceId,
      title: scraped.title,
    });
    return null;
  }

  const date = parseDate(scraped.startDate);
  if (!date) {
    logger.warn('Could not parse event date', {
      sourceId: scraped.sourceId,
      startDate: scraped.startDate,
    });
    return null;
  }

  const startTime = parseTime(scraped.startDate);
  const priceResult = transformPrice(scraped.offers);

  const tags = [...scraped.tags, ...priceResult.priceTags];

  return {
    title: scraped.title.trim(),
    description: scraped.description.trim() || `Evento em ${scraped.location.name}`,
    locationName: scraped.location.name,
    address: scraped.location.fullAddress,
    imageUrl: scraped.imageUrl || 'https://picsum.photos/seed/event/800/600',
    category: mapEventCategory(scraped.eventType),
    date,
    startTime,
    latitude: coordinates.lat,
    longitude: coordinates.lng,
    price: priceResult.price,
    isFree: priceResult.isFree,
    tags,
    galleryUrls: scraped.galleryUrls,
  };
}

function parseDate(isoString: string): Date | null {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return null;
    return date;
  } catch {
    return null;
  }
}

function parseTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '20:00';
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  } catch {
    return '20:00';
  }
}
