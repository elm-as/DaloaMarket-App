import React, { useMemo, useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, Lightbulb, Wallet } from 'lucide-react-native';
import { supabase } from '@daloa/api';
import { colors, radii, spacing, typography, AppText, AppPressable, Button, Skeleton } from '@daloa/ui';
import { Haptics } from '@daloa/utils';
import { useAuth } from '../../src/context/AuthContext';

interface WeeklyStats {
  days: { day: string; visitors: number }[];
  visitors: number;
  favorites: number;
  messages: number;
  sales: number;
  active_listings: number;
  focus: { listing_id: string; title: string; price: number; visitors: number; favorites: number } | null;
}

const DAY_LETTERS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const CHART_HEIGHT = 120;

/** Un seul conseil concret par semaine, tiré des chiffres du vendeur. */
function weeklyTip(s: WeeklyStats, userId: string) {
  if (s.focus) {
    return {
      text: `« ${s.focus.title} » est vu ${s.focus.visitors} fois mais jamais acheté. Ajoutez une photo portée ou baissez un peu le prix.`,
      cta: 'Modifier l’annonce',
      href: `/listing/create?id=${s.focus.listing_id}`,
    };
  }
  if (s.active_listings === 0) {
    return {
      text: 'Vous n’avez aucune annonce en ligne. Publiez un article pour être vu cette semaine.',
      cta: 'Publier un article',
      href: '/listing/create',
    };
  }
  if (s.favorites > 0 && s.sales === 0) {
    return {
      text: `${s.favorites} personne${s.favorites > 1 ? 's ont' : ' a'} gardé vos articles en favori sans acheter. Une petite baisse de prix peut les décider.`,
      cta: 'Voir ma boutique',
      href: `/seller/${userId}`,
    };
  }
  return {
    text: 'Partagez une annonce en Statut WhatsApp le matin : c’est là que les clients de Daloa regardent.',
    cta: 'Voir ma boutique',
    href: `/seller/${userId}`,
  };
}

