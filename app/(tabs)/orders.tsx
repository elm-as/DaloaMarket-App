import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Package } from 'lucide-react-native';
import { useActiveOrdersCount, useUserOrders } from '@daloa/api';
import { useAuth } from '../../src/context/AuthContext';
import { colors, radii, spacing, Skeleton, EmptyState, AppText, AppPressable, useAccent, typography } from '@daloa/ui';
import { AuthGuardView } from '../../src/components/common/AuthGuardView';
import { LiveOrderCard, PastOrderCard, isOrderLive } from '../../src/components/orders/OrderListCards';
import { safeBack } from '../../src/utils/navigation';

import { useScreenTop } from '../../src/hooks/useScreenTop';
import { MarketPattern } from '../../src/components/common/MarketPattern';
/**
 * Mes commandes (maquette Commandes) : achats ou ventes, puis « En cours »
 * en premier avec une phrase d'état et une barre, et « Terminées » dessous.
 */
export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const router = useRouter();
  const accent = useAccent();
  const { user, isAuthenticated } = useAuth();
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');

  const { data: orders, isLoading, refetch, isRefetching } = useUserOrders(user?.id, role, 'all');
  const { data: counts } = useActiveOrdersCount(user?.id);
  const list = orders || [];
  const live = list.filter(isOrderLive);
  const past = list.filter((o) => !isOrderLive(o));

  if (!isAuthenticated || !user) {
    return (
      <AuthGuardView
        title="Suivez vos commandes en direct"
        description="Vos achats, vos codes de réception et vos ventes, au même endroit."
        fallbackRoute="/(tabs)/orders"
      />
    );
  }

  return (
    <View style={[styles.container, { paddingTop: screenTop }]}>
      <MarketPattern />
      <View style={styles.header}>
        <AppPressable onPress={() => safeBack(router, '/(tabs)')} style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="h2" style={styles.title}>Mes commandes</AppText>
      </View>

      <View style={styles.segment}>
        {(['buyer', 'seller'] as const).map((r) => {
          const active = role === r;
          const n = r === 'seller' ? counts?.selling ?? 0 : 0;
          return (
            <AppPressable
              key={r}
              haptic="selection"
              onPress={() => setRole(r)}
              style={[styles.segBtn, active && styles.segBtnActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <AppText variant="body" color={active ? colors.text.DEFAULT : colors.text.body} style={active ? styles.segTextActive : undefined}>
                {r === 'buyer' ? 'Mes achats' : `Mes ventes${n > 0 ? ` (${n})` : ''}`}
              </AppText>
            </AppPressable>
          );
        })}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing[10] }]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={accent.DEFAULT} colors={[accent.DEFAULT]} />}
      >
        {isLoading ? (
          [1, 2, 3].map((i) => <Skeleton key={i} height={92} borderRadius={radii.xl} />)
        ) : list.length === 0 ? (
          <EmptyState
            icon={<Package size={30} color={accent.DEFAULT} />}
            title={role === 'buyer' ? 'Aucun achat pour le moment' : 'Aucune vente pour le moment'}
            description={role === 'buyer' ? 'Vos commandes apparaîtront ici, avec leur suivi en direct.' : 'Publiez un article : vos ventes apparaîtront ici.'}
            actionTitle={role === 'buyer' ? 'Voir les annonces' : 'Vendre un article'}
            onActionPress={() => router.push((role === 'buyer' ? '/(tabs)' : '/(tabs)/create') as any)}
            actionVariant="market"
          />
        ) : (
          <>
            {live.length > 0 && <AppText variant="label" color={colors.text.muted} style={styles.section}>EN COURS</AppText>}
            {live.map((o) => <LiveOrderCard key={o.id} order={o} role={role} />)}
            {past.length > 0 && <AppText variant="label" color={colors.text.muted} style={styles.section}>TERMINÉES</AppText>}
            {past.map((o) => <PastOrderCard key={o.id} order={o} role={role} />)}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing[4], paddingBottom: spacing[3] },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontFamily: typography.families.extrabold },
  segment: {
    flexDirection: 'row',
    gap: 6,
    padding: 4,
    marginHorizontal: spacing[4],
    marginBottom: spacing[3],
    borderRadius: 14,
    backgroundColor: colors.border.DEFAULT,
  },
  segBtn: { flex: 1, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segBtnActive: { backgroundColor: colors.bg.surface },
  segTextActive: { fontFamily: typography.families.bold },
  list: { paddingHorizontal: spacing[4], gap: spacing[3], maxWidth: 720, width: '100%', alignSelf: 'center' },
  section: { fontSize: 13, fontFamily: typography.families.bold, marginTop: spacing[1] },
});
