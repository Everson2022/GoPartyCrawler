import type { PensaEventType } from '../config/index.js';

export interface ScrapedOffer {
  name: string;
  price: number;
  currency: string;
  availability?: string;
}

export interface ScrapedLocation {
  name: string;
  streetAddress?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  fullAddress: string;
}

export interface ScrapedEvent {
  sourceId: string;
  sourceUrl: string;
  eventType: PensaEventType;
  title: string;
  description: string;
  startDate: string;
  endDate?: string;
  imageUrl: string;
  galleryUrls: string[];
  location: ScrapedLocation;
  offers: ScrapedOffer[];
  tags: string[];
  phone?: string;
  instagramHandle?: string;
}
