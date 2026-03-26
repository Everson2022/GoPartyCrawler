import type { ScrapedOffer } from '../types/scraped-event.js';

export interface PriceResult {
  price: number;
  isFree: boolean;
  priceTags: string[];
}

export function transformPrice(offers: ScrapedOffer[]): PriceResult {
  if (offers.length === 0) {
    return { price: 0, isFree: true, priceTags: [] };
  }

  const nonZeroPrices = offers.filter((o) => o.price > 0);

  if (nonZeroPrices.length === 0) {
    return { price: 0, isFree: true, priceTags: ['Entrada Gratuita'] };
  }

  const lowestPrice = Math.min(...nonZeroPrices.map((o) => o.price));

  const priceTags = offers
    .filter((o) => o.price > 0)
    .map((o) => `${o.name}: R$${o.price.toFixed(2)}`);

  return {
    price: lowestPrice,
    isFree: false,
    priceTags,
  };
}
