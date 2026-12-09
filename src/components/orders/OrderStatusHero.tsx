import React, { useEffect, useRef, useState } from 'react';
import { Animated, Linking, StyleSheet, TextInput, View } from 'react-native';
import { AlertTriangle, Banknote, CheckCircle2, MessageCircle, PhoneCall, Scale, Star, Store, Truck, XCircle } from 'lucide-react-native';
import { supabase } from '@daloa/api';
import { AppPressable, AppText, Button, colors, radii, spacing, useAccent, showAlert } from '@daloa/ui';
import { formatDate, formatFCFA, Haptics, isPickupMode } from '@daloa/utils';

export interface HeroStep {
  label: string;
  sub: string;
  done: boolean;
}

interface OrderStatusHeroProps {
  order: any;
  steps: HeroStep[];
  isSeller: boolean;
  userId?: string | null;
  driverPhone?: string | null;
  /** Course groupée (plusieurs vendeurs, un seul livreur). */
  groupedRun?: { totalStops: number; completedStops: number } | null;
}

const SUPPORT_WHATSAPP = 'https://wa.me/2250704163361';

/**
 * Carte d'état en DA claire : fond blanc, la couleur ne sert qu'à la pastille
 * d'icône et à la barre de progression (pas de dégradé ni de fond sombre).
 */
const TONES = {
  progress: { bubble: colors.primary[50], icon: colors.primary[700], bar: colors.primary.DEFAULT },
  success: { bubble: colors.status.successLight, icon: colors.status.successDark, bar: colors.status.success },
  dispute: { bubble: colors.status.errorLight, icon: colors.status.errorDark, bar: colors.status.error },
  resolved: { bubble: colors.secondary[50], icon: colors.secondary.DEFAULT, bar: colors.secondary.DEFAULT },
  cancelled: { bubble: colors.bg.subtle, icon: colors.text.muted, bar: colors.border.strong },
} as const;
type Tone = keyof typeof TONES;

function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

