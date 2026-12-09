import React, { useMemo } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft, Bell, BellRing, Bike, CheckCircle2, Info, MessageCircle, PackageCheck, Store, Tag,
} from 'lucide-react-native';
import { colors, spacing, typography, AppText, AppPressable, EmptyState, Skeleton } from '@daloa/ui';
import { useNotifications, useMarkNotificationsRead, UserNotification, UserNotificationKind } from '@daloa/api';
import { Haptics } from '@daloa/utils';
import { useAuth } from '../../src/context/AuthContext';
import { useScreenTop } from '../../src/hooks/useScreenTop';
import { safeBack } from '../../src/utils/navigation';

// Une icône et une couleur par type : jamais la même icône pour deux sens différents.
const KIND_STYLE: Record<UserNotificationKind, { icon: any; bg: string; fg: string }> = {
  order: { icon: Bike, bg: '#FFF4E6', fg: '#E65100' },
  order_ok: { icon: CheckCircle2, bg: '#ECFDF5', fg: '#047857' },
  message: { icon: MessageCircle, bg: '#E5F0FF', fg: '#0066CC' },
  price_drop: { icon: Tag, bg: '#E5F0FF', fg: '#0066CC' },
  shop_listing: { icon: Store, bg: '#FFF4E6', fg: '#E65100' },
  search_alert: { icon: BellRing, bg: '#FFF4E6', fg: '#E65100' },
  restock: { icon: PackageCheck, bg: '#ECFDF5', fg: '#047857' },
  system: { icon: Info, bg: colors.bg.subtle, fg: colors.text.body },
};

function dayGroup(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (d.getTime() >= startToday) return "AUJOURD'HUI";
  if (d.getTime() >= startToday - 86_400_000) return 'HIER';
  if (d.getTime() >= startToday - 6 * 86_400_000) return 'CETTE SEMAINE';
  return 'PLUS ANCIEN';
}

function when(iso: string): string {
  const d = new Date(iso);
  const group = dayGroup(iso);
  const hm = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
  if (group === "AUJOURD'HUI" || group === 'HIER') return hm;
  const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  if (group === 'CETTE SEMAINE') return days[d.getDay()];
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export default function NotificationsScreen() {
  const router = useRouter();
  const top = useScreenTop();
  const { user } = useAuth();
  const { data = [], isLoading, refetch, isRefetching } = useNotifications(user?.id);
  const markRead = useMarkNotificationsRead(user?.id);

  const groups = useMemo(() => {
    const out: { title: string; items: UserNotification[] }[] = [];
    for (const n of data) {
      const g = dayGroup(n.created_at);
      const last = out[out.length - 1];
      if (last && last.title === g) last.items.push(n);
      else out.push({ title: g, items: [n] });
    }
    return out;
  }, [data]);
  const unread = data.filter((n) => !n.read_at).length;

  const open = (n: UserNotification) => {
    Haptics.lightImpact();
    if (!n.read_at) markRead.mutate([n.id]);
    const d = n.data || {};
    if (d.order_id) return router.push(`/order/${d.order_id}` as any);
    if (n.kind === 'message' && d.partner_id) {
      return router.push({
        pathname: '/chat/[id]',
        params: { id: d.partner_id, ...(d.listing_id ? { listingId: d.listing_id } : {}) },
      } as any);
    }
    if (d.listing_id) return router.push(`/listing/${d.listing_id}` as any);
    if (n.url && n.url.startsWith('/')) router.push(n.url as any);
  };

  return (
    <View style={[styles.root, { paddingTop: top }]}>
      <View style={styles.header}>
        <AppPressable onPress={() => safeBack(router, '/(tabs)')} rippleBorderless style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="h2" style={styles.title}>Notifications</AppText>
        {unread > 0 && (
          <AppPressable onPress={() => markRead.mutate(undefined)} style={styles.readAll} accessibilityLabel="Tout marquer comme lu">
            <AppText variant="label" color={colors.primary[700]}>Tout lire</AppText>
          </AppPressable>
        )}
      </View>

      {!user ? (
        <EmptyState
          icon={<Bell size={28} color={colors.primary[700]} />}
          title="Vos alertes arrivent ici"
          description="Connectez-vous pour suivre vos commandes, vos messages et les baisses de prix de vos favoris."
          actionTitle="Se connecter"
          onActionPress={() => router.push({ pathname: '/auth/login', params: { returnTo: '/notifications' } } as any)}
        />
      ) : isLoading ? (
        <View style={styles.list}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={64} borderRadius={16} style={{ marginBottom: 10 }} />
          ))}
        </View>
      ) : data.length === 0 ? (
        <EmptyState
          icon={<Bell size={28} color={colors.primary[700]} />}
          title="Rien de neuf pour l'instant"
          description="Vos commandes, vos messages, les baisses de prix de vos favoris et les boutiques que vous suivez s'afficheront ici."
          actionTitle="Explorer les annonces"
          onActionPress={() => router.push('/(tabs)/search' as any)}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary.DEFAULT} />}
        >
          {groups.map((g) => (
            <View key={g.title} style={styles.group}>
              <AppText variant="overline" color={colors.text.muted} style={styles.groupTitle}>{g.title}</AppText>
              <View style={styles.card}>
                {g.items.map((n, i) => {
                  const k = KIND_STYLE[n.kind] ?? KIND_STYLE.system;
                  const Icon = k.icon;
                  return (
                    <AppPressable
                      key={n.id}
                      onPress={() => open(n)}
                      style={[styles.row, i > 0 && styles.rowBorder]}
                      accessibilityLabel={n.title}
                    >
                      <View style={[styles.icon, { backgroundColor: k.bg }]}>
                        <Icon size={18} color={k.fg} />
                      </View>
                      <View style={styles.rowText}>
                        <AppText
                          variant="body"
                          numberOfLines={2}
                          style={{ fontFamily: n.read_at ? typography.families.medium : typography.families.bold }}
                        >
                          {n.title}
                        </AppText>
                        <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                          {when(n.created_at)}{n.body ? ` · ${n.body}` : ''}
                        </AppText>
                      </View>
                      {!n.read_at && <View style={styles.dot} />}
                    </AppPressable>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing[4], paddingBottom: spacing[3] },
  backBtn: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  title: { flex: 1, marginLeft: spacing[2] },
  readAll: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12 },
  list: { paddingHorizontal: spacing[4], paddingBottom: spacing[10], width: '100%', maxWidth: 720, alignSelf: 'center' },
  group: { marginBottom: spacing[4] },
  groupTitle: { marginBottom: 8, marginLeft: 4 },
  card: { backgroundColor: colors.bg.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border.subtle, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 64 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary.DEFAULT },
});
