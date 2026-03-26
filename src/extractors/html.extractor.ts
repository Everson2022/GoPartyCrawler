import * as cheerio from 'cheerio';
import type { ScrapedEvent } from '../types/scraped-event.js';

export function enrichWithHtmlData(html: string, event: ScrapedEvent): ScrapedEvent {
  const $ = cheerio.load(html);

  // Extract phone/WhatsApp
  const phoneMatch = html.match(/(?:whatsapp|telefone|fone)[:\s]*\(?\d{2}\)?\s*\d{4,5}[-\s]?\d{4}/i);
  if (phoneMatch) {
    event.phone = phoneMatch[0].replace(/[^\d+]/g, '');
    if (event.phone.length === 11) {
      event.phone = `+55${event.phone}`;
    }
  }

  // Extract Instagram handle
  const instaMatch = html.match(/instagram\.com\/([a-zA-Z0-9_.]+)/);
  if (instaMatch) {
    event.instagramHandle = instaMatch[1];
  }

  // Also check for @handle patterns
  if (!event.instagramHandle) {
    const atMatch = html.match(/@([a-zA-Z0-9_.]{3,30})/);
    if (atMatch) {
      event.instagramHandle = atMatch[1];
    }
  }

  // Extract additional gallery images not in JSON-LD
  const additionalImages: string[] = [];
  $('img[src*="files.pensanoevento.com.br"]').each((_, el) => {
    const src = $(el).attr('src');
    if (src && !event.galleryUrls.includes(src) && src !== event.imageUrl) {
      additionalImages.push(src);
    }
  });
  if (additionalImages.length > 0) {
    event.galleryUrls = [...event.galleryUrls, ...additionalImages];
  }

  // Extract tags from genre/category badges
  $('[class*="badge"], [class*="tag"], [class*="genre"]').each((_, el) => {
    const text = $(el).text().trim();
    if (text && text.length < 50 && !event.tags.includes(text)) {
      event.tags.push(text);
    }
  });

  return event;
}
