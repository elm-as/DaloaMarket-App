import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, CheckCircle2, Package, RotateCcw, Star } from 'lucide-react-native';
import { supabase, reviewsService, driverReviewsService } from '@daloa/api';
import { AppPressable, AppText, Button, colors, spacing, typography, showAlert } from '@daloa/ui';
import { getSupportWhatsAppUrl } from '@daloa/config';
import { formatFCFA, Haptics, isPickupMode } from '@daloa/utils';
import { useAuth } from '../../context/AuthContext';
import { useScreenTop } from '../../hooks/useScreenTop';

interface Props {
  order: any;
  onBack: () => void;
  /** Ouvre le signalement tant que la commande n'est pas clôturée. */
  onReportProblem?: () => void;
  children?: React.ReactNode;
}

const DELIVERY_CHIPS = ['Rapide', 'Poli', 'Colis intact', 'Conforme à l’annonce'];
const PICKUP_CHIPS = ['Bon accueil', 'Prêt à temps', 'Conforme à l’annonce'];

/** Maquette « Colis livré » : confirmation, ce qui a été payé, et la note. */
export function BuyerDeliveredView({ order, onBack, onReportProblem, children }: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const top = useScreenTop();
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const isPickup = isPickupMode(order.delivery_mode);
  const seller = order.seller;
  const sellerName: string = seller?.shop_name || seller?.full_name?.split(' ')[0] || 'le vendeur';
  const driver = order.delivery_person;
  const driverFirst: string | undefined = driver?.name?.split(' ')[0];
  const photo = order.listing?.photos?.[0];
  const listingId: string | undefined = order.listing_id || order.listing?.id;

  const deliveredAt = order.delivery_assignment?.delivered_at || order.updated_at;
  const d = deliveredAt ? new Date(deliveredAt) : null;
  const hm = d ? `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}` : null;
  const sub = isPickup
    ? hm ? `Retiré chez ${sellerName} à ${hm}.` : `Retiré chez ${sellerName}.`
    : hm ? `Remis à ${hm}${driverFirst ? ` par ${driverFirst}` : ''}.` : 'Votre colis a été remis.';

  const paidLabel =
    order.payment_method === 'cod' ? 'Payé à la livraison'
    : order.payment_method === 'cash_at_shop' ? 'Payé en boutique'
    : 'Payé par Mobile Money';

  const { data: existing } = useQuery({
    queryKey: ['my_review', user?.id, listingId],
    enabled: !!user?.id && !!listingId,
    queryFn: async () => {
      const { data } = await supabase
        .from('reviews')
        .select('rating')
        .eq('reviewer_id', user!.id)
        .eq('listing_id', listingId!)
        .maybeSingle();
      return data as { rating: number } | null;
    },
  });

  const [rating, setRating] = useState(0);
  const [chips, setChips] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const chipList = isPickup ? PICKUP_CHIPS : DELIVERY_CHIPS;

  const toggleChip = (c: string) => {
    Haptics.selection();
    setChips((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const send = async () => {
    if (!user?.id || !seller?.id || !rating) return;
    setSending(true);
    try {
      const comment = chips.join(' · ');
      await reviewsService.addReview({ sellerId: seller.id, listingId: listingId!, reviewerId: user.id, rating, comment });
      if (!isPickup && order.delivery_assignment?.delivery_person_id) {
        await driverReviewsService
          .addReview({
            deliveryPersonId: order.delivery_assignment.delivery_person_id,
            reviewerId: user.id,
            reviewerName: profile?.full_name || 'Client',
            rating,
            comment,
          })
          .catch(() => undefined);
      }
      Haptics.success();
      queryClient.setQueryData(['my_review', user.id, listingId], { rating });
    } catch (e: any) {
      showAlert('Note non envoyée', e?.code === '23505' ? 'Vous avez déjà noté cet article.' : 'Réessayez dans un instant.');
    } finally {
      setSending(false);
    }
  };

  const reportOrWrite = () => {
    if (onReportProblem) return onReportProblem();
    Linking.openURL(getSupportWhatsAppUrl(`Bonjour, un souci avec la commande #${order.id.slice(0, 8).toUpperCase()}.`));
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: top, paddingBottom: Math.max(insets.bottom, spacing[6]) }]}
        showsVerticalScrollIndicator={false}
      >
        <AppPressable onPress={onBack} style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>

        <View style={styles.hero}>
          <View style={styles.okCircle}>
            <CheckCircle2 size={40} color={colors.status.successDark} />
          </View>
          <AppText variant="h1" style={styles.title}>{isPickup ? 'Article retiré' : 'Colis livré'}</AppText>
          <AppText variant="body" color={colors.text.muted} center>{sub}</AppText>
        </View>

        <View style={styles.itemRow}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" />
          ) : (
            <View style={[styles.thumb, styles.thumbFallback]}>
              <Package size={20} color={colors.text.subtle} />
            </View>
          )}
          <View style={styles.flex}>
            <AppText variant="bodyStrong" numberOfLines={2}>{order.listing?.title || 'Votre commande'}</AppText>
            <AppText variant="caption" color={colors.text.muted}>
              {paidLabel} · {formatFCFA(order.total_amount)}
            </AppText>
          </View>
        </View>

        {children}

        {existing ? (
          <View style={styles.thanks}>
            <Check size={18} color={colors.status.successDark} />
            <AppText variant="body" color={colors.text.body} style={styles.flex}>
              Merci ! Vous avez donné {existing.rating} sur 5 à {sellerName}.
            </AppText>
          </View>
        ) : (
          <View style={styles.card}>
            <AppText variant="title">
              {isPickup ? 'Comment s’est passé le retrait ?' : 'Comment s’est passée la livraison ?'}
            </AppText>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((n) => (
                <AppPressable
                  key={n}
                  haptic="selection"
                  onPress={() => setRating(n)}
                  style={styles.starBtn}
                  accessibilityLabel={`${n} sur 5`}
                  accessibilityState={{ selected: rating === n }}
                >
                  <Star size={34} color="#F59E0B" fill={n <= rating ? '#F59E0B' : 'transparent'} />
                </AppPressable>
              ))}
            </View>
            <View style={styles.chips}>
              {chipList.map((c) => {
                const on = chips.includes(c);
                return (
                  <AppPressable
                    key={c}
                    onPress={() => toggleChip(c)}
                    style={[styles.chip, on && styles.chipOn]}
                    accessibilityState={{ selected: on }}
                  >
                    <AppText variant="label" color={on ? colors.primary[700] : colors.text.body}>{c}</AppText>
                  </AppPressable>
                );
              })}
            </View>
            <Button
              title={rating ? 'Envoyer ma note' : 'Choisissez une note'}
              variant="market"
              size="lg"
              disabled={!rating}
              loading={sending}
              onPress={send}
              fullWidth
            />
          </View>
        )}

        {listingId && (
          <Button
            title="Racheter"
            variant="outline"
            size="lg"
            leftIcon={<RotateCcw size={18} color={colors.text.DEFAULT} />}
            onPress={() => router.push(`/listing/${listingId}` as any)}
            fullWidth
          />
        )}

        <AppPressable onPress={reportOrWrite} style={styles.link} accessibilityLabel="Signaler un problème avec le colis">
          <AppText variant="label" color={colors.text.muted}>Un problème avec le colis ? </AppText>
          <AppText variant="label" color={colors.primary[700]}>Nous écrire</AppText>
        </AppPressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  content: { paddingHorizontal: spacing[4], gap: spacing[4], width: '100%', maxWidth: 640, alignSelf: 'center' },
  backBtn: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  hero: { alignItems: 'center', gap: 6, paddingVertical: spacing[2] },
  okCircle: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: colors.status.successLight,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  title: { fontSize: 26, lineHeight: 32, fontFamily: typography.families.extrabold },
  itemRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16,
    backgroundColor: colors.bg.surface, borderWidth: 1, borderColor: colors.border.subtle,
  },
  thumb: { width: 56, height: 56, borderRadius: 12 },
  thumbFallback: { backgroundColor: colors.bg.subtle, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  card: {
    gap: 14, padding: 16, borderRadius: 18, backgroundColor: colors.bg.surface,
    borderWidth: 1, borderColor: colors.border.subtle,
  },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 4 },
  starBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    height: 38, paddingHorizontal: 14, borderRadius: 19, justifyContent: 'center',
    backgroundColor: colors.bg.surface, borderWidth: 1, borderColor: colors.border.DEFAULT,
  },
  chipOn: { backgroundColor: colors.primary[50], borderColor: colors.primary.DEFAULT },
  thanks: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16,
    backgroundColor: colors.status.successLight,
  },
  link: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', paddingVertical: 12 },
});
