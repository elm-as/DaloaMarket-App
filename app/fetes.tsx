import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Gift } from 'lucide-react-native';
import { AppPressable, AppText, Button, colors, EmptyState, spacing, typography } from '@daloa/ui';
import { useScreenTop } from '../src/hooks/useScreenTop';
import { safeBack } from '../src/utils/navigation';
import { festivePhase } from '../src/lib/season';
import { fetchDailyGifts, readOpenedGifts, saveOpenedGifts, timeToNextGifts, type DailyGift } from '../src/lib/gifts';
import { GiftBox } from '../src/components/fetes/GiftBox';
import { GiftBoxLoading } from '../src/components/fetes/GiftBoxLoading';
import { MarketPattern } from '../src/components/common/MarketPattern';

/**
 * Les cadeaux du jour (même page que /fetes sur le site) : chaque matin,
 * 12 articles de Daloa emballés. On les déballe, puis on les offre.
 */
export default function FetesScreen() {
  const router = useRouter();
  const top = useScreenTop();
  const phase = festivePhase();
  const [gifts, setGifts] = useState<DailyGift[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [opened, setOpened] = useState<string[]>([]);

  useEffect(() => {
    readOpenedGifts().then(setOpened);
    if (!phase) return;
    fetchDailyGifts(12).then(setGifts).catch(() => setFailed(true));
  }, [phase]);

  const open = (id: string) =>
    setOpened((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      saveOpenedGifts(next);
      return next;
    });

  const openAll = () => {
    if (!gifts) return;
    const next = gifts.map((g) => g.id);
    saveOpenedGifts(next);
    setOpened(next);
  };

  const left = gifts ? gifts.filter((g) => !opened.includes(g.id)).length : 0;

  return (
    <View style={[styles.root, { paddingTop: top }]}>
      <MarketPattern />
      <View style={styles.header}>
        <AppPressable onPress={() => safeBack(router, '/(tabs)')} rippleBorderless style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
      </View>

      {!phase ? (
        <EmptyState
          icon={<Gift size={28} color={colors.primary[700]} />}
          title="Les cadeaux reviennent le 1er décembre"
          description="Chaque matin des fêtes, de nouveaux paquets à ouvrir."
          actionTitle="Voir les annonces"
          onActionPress={() => router.push('/(tabs)' as any)}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.intro}>
            <AppText variant="caption" color={colors.primary[700]} style={styles.kicker}>
              {phase === 'noel' ? 'NOËL À DALOA' : 'NOUVEL AN À DALOA'}
            </AppText>
            <AppText variant="h1" center>Les cadeaux du jour 🎁</AppText>
            <AppText variant="body" color={colors.text.body} center>
              Offrez ça à la personne qui le mérite. Ouvrez les paquets pour découvrir l’article et son prix.
            </AppText>
            <AppText variant="caption" color={colors.text.muted} center>Nouveaux paquets dans {timeToNextGifts()}</AppText>
          </View>

          {failed ? (
            <AppText variant="body" color={colors.text.body} center>Les paquets n’ont pas pu être chargés. Réessayez plus tard.</AppText>
          ) : !gifts ? (
            <>
              <AppText variant="bodyStrong" center>On prépare les paquets…</AppText>
              <View style={styles.grid}>
                {[0, 1, 2, 3].map((i) => (
                  <View key={i} style={styles.col}>
                    <GiftBoxLoading index={i} />
                  </View>
                ))}
              </View>
            </>
          ) : gifts.length === 0 ? (
            <AppText variant="body" color={colors.text.body} center>Pas de paquets aujourd’hui. Revenez demain matin.</AppText>
          ) : (
            <>
              <View style={styles.grid}>
                {gifts.map((g, i) => (
                  <View key={g.id} style={styles.col}>
                    <GiftBox gift={g} index={i} opened={opened.includes(g.id)} onOpen={open} />
                  </View>
                ))}
              </View>
              {left > 0 ? (
                <Button title={`Tout déballer (${left})`} variant="outline" size="lg" onPress={openAll} fullWidth />
              ) : (
                <AppText variant="body" color={colors.text.body} center>
                  Tout est ouvert. Nouveaux paquets dans {timeToNextGifts()}.
                </AppText>
              )}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing[4], paddingBottom: spacing[2] },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing[4], paddingBottom: spacing[10], gap: spacing[5] },
  intro: { alignItems: 'center', gap: 6 },
  kicker: { fontFamily: typography.families.bold, letterSpacing: 0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing[5] },
  col: { width: '48%' },
});
