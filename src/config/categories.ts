import type { PensaEventType } from './index.js';

export type EventCategory = 'FESTA' | 'FESTIVAL' | 'SHOW';
export type VenueCategory = 'BAR' | 'BALADA' | 'CASA_DE_SHOW' | 'ROOFTOP' | 'BEACH_CLUB' | 'PUB' | 'LOUNGE' | 'CERVEJARIA' | 'PET_FRIENDLY';

const eventCategoryMap: Record<PensaEventType, EventCategory> = {
  Baladas: 'FESTA',
  Shows: 'SHOW',
  Eventos: 'FESTIVAL',
};

export function mapEventCategory(tipo: PensaEventType): EventCategory {
  return eventCategoryMap[tipo] || 'FESTA';
}

const venueCategoryKeywords: [string[], VenueCategory][] = [
  [['bar', 'boteco', 'pub'], 'BAR'],
  [['balada', 'club', 'house', 'night'], 'BALADA'],
  [['casa de show', 'teatro', 'arena', 'centro de eventos'], 'CASA_DE_SHOW'],
  [['cervejaria', 'brewery', 'choperia'], 'CERVEJARIA'],
  [['rooftop', 'terraço'], 'ROOFTOP'],
  [['lounge'], 'LOUNGE'],
  [['praia', 'beach'], 'BEACH_CLUB'],
];

export function mapVenueCategory(
  venueName: string,
  eventType?: PensaEventType,
): VenueCategory {
  const normalized = venueName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  for (const [keywords, category] of venueCategoryKeywords) {
    if (keywords.some((kw) => normalized.includes(kw))) {
      return category;
    }
  }

  if (eventType === 'Baladas') return 'BALADA';
  return 'CASA_DE_SHOW';
}
