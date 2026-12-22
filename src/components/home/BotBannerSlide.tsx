import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { AppPressable, AppText, WhatsAppIcon, radii, spacing, typography } from '@daloa/ui';
import { PromoBanner } from '@daloa/types';
import { BANNER_HEIGHT } from './homeBannerConfig';

interface BotBannerSlideProps {
  banner: PromoBanner;
  width: number;
  onPress: (banner: PromoBanner) => void;
}

/**
 * Affiche du bot WhatsApp : les textes à gauche, une vraie conversation à droite.
 * Même dessin que sur le site, sans le voile sombre des affiches photo.
 */
export const BotBannerSlide: React.FC<BotBannerSlideProps> = ({ banner, width, onPress }) => (
  <AppPressable
    haptic="medium"
    onPress={() => onPress(banner)}
    style={[styles.card, { width }]}
    accessibilityRole="button"
    accessibilityLabel={`${banner.title}. ${banner.subtitle || ''}`}
  >
    <Image source={require('../../../assets/motif-blanc.png')} resizeMode="repeat" style={styles.pattern} />
    <View style={styles.texts}>
      {banner.badge_text ? (
        <View style={styles.badge}>
          <AppText variant="caption" color="#3B2300" style={styles.badgeText}>{banner.badge_text}</AppText>
        </View>
      ) : null}
      <AppText variant="h2" color="#FFFFFF" numberOfLines={3} style={styles.title}>{banner.title}</AppText>
      {banner.subtitle ? (
        <AppText variant="caption" color="#FFFFFF" numberOfLines={2} style={styles.subtitle}>{banner.subtitle}</AppText>
      ) : null}
      <View style={styles.cta}>
        <WhatsAppIcon size={16} color="#075E3B" />
        <AppText variant="caption" color="#075E3B" style={styles.ctaText}>Écrire au bot</AppText>
      </View>
    </View>
    <Image
      source={require('../../../assets/bot-conversation.png')}
      resizeMode="contain"
      style={{ width: Math.min(width * 0.54, 226), aspectRatio: 4 / 3 }}
    />
  </AppPressable>
);

const styles = StyleSheet.create({
  card: {
    height: BANNER_HEIGHT,
    borderRadius: radii['2xl'],
    overflow: 'hidden',
    backgroundColor: '#087A4C',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: spacing[4],
    paddingRight: 6,
  },
  pattern: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  texts: { flex: 1, alignItems: 'flex-start' },
  badge: { backgroundColor: '#FFC15E', borderRadius: radii.full, paddingHorizontal: 9, paddingVertical: 2, marginBottom: 7 },
  badgeText: { fontSize: 10, lineHeight: 14, fontFamily: typography.families.extrabold },
  title: { fontSize: 18, lineHeight: 21, fontFamily: typography.families.black },
  subtitle: { fontSize: 12, lineHeight: 16, marginTop: 5 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.full,
    paddingHorizontal: 11,
    paddingVertical: 7,
    marginTop: 10,
  },
  ctaText: { fontSize: 12, lineHeight: 16, fontFamily: typography.families.bold },
});
