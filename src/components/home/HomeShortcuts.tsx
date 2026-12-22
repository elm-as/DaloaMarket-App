import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bike, Gift } from 'lucide-react-native';
import { AppPressable, AppText, WhatsAppIcon, colors, spacing } from '@daloa/ui';
import { festivePhase } from '../../lib/season';
import { openWhatsAppBot } from '../../lib/whatsappBot';

/**
 * Accueil : une seule rangée de raccourcis (cadeaux pendant les fêtes, colis,
 * robot WhatsApp) à la place de trois cartes empilées. Même rangée que le site.
 */
export function HomeShortcuts() {
  const router = useRouter();
  const items = [
    ...(festivePhase()
      ? [{ label: 'Cadeaux du jour', bg: '#FEF2F2', icon: <Gift size={22} color={colors.status.error} />, onPress: () => router.push('/fetes' as any) }]
      : []),
    { label: 'Envoyer un colis', bg: colors.primary[50], icon: <Bike size={22} color={colors.primary[700]} />, onPress: () => router.push('/express' as any) },
    { label: 'Chercher sur WhatsApp', bg: '#E9F7EF', icon: <WhatsAppIcon size={22} color="#128C4B" />, onPress: () => openWhatsAppBot() },
  ];

  return (
    <View style={styles.row}>
      {items.map((it) => (
        <AppPressable key={it.label} onPress={it.onPress} style={styles.tile} accessibilityLabel={it.label}>
          <View style={[styles.icon, { backgroundColor: it.bg }]}>{it.icon}</View>
          <AppText variant="label" center numberOfLines={2}>{it.label}</AppText>
        </AppPressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing[2], marginHorizontal: spacing[3], marginTop: spacing[2], marginBottom: spacing[3] },
  tile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: spacing[2],
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[1],
    borderRadius: 18,
    backgroundColor: colors.bg.surface,
  },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
