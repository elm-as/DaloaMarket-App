import React, { useMemo } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart, type CartItem } from '../../src/context/CartContext';
import { colors, radii, spacing, typography, AppText, AppPressable, EmptyState, useAccent } from '@daloa/ui';
import { ArrowLeft, Minus, Package, Plus, ShoppingBag, Store, Truck } from 'lucide-react-native';
import { PRICING_CONFIG, calculateGroupedDeliveryQuote } from '@daloa/config';
import { formatFCFA, Haptics } from '@daloa/utils';
import { useAuth } from '../../src/context/AuthContext';

import { useScreenTop } from '../../src/hooks/useScreenTop';
import { MarketPattern } from '../../src/components/common/MarketPattern';
type ShopGroup = { sellerId: string; name: string; district?: string | null; items: CartItem[] };

/**
 * Panier (maquette Panier) : articles rangés par boutique, livraison groupée
 * expliquée en une phrase, et le total toujours visible en bas avec
 * « Commander ». Fonctionne sans compte : la connexion n'arrive qu'au moment
 * de commander, puis on revient ici.
 */
export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const router = useRouter();
  const accent = useAccent();
  const { isAuthenticated } = useAuth();
  const { items, itemCount, totalAmount, updateQuantity, clearCart } = useCart();

  const shops = useMemo<ShopGroup[]>(() => {
    const map = new Map<string, ShopGroup>();
    for (const it of items) {
      const seller: any = it.listing.seller;
      const id = seller?.id || (it.listing as any).user_id || 'shop';
      if (!map.has(id)) {
        map.set(id, {
          sellerId: id,
          name: seller?.shop_name || seller?.full_name || 'Boutique',
          district: seller?.district || it.listing.district,
          items: [],
        });
      }
      map.get(id)!.items.push(it);
    }
    return [...map.values()];
  }, [items]);

  // Estimation : la distance réelle est calculée au moment de commander.
  const base = PRICING_CONFIG.delivery.baseFee;
  const quote = calculateGroupedDeliveryQuote(shops.map(() => base));
  const deliveryFee = items.length > 0 ? quote.totalGroupedFee : 0;
  const total = totalAmount + deliveryFee;
  const mobileMoneyRate = Math.round(PRICING_CONFIG.marketplace.buyerServiceFeeRate * 100);

  const handleCheckout = () => {
    if (items.length === 0) return;
    if (!isAuthenticated) {
      Haptics.warning();
      router.push({ pathname: '/auth/login' as any, params: { returnTo: '/(tabs)/cart' } });
      return;
    }
    Haptics.success();
    // Mode panier : le checkout lit tous les articles depuis le CartContext.
    router.push({ pathname: '/checkout' as any, params: { cart: '1' } });
  };

  return (
    <View style={[styles.container, { paddingTop: screenTop }]}>
      <MarketPattern />
      <View style={styles.header}>
        <AppPressable onPress={() => router.back()} style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="h2" style={styles.headerTitle}>
          Panier{itemCount > 0 ? ` · ${itemCount} article${itemCount > 1 ? 's' : ''}` : ''}
        </AppText>
        {items.length > 0 && (
          <AppPressable
            haptic="none"
            onPress={() => {
              Haptics.warning();
              clearCart();
            }}
            style={styles.clearBtn}
            accessibilityLabel="Vider le panier"
          >
            <AppText variant="label" color={colors.text.muted}>Vider</AppText>
          </AppPressable>
        )}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            icon={<ShoppingBag size={34} color={accent.DEFAULT} />}
            title="Votre panier est vide"
            description="Ajoutez des articles depuis l'accueil. Pas besoin de compte pour remplir votre panier."
            actionTitle="Voir les annonces"
            onActionPress={() => router.push('/(tabs)' as any)}
            actionVariant="market"
          />
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.scroll, { paddingBottom: 260 + insets.bottom }]}
          >
            {shops.length > 1 && (
              <View style={styles.groupNotice}>
                <Truck size={18} color={colors.status.successDark} />
                <AppText variant="caption" color={colors.status.successDark} style={styles.flex}>
                  <AppText variant="caption" color={colors.status.successDark} style={styles.bold}>
                    Un seul livreur passe chez les {shops.length} vendeurs.
                  </AppText>
                  {quote.savings > 0 ? ` Livraison ${formatFCFA(quote.totalGroupedFee)} au lieu de ${formatFCFA(quote.sumIndividualFees)}.` : ''}
                </AppText>
              </View>
            )}

            {shops.map((shop) => (
              <View key={shop.sellerId} style={styles.shopCard}>
                <View style={styles.shopHeader}>
                  <Store size={16} color={colors.primary[700]} />
                  <AppText variant="bodyStrong" numberOfLines={1} style={styles.shopName}>
                    {shop.name}
                    {shop.district ? <AppText variant="body" color={colors.text.muted}> · {shop.district}</AppText> : null}
                  </AppText>
                </View>
                {shop.items.map((it) => (
                  <CartRow key={it.id} item={it} onQty={(q) => updateQuantity(it.id, q)} />
                ))}
              </View>
            ))}
          </ScrollView>

          <View style={[styles.summary, { paddingBottom: Math.max(insets.bottom, spacing[4]) + spacing[2] }]}>
            <Row label="Articles" value={formatFCFA(totalAmount)} />
            <Row
              label={shops.length > 1 ? `Livraison groupée (${shops.length} boutiques)` : 'Livraison à Daloa'}
              value={`dès ${formatFCFA(deliveryFee)}`}
              strike={quote.savings > 0 ? formatFCFA(quote.sumIndividualFees) : undefined}
            />
            <View style={styles.totalRow}>
              <AppText variant="bodyStrong" style={styles.totalText}>Total</AppText>
              <AppText variant="bodyStrong" style={[styles.totalText, styles.tnum]}>{formatFCFA(total)}</AppText>
            </View>
            <AppPressable onPress={handleCheckout} style={[styles.cta, { backgroundColor: accent.DEFAULT }]} accessibilityLabel="Commander">
              <AppText variant="bodyStrong" color={colors.text.inverse} style={styles.ctaText}>Commander</AppText>
            </AppPressable>
            <AppText variant="caption" color={colors.text.muted} center>
              Mobile Money recommandé (+{mobileMoneyRate} %), ou espèces à la livraison. Livraison exacte calculée à l'étape suivante.
            </AppText>
          </View>
        </>
      )}
    </View>
  );
}

