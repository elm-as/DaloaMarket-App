import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bike, ChevronRight, Package, Store } from 'lucide-react-native';
import { computeDriverEta, useLatestActiveBuyerOrder } from '@daloa/api';
import { AppPressable, AppText, colors, spacing, typography } from '@daloa/ui';
import { isPickupMode } from '@daloa/utils';
import { etaRange, getBuyerTrackingState } from '../tracking/trackingState';

/**
 * Carte « commande en cours » de l'accueil (maquette Accueil). Une seule
 * information à la fois : d'abord l'achat qui avance, sinon une vente à
 * préparer. Rien du tout quand il n'y a rien à suivre.
 */
export function HomeActiveOrderCard({ userId, sellingCount }: { userId?: string | null; sellingCount: number }) {
  const router = useRouter();
  const { data: order } = useLatestActiveBuyerOrder(userId);

  if (order) {
    const sellerName = order.seller?.shop_name || order.seller?.full_name?.split(' ')[0] || 'Le vendeur';
    const a = order.delivery_assignment;
    const home = order.delivery_lat != null && order.delivery_lng != null ? { lat: Number(order.delivery_lat), lng: Number(order.delivery_lng) } : null;
    const driver = a?.current_driver_lat && a?.current_driver_lng ? { lat: Number(a.current_driver_lat), lng: Number(a.current_driver_lng) } : null;
    const eta = home && driver ? computeDriverEta(driver, home).etaMinutes : null;
    const state = getBuyerTrackingState(order, { sellerName, etaMinutes: eta });
    const title =
      state.phase === 'route'
        ? eta != null
          ? `Arrive dans ${etaRange(eta)}`
          : 'Votre colis est en route'
        : state.title;
    const Icon = isPickupMode(order.delivery_mode) ? Store : state.phase === 'route' ? Bike : Package;

    return (
      <AppPressable
        onPress={() => router.push(`/order/${order.id}` as any)}
        style={styles.card}
        accessibilityLabel={`${title}. Suivre la commande`}
      >
        <View style={styles.bubble}>
          <Icon size={22} color={colors.text.inverse} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.title}>{title}</AppText>
          <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
            Commande de {sellerName} · Suivre
          </AppText>
        </View>
        <ChevronRight size={20} color={colors.primary[700]} />
      </AppPressable>
    );
  }

  if (sellingCount > 0) {
    return (
      <AppPressable
        onPress={() => router.push('/(tabs)/orders' as any)}
        style={styles.card}
        accessibilityLabel="Voir les ventes à préparer"
      >
        <View style={styles.bubble}>
          <Package size={22} color={colors.text.inverse} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.title}>
            {sellingCount > 1 ? `${sellingCount} ventes à préparer` : 'Une vente à préparer'}
          </AppText>
          <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
            Confirmez vite : l'acheteur attend · Voir
          </AppText>
        </View>
        <ChevronRight size={20} color={colors.primary[700]} />
      </AppPressable>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    marginHorizontal: spacing[4],
    marginBottom: spacing[3],
    paddingVertical: spacing[3],
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
  },
  bubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 15, fontFamily: typography.families.bold },
});
