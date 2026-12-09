import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, ArrowRight, ShieldCheck } from 'lucide-react-native';
import { colors, spacing, radii, AppText, AppPressable, useAccent, typography } from '@daloa/ui';
import { usePhase } from '../../context/PhaseContext';

interface ProfileProBannerProps {
  isPro: boolean;
  onBecomePro: () => void;
}

export const ProfileProBanner: React.FC<ProfileProBannerProps> = ({
  isPro,
  onBecomePro,
}) => {
  const accent = useAccent();
  const { enableSellerBadge } = usePhase();

  // Si l'utilisateur est déjà Pro ou si l'abonnement Pass Vendeur Pro est désactivé dans /admin : masquer
  // Si l'utilisateur est déjà Pro ou si le Pass Vendeur Pro est désactivé dans /admin : masquer
  if (isPro || !enableSellerBadge) return null;

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[colors.primary[50], colors.bg.surface]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        {/* Header avec badge doré */}
        <View style={styles.topRow}>
          <View style={styles.goldBadge}>
            <Sparkles size={12} color={colors.primary[700]} />
            <AppText variant="overline" color={colors.primary[700]} style={styles.goldBadgeText}>
              PASS VENDEUR PRO
            </AppText>
          </View>
          <View style={styles.secureTag}>
            <ShieldCheck size={12} color={colors.text.muted} />
            <AppText variant="caption" color={colors.text.muted} style={styles.secureText}>
              DaloaMarket Pro
            </AppText>
          </View>
        </View>

        {/* Titre & Description */}
        <AppText variant="title" color={colors.text.DEFAULT} style={styles.title}>
          Multipliez vos ventes avec le Pass Pro
        </AppText>
        <AppText variant="caption" color={colors.text.muted} style={styles.desc}>
          Débloquez le paiement Cash à la livraison (COD), vos livreurs affiliés et votre vitrine personnalisée.
        </AppText>

        {/* Bouton CTA */}
        <AppPressable
          onPress={onBecomePro}
          style={styles.ctaBtn}
          accessibilityLabel="Activer le Pass Vendeur Pro"
        >
          <AppText variant="bodyStrong" color={colors.text.inverse} style={styles.ctaText}>
            Activer le Pass Pro
          </AppText>
          <ArrowRight size={15} color={colors.text.inverse} />
        </AppPressable>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing[4],
    marginBottom: spacing[3],
  },
  card: {
    padding: spacing[4],
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.primary[100],
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing[2],
  },
  goldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.primary[100],
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  goldBadgeText: {
    fontFamily: typography.families.extrabold,
    fontSize: 10,
  },
  secureTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  secureText: {
    fontSize: 10,
    fontFamily: typography.families.semibold,
  },
  title: {
    fontFamily: typography.families.black,
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 4,
  },
  desc: {
    fontSize: 11,
    lineHeight: 16,
    marginBottom: spacing[3],
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary.DEFAULT,
    paddingVertical: 9,
    borderRadius: radii.lg,
  },
  ctaText: {
    fontFamily: typography.families.extrabold,
    fontSize: 12,
  },
});
