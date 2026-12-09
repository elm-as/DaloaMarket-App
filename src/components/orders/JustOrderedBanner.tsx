import React from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { PartyPopper } from 'lucide-react-native';
import { colors, spacing, radii, AppText, typography } from '@daloa/ui';
import { isFestiveSeason, festiveGreeting } from '../../lib/season';

/**
 * Bandeau court en haut de la commande qui vient d'être passée.
 * Pendant les fêtes (15 décembre au 6 janvier), il ajoute un mot de l'équipe.
 */
export const JustOrderedBanner: React.FC = () => {
  const festive = isFestiveSeason();
  return (
    <Animated.View entering={FadeInDown.springify().damping(16)} style={styles.banner}>
      <View style={styles.icon}>
        <PartyPopper size={18} color={colors.primary[700]} strokeWidth={2} />
      </View>
      <View style={styles.texts}>
        <AppText variant="body" style={styles.title}>
          Commande envoyée au vendeur
        </AppText>
        {festive && (
          <AppText variant="caption" color={colors.primary[700]}>
            {festiveGreeting()} de la part de toute l’équipe DaloaMarket 🎄
          </AppText>
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: colors.primary[50],
    borderRadius: radii.xl,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    marginBottom: spacing[3],
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  title: { fontFamily: typography.families.semibold, color: colors.text.DEFAULT },
});
