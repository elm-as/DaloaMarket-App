import { supabase } from '@daloa/api';
import { SecureStorageAdapter } from '@daloa/utils';

/** Un cadeau du jour (rpc daily_gift_listings), même sélection que le site. */
export interface DailyGift {
  id: string;
  title: string;
  price: number;
  original_price: number | null;
  photo: string | null;
  category: string | null;
  district: string | null;
  shop_name: string | null;
}

/** Jour des cadeaux : change chaque matin à 6 h, heure de Daloa (UTC). */
export function giftDay(now: Date = new Date()): string {
  return new Date(now.getTime() - 6 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Temps avant les prochains paquets, ex. « 5 h 12 ». */
export function timeToNextGifts(now: Date = new Date()): string {
  const next = new Date(now);
  next.setUTCHours(6, 0, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  const min = Math.max(1, Math.round((next.getTime() - now.getTime()) / 60000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
}

export const GIFT_HINTS: Record<string, string> = {
  home: 'Pour la maison',
  electronics: 'Pour les connectés',
  fashion: 'Pour être beau',
  beauty: 'Pour sentir bon',
  food: 'Pour les gourmands',
  books: 'Pour les curieux',
  sports: 'Pour les sportifs',
};

export const GIFT_PAPERS = [
  { paper: '#E53935', lid: '#C62828', ribbon: '#FFD54F', dot: 'rgba(255,255,255,0.28)' },
  { paper: '#2E7D32', lid: '#1B5E20', ribbon: '#FFD54F', dot: 'rgba(255,255,255,0.22)' },
  { paper: '#FF9800', lid: '#EF6C00', ribbon: '#FFFFFF', dot: 'rgba(255,255,255,0.3)' },
  { paper: '#1E88E5', lid: '#1565C0', ribbon: '#FFD54F', dot: 'rgba(255,255,255,0.25)' },
  { paper: '#8E24AA', lid: '#6A1B9A', ribbon: '#FFD54F', dot: 'rgba(255,255,255,0.22)' },
  { paper: '#FFFFFF', lid: '#F5F5F5', ribbon: '#E53935', dot: 'rgba(229,57,53,0.18)' },
];

export async function fetchDailyGifts(count = 12): Promise<DailyGift[]> {
  const { data, error } = await (supabase as any).rpc('daily_gift_listings', { p_count: count });
  if (error) throw error;
  return (data || []) as DailyGift[];
}

export function giftShareText(g: DailyGift, price: string): string {
  return `J'ai pensé à toi 🎁 ${g.title}, ${price} sur DaloaMarket : https://daloamarket.com/listings/${g.id}`;
}

const OPENED_KEY = 'gifts_opened';
export async function readOpenedGifts(): Promise<string[]> {
  try {
    const raw = JSON.parse((await SecureStorageAdapter.getItem(OPENED_KEY)) || 'null');
    return raw && raw.day === giftDay() && Array.isArray(raw.ids) ? raw.ids : [];
  } catch {
    return [];
  }
}
export function saveOpenedGifts(ids: string[]): void {
  void SecureStorageAdapter.setItem(OPENED_KEY, JSON.stringify({ day: giftDay(), ids })).catch(() => {});
}
