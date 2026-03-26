import { createHash } from 'node:crypto';
import type { ScrapedEvent } from '../types/scraped-event.js';

export function computeDataHash(event: ScrapedEvent): string {
  const normalized = {
    title: event.title.trim(),
    description: event.description.trim(),
    startDate: event.startDate,
    location: event.location.fullAddress.trim().toLowerCase(),
    offers: event.offers.map((o) => ({ name: o.name, price: o.price })),
    imageUrl: event.imageUrl,
  };

  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

export function normalizeVenueName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizeAddress(address: string): string {
  return address
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}