function CartRow({ item, onQty }: { item: CartItem; onQty: (q: number) => void }) {
  const price = item.variant?.price ?? item.listing.price;
  const maxStock = item.variant?.stock ?? item.listing.stock ?? 99;
  const photo = item.listing.photos?.[0];
  return (
    <View style={styles.itemRow}>
      {photo ? (
        <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" />
      ) : (
        <View style={[styles.thumb, styles.thumbFallback]}>
          <Package size={20} color={colors.text.subtle} />
        </View>
      )}
      <View style={styles.flex}>
        <AppText variant="body" numberOfLines={1}>{item.listing.title}</AppText>
        {item.variant?.label ? (
          <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>{item.variant.label}</AppText>
        ) : null}
        <AppText variant="bodyStrong" style={[styles.price, styles.tnum]}>{formatFCFA(price)}</AppText>
      </View>
      <View style={styles.stepper}>
        <AppPressable
          haptic="selection"
          onPress={() => onQty(item.quantity - 1)}
          style={styles.stepBtn}
          accessibilityLabel={item.quantity > 1 ? 'Retirer un' : 'Retirer du panier'}
        >
          <Minus size={16} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="bodyStrong" style={styles.qty}>{item.quantity}</AppText>
        <AppPressable
          haptic="selection"
          disabled={item.quantity >= maxStock}
          onPress={() => onQty(item.quantity + 1)}
          style={[styles.stepBtn, item.quantity >= maxStock && styles.stepDisabled]}
          accessibilityLabel="Ajouter un"
        >
          <Plus size={16} color={colors.text.DEFAULT} />
        </AppPressable>
      </View>
    </View>
  );
}

function Row({ label, value, strike }: { label: string; value: string; strike?: string }) {
  return (
    <View style={styles.sumRow}>
      <AppText variant="body" color={colors.text.body} style={styles.flex} numberOfLines={1}>{label}</AppText>
      {strike ? <AppText variant="body" color={colors.text.subtle} style={styles.strike}>{strike}</AppText> : null}
      <AppText variant="body" color={colors.text.body} style={styles.tnum}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  flex: { flex: 1, minWidth: 0 },
  bold: { fontFamily: typography.families.bold },
  tnum: { fontVariant: ['tabular-nums'] },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing[4], paddingBottom: spacing[3] },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 20, fontFamily: typography.families.extrabold },
  clearBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  emptyWrap: { flex: 1, justifyContent: 'center' },
  scroll: { paddingHorizontal: spacing[4], gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' },
  groupNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: spacing[3],
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.status.successLight,
  },
  shopCard: { backgroundColor: colors.bg.surface, borderRadius: 18, padding: 14, gap: spacing[3] },
  shopHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  shopName: { flex: 1, fontSize: 14 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  thumb: { width: 60, height: 60, borderRadius: 12, backgroundColor: colors.bg.subtle },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  price: { fontSize: 15, fontFamily: typography.families.extrabold },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border.DEFAULT, borderRadius: 12 },
  stepBtn: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepDisabled: { opacity: 0.35 },
  qty: { minWidth: 18, textAlign: 'center' },
  summary: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bg.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: spacing[4],
    paddingHorizontal: spacing[4],
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -6 },
    elevation: 10,
  },
  sumRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  strike: { textDecorationLine: 'line-through' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  totalText: { fontSize: 17, fontFamily: typography.families.extrabold },
  cta: { height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 16, fontFamily: typography.families.bold },
});
