import type { VenueCategory } from '../config/categories.js';
import type { ScrapedEvent } from '../types/scraped-event.js';
import { mapVenueCategory } from '../config/categories.js';

export interface TransformedVenue {
  name: string;
  description: string;
  address: string;
  imageUrl: string;
  category: VenueCategory;
  latitude: number;
  longitude: number;
  phone?: string;
  instagramHandle?: string;
  tags: string[];
}

export function transformVenue(
  scraped: ScrapedEvent,
  coordinates: { lat: number; lng: number },
): TransformedVenue {
  return {
    name: scraped.location.name.trim(),
    description: `Local de eventos em ${scraped.location.city || 'Blumenau'}`,
    address: scraped.location.fullAddress,
    imageUrl: scraped.imageUrl || 'https://picsum.photos/seed/venue/800/600',
    category: mapVenueCategory(scraped.location.name, scraped.eventType),
    latitude: coordinates.lat,
    longitude: coordinates.lng,
    phone: scraped.phone,
    instagramHandle: scraped.instagramHandle,
    tags: [],
  };
}
