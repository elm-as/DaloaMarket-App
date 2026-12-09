import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { PRICING_CONFIG } from '@daloa/config';
import { paymentService } from '@daloa/api';
import { colors, spacing, typography, Button, AppText, AppPressable, useAccent, showAlert } from '@daloa/ui';
import { ArrowLeft, BadgeCheck, BarChart3, ChevronRight, TrendingUp, Wallet } from 'lucide-react-native';
import { formatFCFA, Haptics } from '@daloa/utils';
import { useAuth } from '../../src/context/AuthContext';
import { openPaymentGateway } from '../../src/lib/openPaymentGateway';

import { useScreenTop } from '../../src/hooks/useScreenTop';
const M = PRICING_CONFIG.marketplace;
const pct = (r: number) => `${(r * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
// Économie sur 100 000 F de ventes, pour rendre l'écart de commission concret.
const SAVED_PER_100K = Math.round(100000 * (M.standardSellerFeeRate - M.proSellerFeeRate));
const PERKS = [
  {
    icon: Wallet,
    title: `Commission ${pct(M.proSellerFeeRate)} au lieu de ${pct(M.standardSellerFeeRate)}`,
    desc: `Sur 100 000 F de ventes, ${formatFCFA(SAVED_PER_100K)} gardés en plus`,
  },
  { icon: BadgeCheck, title: 'Badge Pro vérifié', desc: 'Les acheteurs commandent plus facilement' },
  { icon: TrendingUp, title: 'Devant les annonces standards', desc: 'Dans les recherches et sur l’accueil' },
  { icon: BarChart3, title: 'Statistiques et conseils', desc: 'Quoi améliorer, annonce par annonce' },
];

export default function BecomeProScreen() {
  const router = useRouter();
  const accent = useAccent();
  const insets = useSafeAreaInsets();
  const top = useScreenTop();
  const { user, profile, refreshProfile } = useAuth();
  const [billingPlan, setBillingPlan] = useState<'monthly' | 'annual'>('annual');
  const [isUpgrading, setIsUpgrading] = useState(false);

  const planPrice =
    billingPlan === 'annual'
      ? PRICING_CONFIG.proSubscription.annualPrice
      : PRICING_CONFIG.proSubscription.monthlyPrice;

  const handleSubscribe = async () => {
    if (!user?.id) {
      router.push('/auth/login' as any);
      return;
    }
    Haptics.success();
    setIsUpgrading(true);
    try {
      const result = await paymentService.initiatePayment({
        type: 'seller_badge',
        amount: planPrice,
        plan: billingPlan === 'annual' ? 'yearly' : 'monthly',
        userId: user.id,
        customerName: profile?.full_name || 'Vendeur DaloaMarket',
        customerPhone: profile?.phone || '',
        metadata: { plan: billingPlan },
      });

      if (!result.paymentUrl) {
        throw new Error('Lien de paiement indisponible. Réessayez.');
      }

      await openPaymentGateway(result.paymentUrl);
      // Sur le web, la page est quittée : rien à faire après la redirection.
      if (Platform.OS === 'web') return;

      // Laisse un instant au webhook, puis resynchronise le profil.
      await new Promise((r) => setTimeout(r, 1500));
      await refreshProfile();

      showAlert(
        'Paiement lancé ✅',
        'Dès la confirmation Mobile Money, votre Pass Vendeur Pro s’active automatiquement. Votre profil se mettra à jour dans un instant.',
        [{ text: 'Compris', onPress: () => router.replace('/(tabs)/profile' as any) }]
      );
    } catch (err: any) {
      showAlert('Paiement impossible', err.message || 'Une erreur est survenue. Réessayez.');
    } finally {
      setIsUpgrading(false);
    }
  };

  const plan = (key: 'monthly' | 'annual') => {
    const on = billingPlan === key;
    return (
      <AppPressable
        key={key}
        haptic="selection"
        onPress={() => setBillingPlan(key)}
        style={[styles.planCard, on && { borderColor: accent.DEFAULT, borderWidth: 2, backgroundColor: accent[50] }]}
        accessibilityState={{ selected: on }}
      >
        {key === 'annual' && (
          <View style={styles.saveBadge}>
            <AppText variant="caption" color={colors.text.inverse} style={styles.bold}>2 mois offerts</AppText>
          </View>
        )}
        <AppText variant="caption" color={colors.text.muted}>{key === 'annual' ? 'Par an' : 'Par mois'}</AppText>
        <AppText style={styles.planPrice} numberOfLines={1}>
          {formatFCFA(key === 'annual' ? PRICING_CONFIG.proSubscription.annualPrice : PRICING_CONFIG.proSubscription.monthlyPrice)}
        </AppText>
        <AppText variant="caption" color={colors.text.muted}>
          {key === 'annual'
            ? `Soit ${formatFCFA(Math.round(PRICING_CONFIG.proSubscription.annualPrice / 12))} par mois`
            : 'Sans engagement'}
        </AppText>
      </AppPressable>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: top }]}>
      <View style={styles.header}>
        <AppPressable onPress={() => router.back()} rippleBorderless style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="h2" style={styles.headerTitle}>Passer Pro</AppText>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.intro}>
          <AppText style={styles.bigTitle}>Vendez plus, payez moins</AppText>
          <AppText variant="body" color={colors.text.muted}>Ce que Pro vous apporte, en clair.</AppText>
        </View>

        <View style={styles.card}>
          {PERKS.map(({ icon: Icon, title, desc }, i) => (
            <View key={title} style={[styles.perkRow, i > 0 && styles.divider]}>
              <View style={styles.perkIcon}>
                <Icon size={20} color={colors.primary[700]} />
              </View>
              <View style={styles.flex1}>
                <AppText variant="bodyStrong">{title}</AppText>
                <AppText variant="caption" color={colors.text.muted}>{desc}</AppText>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.plansRow}>{(['monthly', 'annual'] as const).map(plan)}</View>

        <View style={styles.packsHead}>
          <AppText variant="bodyStrong">Juste des crédits de boost ?</AppText>
          <AppPressable onPress={() => router.push('/pro/packs' as any)} style={styles.packsLink} accessibilityLabel="Voir les packs de crédits">
            <AppText variant="label" color={colors.primary[700]}>Voir</AppText>
            <ChevronRight size={16} color={colors.primary[700]} />
          </AppPressable>
        </View>
        <View style={styles.packsRow}>
          {PRICING_CONFIG.packs.map((p) => (
            <AppPressable
              key={p.id}
              onPress={() => router.push('/pro/packs' as any)}
              style={[styles.pack, p.popular && styles.packPopular]}
              accessibilityLabel={`${p.name}, ${p.credits} crédits, ${formatFCFA(p.price)}`}
            >
              <AppText variant="caption" color={colors.text.muted}>{p.name.replace('Pack ', '')}</AppText>
              <AppText variant="bodyStrong">{p.credits} crédits</AppText>
              <AppText variant="caption" color={colors.text.body}>{formatFCFA(p.price)}</AppText>
            </AppPressable>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing[4]) }]}>
        <Button
          title={billingPlan === 'annual' ? `Passer Pro à l’année · ${formatFCFA(PRICING_CONFIG.proSubscription.annualPrice)}` : `Passer Pro · ${formatFCFA(PRICING_CONFIG.proSubscription.monthlyPrice)} par mois`}
          variant="market"
          size="lg"
          loading={isUpgrading}
          onPress={handleSubscribe}
          fullWidth
        />
        <AppText variant="caption" color={colors.text.muted} center>Payé par Mobile Money. Arrêt quand vous voulez.</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing[4], paddingBottom: spacing[2] },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  headerTitle: { flex: 1, marginLeft: spacing[2] },
  scrollContent: { padding: spacing[4], gap: spacing[4], width: '100%', maxWidth: 640, alignSelf: 'center' },
  intro: { gap: 4 },
  bigTitle: { fontSize: 26, lineHeight: 32, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT },
  card: { backgroundColor: colors.bg.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border.subtle },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  perkIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  flex1: { flex: 1, minWidth: 0 },
  plansRow: { flexDirection: 'row', gap: spacing[3] },
  planCard: {
    flex: 1, minWidth: 0, backgroundColor: colors.bg.surface, borderRadius: 18, borderWidth: 1,
    borderColor: colors.border.DEFAULT, padding: 14, gap: 2,
  },
  planPrice: { fontSize: 22, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, fontVariant: ['tabular-nums'] },
  saveBadge: { alignSelf: 'flex-start', backgroundColor: colors.status.successDark, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, marginBottom: 4 },
  bold: { fontFamily: typography.families.bold },
  packsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  packsLink: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  packsRow: { flexDirection: 'row', gap: spacing[2] },
  pack: {
    flex: 1, alignItems: 'center', gap: 2, paddingVertical: 12, borderRadius: 14,
    backgroundColor: colors.bg.surface, borderWidth: 1, borderColor: colors.border.DEFAULT,
  },
  packPopular: { borderWidth: 2, borderColor: colors.primary.DEFAULT },
  footer: { paddingHorizontal: spacing[4], paddingTop: spacing[3], gap: 8, backgroundColor: colors.bg.surface, borderTopWidth: 1, borderTopColor: colors.border.subtle },
});
