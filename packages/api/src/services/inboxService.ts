import { supabase } from '../supabase';

/**
 * Notifications in-app, suivi de boutique et alertes de recherche.
 * Tables créées par la migration 20261209_notifications_follows_alerts :
 * les notifications sont écrites par des triggers en base, le client ne fait
 * que les lire, les marquer lues ou les supprimer.
 */

export type UserNotificationKind =
  | 'order'
  | 'order_ok'
  | 'message'
  | 'price_drop'
  | 'shop_listing'
  | 'search_alert'
  | 'restock'
  | 'system';

export interface UserNotification {
  id: string;
  kind: UserNotificationKind;
  title: string;
  body: string | null;
  url: string | null;
  data: { order_id?: string; listing_id?: string; partner_id?: string; seller_id?: string; alert_id?: string };
  read_at: string | null;
  created_at: string;
}

export interface SearchAlert {
  id: string;
  query: string;
  category: string | null;
  district: string | null;
  max_price: number | null;
  created_at: string;
}

// Les tables ne sont pas encore dans les types générés : accès non typé, isolé ici.
const db = supabase as any;

export const inboxService = {
  async listNotifications(userId: string, limit = 60): Promise<UserNotification[]> {
    const { data, error } = await db
      .from('user_notifications')
      .select('id, kind, title, body, url, data, read_at, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as UserNotification[];
  },

  async unreadCount(userId: string): Promise<number> {
    const { count, error } = await db
      .from('user_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('read_at', null);
    if (error) throw error;
    return count ?? 0;
  },

  /** Sans liste : tout marquer lu. */
  async markRead(ids?: string[]): Promise<void> {
    const { error } = await db.rpc('mark_notifications_read', { p_ids: ids && ids.length ? ids : null });
    if (error) throw error;
  },

  async removeNotification(id: string): Promise<void> {
    const { error } = await db.from('user_notifications').delete().eq('id', id);
    if (error) throw error;
  },

  async isFollowing(userId: string, sellerId: string): Promise<boolean> {
    const { data, error } = await db
      .from('shop_follows')
      .select('seller_id')
      .eq('follower_id', userId)
      .eq('seller_id', sellerId)
      .maybeSingle();
    if (error) throw error;
    return !!data;
  },

  async followerCount(sellerId: string): Promise<number> {
    const { data, error } = await db.rpc('shop_follower_count', { p_seller: sellerId });
    if (error) throw error;
    return Number(data ?? 0);
  },

  async setFollowing(userId: string, sellerId: string, follow: boolean): Promise<void> {
    if (follow) {
      const { error } = await db.from('shop_follows').upsert(
        { follower_id: userId, seller_id: sellerId },
        { onConflict: 'follower_id,seller_id', ignoreDuplicates: true }
      );
      if (error) throw error;
    } else {
      const { error } = await db.from('shop_follows').delete().eq('follower_id', userId).eq('seller_id', sellerId);
      if (error) throw error;
    }
  },

  /** Ventes terminées et temps de réponse médian (null si trop peu de messages). */
  async sellerStats(sellerId: string): Promise<{ sales: number; responseMinutes: number | null }> {
    const { data, error } = await db.rpc('seller_public_stats', { p_seller: sellerId });
    if (error) throw error;
    return { sales: Number(data?.sales ?? 0), responseMinutes: data?.response_minutes ?? null };
  },

  /** Clés des options pour lesquelles on attend un retour ('' = annonce entière). */
  async myWaitlist(userId: string, listingId: string): Promise<string[]> {
    const { data, error } = await db
      .from('stock_waitlist')
      .select('variant_key')
      .eq('user_id', userId)
      .eq('listing_id', listingId);
    if (error) throw error;
    return (data ?? []).map((r: any) => r.variant_key as string);
  },

  async setWaiting(userId: string, listingId: string, variantKey: string, label: string | null, on: boolean): Promise<void> {
    if (on) {
      const { error } = await db.from('stock_waitlist').upsert(
        { user_id: userId, listing_id: listingId, variant_key: variantKey, variant_label: label },
        { onConflict: 'user_id,listing_id,variant_key', ignoreDuplicates: true }
      );
      if (error) throw error;
    } else {
      const { error } = await db
        .from('stock_waitlist')
        .delete()
        .eq('user_id', userId)
        .eq('listing_id', listingId)
        .eq('variant_key', variantKey);
      if (error) throw error;
    }
  },

  /** Pour le vendeur : nombre de personnes qui attendent, par option. */
  async waitlistCounts(listingId: string): Promise<Record<string, number>> {
    const { data, error } = await db.rpc('listing_waitlist_counts', { p_listing: listingId });
    if (error) throw error;
    return (data ?? {}) as Record<string, number>;
  },

  async listAlerts(userId: string): Promise<SearchAlert[]> {
    const { data, error } = await db
      .from('search_alerts')
      .select('id, query, category, district, max_price, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as SearchAlert[];
  },

  async createAlert(
    userId: string,
    alert: { query: string; category?: string | null; district?: string | null; maxPrice?: number | null }
  ): Promise<void> {
    const { error } = await db.from('search_alerts').insert({
      user_id: userId,
      query: alert.query.trim().slice(0, 80),
      category: alert.category || null,
      district: alert.district || null,
      max_price: alert.maxPrice && alert.maxPrice > 0 ? Math.round(alert.maxPrice) : null,
    });
    if (error) throw error;
  },

  async deleteAlert(id: string): Promise<void> {
    const { error } = await db.from('search_alerts').delete().eq('id', id);
    if (error) throw error;
  },
};
