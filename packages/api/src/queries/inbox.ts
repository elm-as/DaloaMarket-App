import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { inboxService } from '../services/inboxService';

// ==========================================
// NOTIFICATIONS, SUIVI DE BOUTIQUE, ALERTES
// ==========================================

export function useNotifications(userId?: string | null) {
  return useQuery({
    queryKey: ['user_notifications', userId],
    queryFn: () => inboxService.listNotifications(userId!),
    enabled: !!userId,
    staleTime: 30_000,
  });
}

/** Badge de la cloche, tenu à jour en temps réel. */
export function useUnreadNotificationsCount(userId?: string | null) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const refresh = () => {
      queryClient.invalidateQueries({ queryKey: ['user_notifications_unread', userId] });
      queryClient.invalidateQueries({ queryKey: ['user_notifications', userId] });
    };
    const channel = supabase
      .channel(`user_notifications_${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_notifications', filter: `user_id=eq.${userId}` }, refresh)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);

  return useQuery({
    queryKey: ['user_notifications_unread', userId],
    queryFn: () => inboxService.unreadCount(userId!),
    enabled: !!userId,
    staleTime: 30_000,
  });
}

export function useMarkNotificationsRead(userId?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => inboxService.markRead(ids),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['user_notifications', userId] });
      queryClient.invalidateQueries({ queryKey: ['user_notifications_unread', userId] });
    },
  });
}

export function useShopFollow(userId?: string | null, sellerId?: string | null) {
  const queryClient = useQueryClient();
  const following = useQuery({
    queryKey: ['shop_follow', userId, sellerId],
    queryFn: () => inboxService.isFollowing(userId!, sellerId!),
    enabled: !!userId && !!sellerId && userId !== sellerId,
  });
  const count = useQuery({
    queryKey: ['shop_follower_count', sellerId],
    queryFn: () => inboxService.followerCount(sellerId!),
    enabled: !!sellerId,
    staleTime: 60_000,
  });
  const toggle = useMutation({
    mutationFn: (follow: boolean) => inboxService.setFollowing(userId!, sellerId!, follow),
    onMutate: async (follow) => {
      queryClient.setQueryData(['shop_follow', userId, sellerId], follow);
      queryClient.setQueryData(['shop_follower_count', sellerId], (n: number | undefined) =>
        Math.max(0, (n ?? 0) + (follow ? 1 : -1))
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['shop_follow', userId, sellerId] });
      queryClient.invalidateQueries({ queryKey: ['shop_follower_count', sellerId] });
    },
  });
  return { isFollowing: !!following.data, followers: count.data ?? 0, toggle };
}

export function useSearchAlerts(userId?: string | null) {
  return useQuery({
    queryKey: ['search_alerts', userId],
    queryFn: () => inboxService.listAlerts(userId!),
    enabled: !!userId,
  });
}

export function useSearchAlertMutations(userId?: string | null) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['search_alerts', userId] });
  const create = useMutation({
    mutationFn: (a: { query: string; category?: string | null; district?: string | null; maxPrice?: number | null }) =>
      inboxService.createAlert(userId!, a),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => inboxService.deleteAlert(id),
    onSettled: refresh,
  });
  return { create, remove };
}

export function useSellerPublicStats(sellerId?: string | null) {
  return useQuery({
    queryKey: ['seller_public_stats', sellerId],
    queryFn: () => inboxService.sellerStats(sellerId!),
    enabled: !!sellerId,
    staleTime: 10 * 60_000,
  });
}

/** « répond en 10 min », « répond en 2 h », « répond dans la journée ». */
export function formatResponseTime(minutes?: number | null): string | null {
  if (minutes == null) return null;
  if (minutes < 60) return `répond en ${Math.max(1, Math.round(minutes / 5) * 5 || 1)} min`;
  if (minutes < 6 * 60) return `répond en ${Math.round(minutes / 60)} h`;
  return 'répond dans la journée';
}

/** « Me prévenir quand c'est de retour » sur une annonce ou une option épuisée. */
export function useStockWaitlist(userId?: string | null, listingId?: string | null) {
  const queryClient = useQueryClient();
  const key = ['stock_waitlist', userId, listingId];
  const mine = useQuery({
    queryKey: key,
    queryFn: () => inboxService.myWaitlist(userId!, listingId!),
    enabled: !!userId && !!listingId,
  });
  const toggle = useMutation({
    mutationFn: (p: { variantKey: string; label?: string | null; on: boolean }) =>
      inboxService.setWaiting(userId!, listingId!, p.variantKey, p.label ?? null, p.on),
    onMutate: (p) => {
      queryClient.setQueryData(key, (prev: string[] | undefined) => {
        const set = new Set(prev ?? []);
        if (p.on) set.add(p.variantKey);
        else set.delete(p.variantKey);
        return Array.from(set);
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  return { waiting: mine.data ?? [], toggle };
}

export function useWaitlistCounts(listingId?: string | null, enabled = true) {
  return useQuery({
    queryKey: ['stock_waitlist_counts', listingId],
    queryFn: () => inboxService.waitlistCounts(listingId!),
    enabled: !!listingId && enabled,
  });
}
