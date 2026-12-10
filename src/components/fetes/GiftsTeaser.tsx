import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { AppPressable, AppText, colors, spacing } from '@daloa/ui';
import { festivePhase } from '../../lib/season';
import { GIFT_PAPERS } from '../../lib/gifts';

/** Accueil, pendant les fêtes : trois petits paquets qui mènent aux cadeaux du jour. */
export function GiftsTeaser() {
  const router = useRouter();
  if (!festivePhase()) return null;
  return (
    <AppPressable onPress={() => router.push('/fetes' as any)} style={styles.wrap} accessibilityLabel="Les cadeaux du jour">
      <View style={styles.boxes}>
        {GIFT_PAPERS.slice(0, 3).map((p, i) => (
          <View
            key={i}
            style={[
              styles.mini,
              { backgroundColor: p.paper, width: 22 + i * 4, height: 24 + i * 5 },
            ]}
          >
            <View style={[styles.rv, { backgroundColor: p.ribbon }]} />
            <View style={[styles.rh, { backgroundColor: p.ribbon }]} />
          </View>
        ))}
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">Les cadeaux du jour</AppText>
        <AppText variant="caption" color={colors.text.muted}>12 paquets à déballer, nouveaux chaque matin</AppText>
      </View>
      <ChevronRight size={20} color={colors.text.subtle} />
    </AppPressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    marginHorizontal: spacing[4],
    marginBottom: spacing[3],
    padding: spacing[3],
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: colors.bg.surface,
  },
  boxes: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  mini: { borderRadius: 5, overflow: 'hidden' },
  rv: { position: 'absolute', top: 0, bottom: 0, left: '42%', width: 4 },
  rh: { position: 'absolute', left: 0, right: 0, top: '35%', height: 4 },
  flex: { flex: 1, minWidth: 0 },
});
