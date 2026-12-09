import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Bike, ChevronRight, Clock, Package, Store } from 'lucide-react-native';
import { AppPressable, AppText, colors, spacing, typography } from '@daloa/ui';
import { formatDate, formatFCFA, isPickupMode, resolveListingPhoto } from '@daloa/utils';
import { getBuyerTrackingState } from '../tracking/trackingState';

export const isOrderLive = (o: any) => !['delivered', 'completed', 'cancelled'].includes(o.status);

type LiveInfo = { status: string; detail: string; progress: number; tone: 'orange' | 'grey'; icon: 'moto' | 'clock' | 'store' | 'box' };

function shopName(o: any) {
  return o.seller?.shop_name || o.seller?.full_name || 'Boutique';
}

function paymentLine(o: any) {
  if (o.payment_method === 'cod') return `${formatFCFA(o.total_amount)} à payer à la livraison`;
  if (o.payment_method === 'cash_at_shop') return `${formatFCFA(o.total_amount)} à payer en boutique`;
  return `${formatFCFA(o.total_amount)} payé par Mobile Money`;
}

function buyerLive(o: any): LiveInfo {
  if (o.status === 'disputed') {
    return { status: 'Litige en cours', detail: "L'équipe DaloaMarket examine le dossier", progress: 0.5, tone: 'grey', icon: 'clock' };
  }
  if (o.status === 'pending' && o.payment_method === 'online') {
    return { status: 'Paiement non confirmé', detail: 'Touchez pour réessayer ou annuler', progress: 0.05, tone: 'grey', icon: 'clock' };
  }
  const st = getBuyerTrackingState(o, { sellerName: shopName(o) });
  const progress = Math.min(1, (st.done + (st.partial ? 0.55 : 0.15)) / st.steps.length);
  const title = st.phase === 'route' ? 'En route vers vous' : st.phase === 'seller' ? 'Le vendeur confirme' : st.title;
  const icon = st.phase === 'route' ? 'moto' : isPickupMode(o.delivery_mode) ? 'store' : st.phase === 'seller' ? 'clock' : 'box';
  return { status: title, detail: `${shopName(o)} · ${paymentLine(o)}`, progress, tone: st.phase === 'seller' ? 'grey' : 'orange', icon };
}

/** Vu du vendeur : ce qu'il doit faire maintenant, en une phrase. */
function sellerLive(o: any): LiveInfo {
  const a = o.delivery_assignment;
  const s: string = a?.status ?? '';
  const buyer = o.buyer?.full_name?.split(' ')[0] || "L'acheteur";
  if (o.status === 'disputed') return { status: 'Litige en cours', detail: 'Argent bloqué jusqu’à la décision', progress: 0.5, tone: 'grey', icon: 'clock' };
  if (!a || ['pending_seller_confirmation', 'pending'].includes(s)) {
    return { status: 'À confirmer', detail: `${buyer} attend votre réponse · ${formatFCFA(o.total_amount)}`, progress: 0.15, tone: 'orange', icon: 'clock' };
  }
  if (isPickupMode(o.delivery_mode)) {
    return { status: `${buyer} vient retirer`, detail: 'Demandez son code à la remise', progress: 0.6, tone: 'orange', icon: 'store' };
  }
  if (['picked_up', 'in_transit'].includes(s)) {
    return { status: "En route vers l'acheteur", detail: 'Vous êtes payé après la remise', progress: 0.75, tone: 'orange', icon: 'moto' };
  }
  if (s === 'accepted') return { status: 'Le livreur arrive chez vous', detail: 'Préparez le colis et votre code', progress: 0.5, tone: 'orange', icon: 'moto' };
  return {
    status: o.payment_method === 'cod' ? 'À expédier' : 'En attente d’un livreur',
    detail: 'Le colis est prêt, gardez-le à portée de main',
    progress: 0.4,
    tone: 'grey',
    icon: 'box',
  };
}

const ICONS = { moto: Bike, clock: Clock, store: Store, box: Package };

export function LiveOrderCard({ order, role }: { order: any; role: 'buyer' | 'seller' }) {
  const router = useRouter();
  const info = role === 'buyer' ? buyerLive(order) : sellerLive(order);
  const Icon = ICONS[info.icon];
  const orange = info.tone === 'orange';
  return (
    <AppPressable onPress={() => router.push(`/order/${order.id}` as any)} style={styles.card} accessibilityLabel={`${info.status}. ${info.detail}`}>
      <View style={styles.row}>
        <View style={[styles.tile, { backgroundColor: orange ? colors.primary[50] : colors.bg.subtle }]}>
          <Icon size={24} color={orange ? colors.primary[700] : colors.text.body} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" style={styles.status} numberOfLines={1}>{info.status}</AppText>
          <AppText variant="caption" color={colors.text.body} numberOfLines={2}>{info.detail}</AppText>
        </View>
        <ChevronRight size={20} color={colors.text.subtle} />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.round(info.progress * 100)}%` }]} />
      </View>
    </AppPressable>
  );
}

export function PastOrderCard({ order, role }: { order: any; role: 'buyer' | 'seller' }) {
  const router = useRouter();
  const listing = order.listing;
  const photo = resolveListingPhoto(listing?.photos, '');
  const cancelled = order.status === 'cancelled';
  const when = order.delivery_assignment?.delivered_at || order.updated_at || order.created_at;
  const canRebuy = role === 'buyer' && !cancelled && listing?.id;
  return (
    <AppPressable onPress={() => router.push(`/order/${order.id}` as any)} style={[styles.card, styles.row]} accessibilityLabel={listing?.title || 'Commande'}>
      {photo ? (
        <Image source={{ uri: photo }} style={styles.tile} contentFit="cover" />
      ) : (
        <View style={[styles.tile, { backgroundColor: colors.bg.subtle }]}>
          <Package size={22} color={colors.text.muted} />
        </View>
      )}
      <View style={styles.flex}>
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.pastTitle}>{listing?.title || 'Commande DaloaMarket'}</AppText>
        <AppText variant="caption" color={colors.text.muted}>
          {cancelled ? 'Annulée' : role === 'seller' ? 'Vendu' : 'Livré'} le {formatDate(when)}
        </AppText>
      </View>
      {canRebuy && (
        <AppPressable onPress={() => router.push(`/listing/${listing.id}` as any)} style={styles.cta} accessibilityLabel="Racheter cet article">
          <AppText variant="label">Racheter</AppText>
        </AppPressable>
      )}
    </AppPressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bg.surface, borderRadius: 18, padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  tile: { width: 52, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  status: { fontSize: 15, fontFamily: typography.families.bold },
  pastTitle: { fontSize: 14, fontFamily: typography.families.semibold },
  track: { height: 5, borderRadius: 3, backgroundColor: colors.bg.subtle, overflow: 'hidden' },
  fill: { height: 5, backgroundColor: colors.primary.DEFAULT, borderRadius: 3 },
  cta: { height: 38, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border.DEFAULT, justifyContent: 'center' },
});
