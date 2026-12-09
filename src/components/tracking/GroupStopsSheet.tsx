import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, BottomSheet, colors, spacing, typography } from '@daloa/ui';
import { formatFCFA } from '@daloa/utils';

interface Props {
  visible: boolean;
  onClose: () => void;
  orders: any[];
  stops?: { sellerId?: string; status?: string }[];
}

/** Maquette « Détail par boutique » : une livraison groupée, boutique par boutique. */
export function GroupStopsSheet({ visible, onClose, orders, stops }: Props) {
  const bySeller = new Map<string, { name: string; items: string[]; total: number }>();
  for (const o of orders) {
    const key = o.seller_id || o.seller?.id || o.id;
    const cur = bySeller.get(key) || { name: o.seller?.shop_name || o.seller?.full_name || 'Boutique', items: [] as string[], total: 0 };
    const label = [o.listing?.title, o.variant_label, (o.quantity ?? 1) > 1 ? `x${o.quantity}` : null].filter(Boolean).join(' ');
    if (label) cur.items.push(label);
    cur.total += Number(o.product_amount || 0);
    bySeller.set(key, cur);
  }
  const shops = Array.from(bySeller.entries());
  const articles = orders.reduce((s, o) => s + Number(o.product_amount || 0), 0);
  const delivery = orders.reduce((s, o) => s + Number(o.delivery_fee || 0), 0);
  const discount = orders.reduce((s, o) => s + Number(o.grouped_delivery_discount || 0), 0);
  const total = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const first = orders[0] || {};
  const payLabel =
    first.payment_method === 'cod' ? 'En espèces au livreur'
    : first.payment_method === 'cash_at_shop' ? 'Sur place'
    : 'Payé par Mobile Money';

  return (
    <BottomSheet visible={visible} onClose={onClose} title={`${shops.length} boutiques, 1 livraison`}>
      <View style={styles.list}>
        {shops.map(([sellerId, shop], i) => {
          const done = stops?.find((s) => s.sellerId === sellerId)?.status === 'picked_up';
          return (
            <View key={sellerId} style={[styles.shop, i > 0 && styles.divider]}>
              <View style={styles.shopHead}>
                <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>{shop.name}</AppText>
                <View style={[styles.badge, { backgroundColor: done ? colors.status.successLight : colors.primary[50] }]}>
                  <AppText variant="caption" color={done ? colors.status.successDark : colors.primary[700]} style={styles.badgeText}>
                    {done ? 'Récupéré' : 'En cours'}
                  </AppText>
                </View>
              </View>
              <View style={styles.shopHead}>
                <AppText variant="caption" color={colors.text.muted} numberOfLines={2} style={styles.flex}>
                  {shop.items.join(' · ') || 'Articles'}
                </AppText>
                <AppText variant="label">{formatFCFA(shop.total)}</AppText>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.summary}>
        <Line label="Articles" value={formatFCFA(articles)} />
        <View style={styles.line}>
          <AppText variant="body" color={colors.text.body}>Livraison groupée</AppText>
          <View style={styles.priceRow}>
            {discount > 0 && (
              <AppText variant="caption" color={colors.text.subtle} style={styles.strike}>{formatFCFA(delivery + discount)}</AppText>
            )}
            <AppText variant="body">{formatFCFA(delivery)}</AppText>
          </View>
        </View>
        <Line label={payLabel} value={formatFCFA(total)} strong />
      </View>

      <AppText variant="caption" color={colors.text.muted} style={styles.note}>
        Vérifiez tout avant de payer. En cas de souci avec un article, signalez-le depuis la commande : l’argent reste bloqué le temps de régler le problème.
      </AppText>
    </BottomSheet>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.line}>
      <AppText variant={strong ? 'bodyStrong' : 'body'} color={strong ? colors.text.DEFAULT : colors.text.body}>{label}</AppText>
      <AppText variant={strong ? 'bodyStrong' : 'body'} style={strong ? styles.total : undefined}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: 16, borderWidth: 1, borderColor: colors.border.subtle, backgroundColor: colors.bg.surface },
  shop: { padding: 14, gap: 4 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  shopHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontFamily: typography.families.semibold },
  summary: { gap: 8, marginTop: spacing[4] },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  strike: { textDecorationLine: 'line-through' },
  total: { fontSize: 17, fontFamily: typography.families.extrabold },
  note: { marginTop: spacing[3] },
});