function Bubble({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <View style={[styles.bubble, { backgroundColor: TONES[tone].bubble }]}>{children}</View>;
}

const COD_REASON_TEXT: Record<string, string> = {
  buyer_unreachable: 'Client injoignable',
  buyer_refused_no_money: 'Pas l’argent sur lui',
  buyer_refused_changed_mind: 'A changé d’avis',
  buyer_fake_location: 'Adresse introuvable',
};

/** Texte d'une commande annulée ou en litige ; même logique que le web (`orderClosedCopy.ts`). */
function getClosedCopy(order: any, isSeller: boolean) {
  const assignment = order.delivery_assignment;
  const isDisputed = order.status === 'disputed' || assignment?.status === 'disputed';
  if (order.status !== 'cancelled' && !isDisputed) return null;

  const isPickup = isPickupMode(order.delivery_mode);
  const isCod = order.payment_method === 'cod';
  const isCashAtShop = order.payment_method === 'cash_at_shop';
  const cancelReason = String(order.cancel_reason || '');
  const unavailable = cancelReason === 'unavailable' || cancelReason === 'seller_unavailable';
  const isCodRefusal = cancelReason.startsWith('cod_refused_') || cancelReason.startsWith('cod_refusal:');
  const rest = order.delivery_group_id ? ' Le reste de votre commande suit son cours.' : '';
  const refusedAtDoor = String(assignment?.dispute_reason || '').startsWith('refused_at_door')
    || cancelReason.startsWith('refused_at_door:');
  const doorReason = (cancelReason.split(':')[1] || String(assignment?.dispute_reason || '').split(': ')[1] || '').trim();
  const isOnline = !isCod && !isCashAtShop;

  // Tournée multi-boutiques : une boutique n'a pas pu être collectée.
  if (order.status === 'cancelled' && cancelReason.startsWith('pickup_failed:')) {
    const why: Record<string, string> = {
      shop_closed: 'Le livreur a trouvé la boutique fermée.',
      item_missing: 'L’article n’était pas prêt au passage du livreur.',
      seller_unreachable: 'Le livreur n’a pas pu joindre le vendeur.',
      item_damaged: 'L’article était abîmé au moment de la collecte.',
    };
    const text = why[cancelReason.slice('pickup_failed:'.length)] || 'Le livreur n’a pas pu récupérer l’article.';
    return isSeller
      ? { kind: 'cancelled' as const, title: 'Collecte manquée', message: `${text} La commande est annulée.`, money: 'Aucun versement pour cette commande' }
      : {
          kind: 'cancelled' as const,
          title: 'Cette boutique n’a pas pu livrer',
          message: text + rest,
          money: isOnline ? `Remboursement de ${formatFCFA(order.total_amount)} en cours vers votre Mobile Money` : 'Vous ne payez pas cet article',
        };
  }

  // Article refusé à la porte, une partie de la commande seulement.
  if (refusedAtDoor) {
    const why = doorReason ? `Motif : ${doorReason}.` : '';
    if (isSeller) {
      return {
        kind: isDisputed ? ('dispute' as const) : ('cancelled' as const),
        title: 'Article refusé par le client',
        message: `${why} Le livreur vous le rapporte.`.trim(),
        money: isDisputed ? 'Paiement bloqué le temps que l’équipe vérifie' : 'Aucun paiement',
      };
    }
    return {
      kind: isDisputed ? ('dispute' as const) : ('cancelled' as const),
      title: 'Article refusé à la livraison',
      message: `${why}${rest}`.trim() || 'Le livreur le rapporte à la boutique.',
      money: isDisputed ? 'Votre argent reste bloqué chez DaloaMarket le temps de vérifier' : 'Vous ne payez pas cet article',
    };
  }

  if (order.status === 'cancelled' && cancelReason.startsWith('admin_refund')) {
    const partial = cancelReason === 'admin_refund_partial';
    return isSeller
      ? {
          kind: 'resolved' as const,
          title: 'Litige réglé',
          message: partial
            ? 'L’acheteur était absent : le livreur a été dédommagé et le colis vous est rapporté.'
            : 'L’équipe DaloaMarket a tranché en faveur de l’acheteur.',
          money: 'Aucun versement pour cette commande',
        }
      : {
          kind: 'resolved' as const,
          title: 'Litige réglé',
          message: partial
            ? 'L’article vous est remboursé ; la course du livreur reste due.'
            : 'L’équipe DaloaMarket a tranché en votre faveur.',
          money: `Remboursement de ${formatFCFA(partial ? order.product_amount : order.total_amount)} en cours vers votre Mobile Money`,
        };
  }

  if (isDisputed) {
    return {
      kind: 'dispute' as const,
      title: 'Litige en cours',
      message: isSeller
        ? 'Un problème a été signalé sur cette vente. L’équipe DaloaMarket examine le dossier et revient vers vous.'
        : 'Un problème a été signalé sur votre livraison. L’équipe DaloaMarket examine le dossier et revient vers vous.',
      money: isCod || isCashAtShop ? 'Aucun paiement en ligne' : 'Argent bloqué en séquestre jusqu’à la décision',
    };
  }

  if (unavailable) {
    return isSeller
      ? {
          kind: 'cancelled' as const,
          title: 'Commande annulée (article indisponible)',
          message: 'Vous avez annulé cette commande car l’article n’est plus disponible.',
          money: isCod || isCashAtShop ? 'Aucun paiement' : 'Acheteur remboursé',
        }
      : {
          kind: 'cancelled' as const,
          title: 'Article indisponible chez le vendeur',
          message: 'Le vendeur ne peut pas honorer la commande.',
          money: isCod || isCashAtShop
            ? 'Rien n’a été débité'
            : `Remboursement de ${formatFCFA(order.total_amount)} en cours vers votre Mobile Money`,
        };
  }

  if (isCodRefusal) {
    const said = COD_REASON_TEXT[cancelReason.replace(/^cod_refus(al:|ed_)/, '')];
    const back = assignment?.return_to_seller
      ? 'Le livreur vous ramène l’article, rien n’est perdu.'
      : 'L’article est remis en vente.';
    return isSeller
      ? {
          kind: 'cancelled' as const,
          title: 'L’acheteur a refusé le colis',
          message: `${said ? `Raison donnée : « ${said} ». ` : ''}${back} Le refus compte dans la note de fiabilité de l’acheteur.`,
          money: 'Aucun paiement',
          contest: true,
        }
      : {
          kind: 'cancelled' as const,
          title: 'Livraison non honorée',
          message: 'Le vendeur a signalé une impossibilité de remise à l’arrivée du colis.',
          money: 'Aucun prélèvement',
        };
  }

  if (isCashAtShop || isCod) {
    return {
      kind: 'cancelled' as const,
      title: isSeller
        ? isCashAtShop ? 'Réservation annulée par le client' : 'Commande annulée par le client'
        : isCashAtShop ? 'Réservation annulée' : 'Commande annulée',
      message: isSeller ? 'L’article est remis en vente.' : 'Votre commande a bien été annulée.',
      money: isSeller ? 'Aucun paiement' : 'Rien n’a été débité',
    };
  }

  if (isSeller) {
    return {
      kind: 'cancelled' as const,
      title: 'Commande annulée par l’acheteur',
      message: 'L’acheteur a annulé sa commande avant l’expédition. L’article a été remis en stock.',
      money: 'Acheteur remboursé',
    };
  }
  return {
    kind: 'cancelled' as const,
    title: isPickup ? 'Réservation annulée' : 'Commande annulée',
    message: 'Votre commande a été annulée.',
    money: `Remboursement de ${formatFCFA(order.total_amount)} en cours vers votre Mobile Money`,
  };
}

/** Article refusé ou non remis : le livreur le rapporte, le vendeur confirme l'avoir récupéré. */
function ReturnToSellerBox({ orderId, confirmedAt }: { orderId: string; confirmedAt?: string | null }) {
  const [done, setDone] = useState(Boolean(confirmedAt));
  const [busy, setBusy] = useState(false);
  if (done) {
    return (
      <View style={styles.returnBox}>
        <CheckCircle2 size={16} color={colors.status.successDark} />
        <AppText variant="caption" color={colors.status.successDark} style={styles.flex}>Article récupéré</AppText>
      </View>
    );
  }
  return (
    <View style={styles.returnBox}>
      <Truck size={16} color={colors.text.body} />
      <AppText variant="caption" color={colors.text.body} style={styles.flex}>
        Le livreur vous rapporte l’article. Vérifiez-le à son arrivée.
      </AppText>
      <Button
        title="Je l’ai récupéré"
        size="sm"
        variant="secondary"
        loading={busy}
        onPress={async () => {
          try {
            setBusy(true);
            const { data, error } = await (supabase.rpc as any)('confirm_item_returned', { p_order_id: orderId });
            if (error || !data?.success) throw error || new Error('refused');
            Haptics.success();
            setDone(true);
          } catch {
            showAlert('Erreur', 'Impossible d’enregistrer le retour. Réessayez.');
          } finally {
            setBusy(false);
          }
        }}
      />
    </View>
  );
}

export function OrderStatusHero({ order, steps, isSeller, userId, driverPhone, groupedRun }: OrderStatusHeroProps) {
  const isPickup = isPickupMode(order.delivery_mode);
  const isDelivered = order.status === 'delivered' || order.status === 'completed';
  const closed = getClosedCopy(order, isSeller);

  if (closed) {
    const Icon = closed.kind === 'dispute' ? AlertTriangle : closed.kind === 'resolved' ? Scale : XCircle;
    return (
      <Card>
        <View style={styles.row}>
          <Bubble tone={closed.kind}>
            <Icon size={24} color={TONES[closed.kind].icon} />
          </Bubble>
          <View style={styles.flex}>
            <AppText variant="title">{closed.title}</AppText>
            <AppText variant="caption" color={colors.text.muted}>{closed.message}</AppText>
          </View>
        </View>
        <View style={styles.moneyBox}>
          <AppText variant="bodyStrong" color={colors.text.body}>{closed.money}</AppText>
        </View>
        {isSeller && order.delivery_assignment?.return_to_seller && (
          <ReturnToSellerBox orderId={order.id} confirmedAt={order.delivery_assignment?.return_confirmed_at} />
        )}
        <AppPressable onPress={() => Linking.openURL(SUPPORT_WHATSAPP)} style={styles.outlineBtn}>
          <MessageCircle size={15} color={colors.whatsappDark} />
          <AppText variant="label" color={colors.text.DEFAULT}>{'contest' in closed && closed.contest ? 'Contester avec le support' : 'Aide WhatsApp'}</AppText>
        </AppPressable>
      </Card>
    );
  }

  if (isDelivered) {
    const a = order.delivery_assignment;
    const when = a?.delivered_at || a?.buyer_confirmed_at;
    const title = a?.resolved_at
      ? 'Litige réglé · livraison validée'
      : isSeller ? 'Vente conclue' : isPickup ? 'Article retiré' : 'Commande livrée';
    return (
      <Card>
        <View style={styles.row}>
          <PopIn>
            <Bubble tone="success">
              <CheckCircle2 size={24} color={TONES.success.icon} />
            </Bubble>
          </PopIn>
          <View style={styles.flex}>
            <AppText variant="title">{title}</AppText>
            <AppText variant="caption" color={colors.text.muted}>
              {when ? `Le ${formatDate(when, true)}` : 'Remise confirmée'} · {formatFCFA(order.total_amount)}
            </AppText>
          </View>
        </View>
        <Segments done={1} total={1} tone="success" />
        {!isSeller && userId && order.listing_id && order.seller_id && (
          <View style={styles.ratingBox}>
            <InlineSellerRating userId={userId} sellerId={order.seller_id} listingId={order.listing_id} />
          </View>
        )}
      </Card>
    );
  }

  const done = steps.filter((s) => s.done).length;
  const current = steps[Math.min(done, steps.length - 1)];
  const Icon = isPickup ? Store : Truck;
  const showCall = !isSeller && !isPickup && !!driverPhone && order.status === 'in_transit';
  const isCod = order.payment_method === 'cod';
  const assignmentStatus = order.delivery_assignment?.status ?? '';
  const onTheWay = ['picked_up', 'in_transit'].includes(assignmentStatus) || order.status === 'in_transit';

  // Plusieurs vendeurs : tant que le livreur fait le tour des boutiques, on le dit
  // en clair plutôt qu'une étape générique.
  const collecting =
    groupedRun && groupedRun.totalStops > 1 && groupedRun.completedStops < groupedRun.totalStops && !onTheWay;
  const sub = collecting
    ? `Le livreur récupère vos articles : ${groupedRun!.completedStops} boutique${groupedRun!.completedStops > 1 ? 's' : ''} sur ${groupedRun!.totalStops}`
    : current.sub;

  return (
    <Card>
      <View style={styles.row}>
        <Bubble tone="progress">
          <Icon size={24} color={TONES.progress.icon} />
        </Bubble>
        <View style={styles.flex}>
          <AppText variant="caption" color={colors.text.muted}>
            Étape {Math.min(done + 1, steps.length)} sur {steps.length}
          </AppText>
          <AppText variant="title">{current.label}</AppText>
          <AppText variant="caption" color={colors.text.muted}>{sub}</AppText>
        </View>
      </View>
      <Segments done={done} total={steps.length} tone="progress" />

      {/* Paiement à la livraison : le montant exact reste visible jusqu'à la remise. */}
      {isCod && !isSeller && (
        <View style={styles.codBox}>
          <Banknote size={20} color={colors.primary[700]} />
          <View style={styles.flex}>
            <AppText variant="caption" color={colors.text.muted}>À payer à la livraison</AppText>
            <AppText variant="h2" style={styles.tnum}>{formatFCFA(order.total_amount)}</AppText>
            <AppText variant="caption" color={colors.text.muted}>
              {onTheWay ? 'Préparez la somme en espèces, le livreur arrive.' : 'Vous payez en espèces quand vous recevez le colis.'}
            </AppText>
          </View>
        </View>
      )}

      {showCall && (
        <AppPressable
          onPress={() => {
            Haptics.lightImpact();
            Linking.openURL(`tel:${driverPhone}`);
          }}
          style={styles.callBtn}
          accessibilityLabel="Appeler le livreur"
        >
          <PhoneCall size={16} color={colors.text.inverse} />
          <AppText variant="label" color={colors.text.inverse}>Appeler le livreur</AppText>
        </AppPressable>
      )}
    </Card>
  );
}

function PopIn({ children }: { children: React.ReactNode }) {
  const scale = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
  }, [scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}

function Segments({ done, total, tone }: { done: number; total: number; tone: Tone }) {
  return (
    <View style={styles.segments}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.segment, { backgroundColor: i < done ? TONES[tone].bar : colors.bg.subtle }]} />
      ))}
    </View>
  );
}