export default function StatsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [picked, setPicked] = useState<number | null>(null);

  const { data: stats, isLoading, isError, refetch } = useQuery({
    queryKey: ['seller-weekly-stats', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)('seller_weekly_stats');
      if (error) throw error;
      return data as WeeklyStats;
    },
  });

  const chart = useMemo(() => {
    const days = stats?.days ?? [];
    const max = Math.max(1, ...days.map((d) => d.visitors));
    const best = days.reduce((b, d, i) => (d.visitors > (days[b]?.visitors ?? -1) ? i : b), 0);
    return { days, max, best };
  }, [stats]);

  const funnel = stats
    ? [
        { label: 'Visiteurs', v: stats.visitors },
        { label: 'Favoris', v: stats.favorites },
        { label: 'Messages', v: stats.messages },
        { label: 'Commandes', v: stats.sales },
      ]
    : [];
  const funnelMax = Math.max(1, ...funnel.map((f) => f.v));
  const tip = stats && user ? weeklyTip(stats, user.id) : null;
  const shown = picked != null ? chart.days[picked] : null;

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.header}>
        <AppPressable onPress={() => router.back()} rippleBorderless style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="h2">Statistiques</AppText>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {isError ? (
          <View style={styles.card}>
            <AppText variant="bodyStrong">Les chiffres ne se chargent pas</AppText>
            <AppText variant="caption" color={colors.text.muted}>Vérifiez votre connexion puis réessayez.</AppText>
            <Button title="Réessayer" variant="secondary" onPress={() => refetch()} style={styles.retry} />
          </View>
        ) : isLoading || !stats ? (
          <>
            <Skeleton height={210} borderRadius={radii.xl} />
            <Skeleton height={170} borderRadius={radii.xl} />
          </>
        ) : (
          <>
            {/* Cette semaine */}
            <View style={styles.card}>
              <AppText variant="caption" color={colors.text.muted}>Cette semaine</AppText>
              <View style={styles.headline}>
                <AppText variant="bodyStrong" color={colors.text.body}>
                  {shown ? `Visiteurs le ${new Date(shown.day + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long' })}` : 'Visiteurs de la boutique'}
                </AppText>
                <AppText style={styles.bigNumber}>{(shown ? shown.visitors : stats.visitors).toLocaleString('fr-FR')}</AppText>
              </View>
              <View style={styles.chart} accessibilityLabel={`Visiteurs par jour : ${chart.days.map((d) => d.visitors).join(', ')}`}>
                {chart.days.map((d, i) => {
                  const h = d.visitors > 0 ? Math.max(4, Math.round((d.visitors / chart.max) * CHART_HEIGHT)) : 2;
                  const on = picked === i || (picked == null && i === chart.best && d.visitors > 0);
                  return (
                    <AppPressable
                      key={d.day}
                      onPress={() => {
                        Haptics.selection();
                        setPicked(picked === i ? null : i);
                      }}
                      style={styles.barHit}
                      accessibilityLabel={`${d.visitors} visiteurs`}
                    >
                      <View style={styles.barTrack}>
                        <View style={[styles.bar, { height: h, backgroundColor: on ? colors.primary.DEFAULT : colors.primary[100] }]} />
                      </View>
                      <AppText variant="caption" color={on ? colors.text.DEFAULT : colors.text.muted} style={on ? styles.dayOn : undefined}>
                        {DAY_LETTERS[new Date(d.day + 'T12:00:00').getDay()]}
                      </AppText>
                    </AppPressable>
                  );
                })}
              </View>
            </View>

            {/* Du regard à l'achat */}
            <View style={styles.card}>
              <AppText variant="bodyStrong">Du regard à l’achat</AppText>
              <View style={styles.funnel}>
                {funnel.map((f) => (
                  <View key={f.label} style={styles.funnelRow}>
                    <View style={styles.funnelHead}>
                      <AppText variant="body" color={colors.text.body}>{f.label}</AppText>
                      <AppText variant="bodyStrong">{f.v.toLocaleString('fr-FR')}</AppText>
                    </View>
                    <View style={styles.funnelTrack}>
                      <View style={[styles.funnelFill, { width: `${Math.max(f.v > 0 ? 3 : 0, Math.round((f.v / funnelMax) * 100))}%` }]} />
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* À faire cette semaine */}
            {tip && (
              <View style={[styles.card, styles.tipCard]}>
                <View style={styles.tipHead}>
                  <Lightbulb size={18} color={colors.primary[700]} />
                  <AppText variant="bodyStrong">À faire cette semaine</AppText>
                </View>
                <AppText variant="body" color={colors.text.body}>{tip.text}</AppText>
                <Button title={tip.cta} variant="secondary" onPress={() => router.push(tip.href as any)} fullWidth />
              </View>
            )}

            <AppPressable onPress={() => router.push('/mes-revenus' as any)} style={styles.linkRow}>
              <Wallet size={20} color={colors.status.successDark} />
              <AppText variant="bodyStrong" style={styles.flex}>Mes revenus</AppText>
              <ChevronRight size={16} color={colors.text.subtle} />
            </AppPressable>
          </>
        )}
        <View style={{ height: insets.bottom + spacing[6] }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingHorizontal: spacing[3], paddingBottom: spacing[3] },
  backBtn: { width: 44, height: 44, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  scroll: { padding: spacing[4], paddingTop: 0, gap: spacing[3] },
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    padding: spacing[4],
    gap: spacing[2],
  },
  headline: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  bigNumber: { fontSize: 28, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, fontVariant: ['tabular-nums'] },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, marginTop: spacing[2] },
  barHit: { flex: 1, alignItems: 'center', gap: 6, minHeight: 44 },
  barTrack: { height: CHART_HEIGHT, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '70%', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  dayOn: { fontFamily: typography.families.bold },
  funnel: { gap: spacing[3], marginTop: spacing[1] },
  funnelRow: { gap: 6 },
  funnelHead: { flexDirection: 'row', justifyContent: 'space-between' },
  funnelTrack: { height: 8, borderRadius: 4, backgroundColor: colors.bg.subtle, overflow: 'hidden' },
  funnelFill: { height: 8, borderRadius: 4, backgroundColor: colors.primary.DEFAULT },
  tipCard: { backgroundColor: colors.primary[50], borderColor: colors.primary[100] },
  tipHead: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  retry: { marginTop: spacing[2] },
  flex: { flex: 1 },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 52,
    paddingHorizontal: spacing[4],
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    backgroundColor: colors.bg.surface,
  },
});