function InlineSellerRating({ userId, sellerId, listingId }: { userId: string; sellerId: string; listingId: string }) {
  const accent = useAccent();
  const [existing, setExisting] = useState<number | null | undefined>(undefined);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase
      .from('reviews')
      .select('rating')
      .eq('reviewer_id', userId)
      .eq('listing_id', listingId)
      .maybeSingle()
      .then(({ data }) => alive && setExisting(data?.rating ?? null));
    return () => {
      alive = false;
    };
  }, [userId, listingId]);

  if (existing === undefined) return null;

  if (existing !== null) {
    return (
      <View style={styles.thanksRow}>
        <AppText variant="caption" color={colors.status.successDark}>
          Merci, vous avez noté ce vendeur {existing}
        </AppText>
        <Star size={13} color={colors.status.warning} fill={colors.status.warning} />
      </View>
    );
  }

  const submit = async () => {
    if (rating === 0) return;
    setSaving(true);
    const { error } = await supabase.from('reviews').insert({
      reviewer_id: userId,
      reviewed_id: sellerId,
      listing_id: listingId,
      rating,
      comment: comment.trim(),
    });
    setSaving(false);
    if (error && error.code !== '23505') {
      showAlert('Erreur', 'Impossible d’enregistrer votre avis.');
      return;
    }
    Haptics.success();
    setExisting(rating);
  };

  return (
    <View style={styles.ratingInner}>
      <AppText variant="bodyStrong">Comment s’est passé votre achat ?</AppText>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <AppPressable
            key={n}
            onPress={() => {
              Haptics.selection();
              setRating(n);
            }}
            accessibilityLabel={`${n} étoile${n > 1 ? 's' : ''}`}
            style={styles.starBtn}
          >
            <Star size={30} color={n <= rating ? colors.status.warning : colors.grey[300]} fill={n <= rating ? colors.status.warning : 'transparent'} />
          </AppPressable>
        ))}
      </View>
      {rating > 0 && (
        <>
          <TextInput
            style={styles.input}
            multiline
            maxLength={500}
            placeholder="Un mot pour les autres acheteurs (facultatif)"
            placeholderTextColor={colors.text.subtle}
            value={comment}
            onChangeText={setComment}
            textAlignVertical="top"
            selectionColor={accent.DEFAULT}
          />
          <Button title="Publier mon avis" variant="market" size="md" loading={saving} onPress={submit} fullWidth />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii['2xl'], padding: spacing[4], marginBottom: spacing[3], backgroundColor: colors.bg.surface, borderWidth: 1, borderColor: colors.border.DEFAULT },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3] },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  bubble: { width: 48, height: 48, borderRadius: radii.lg, alignItems: 'center', justifyContent: 'center' },
  segments: { flexDirection: 'row', gap: 4, marginTop: spacing[4] },
  segment: { flex: 1, height: 6, borderRadius: 3 },
  moneyBox: { marginTop: spacing[3], paddingHorizontal: spacing[3], paddingVertical: spacing[2], borderRadius: radii.md, backgroundColor: colors.bg.subtle },
  outlineBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: spacing[3], paddingHorizontal: spacing[3], height: 38, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.DEFAULT, backgroundColor: colors.bg.surface },
  callBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: spacing[3], height: 46, borderRadius: radii.lg, backgroundColor: colors.status.successDark },
  codBox: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3], marginTop: spacing[4], padding: spacing[3], borderRadius: radii.lg, backgroundColor: colors.primary[50], borderWidth: 1, borderColor: colors.primary[100] },
  tnum: { fontVariant: ['tabular-nums'] },
  ratingBox: { marginTop: spacing[4], paddingTop: spacing[3], borderTopWidth: 1, borderTopColor: colors.border.DEFAULT },
  ratingInner: { gap: spacing[2] },
  stars: { flexDirection: 'row', gap: 4 },
  starBtn: { padding: 2 },
  thanksRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: { minHeight: 64, borderWidth: 1, borderColor: colors.border.DEFAULT, borderRadius: radii.md, backgroundColor: colors.bg.surface, paddingHorizontal: spacing[3], paddingVertical: spacing[2], color: colors.text.DEFAULT },
  returnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginTop: spacing[3],
    padding: spacing[3],
    borderRadius: radii.lg,
    backgroundColor: colors.bg.subtle,
  },
});
