import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ShoppingBag } from 'lucide-react-native';
import { AppPressable, AppText, colors, spacing, typography } from '@daloa/ui';
import { DALOA_DISTRICTS } from '@daloa/config';
import { SecureStorageAdapter } from '@daloa/utils';
import { useScreenTop } from '../../hooks/useScreenTop';

const SEEN_KEY = 'daloamarket_welcome_v1';
export const PREFERRED_DISTRICT_KEY = 'daloamarket_district_v1';

/** Quartier choisi à la bienvenue (pour les visiteurs sans compte). */
export function usePreferredDistrict(): string | null {
  const [d, setD] = useState<string | null>(null);
  useEffect(() => {
    SecureStorageAdapter.getItem(PREFERRED_DISTRICT_KEY).then((v) => setD(v || null)).catch(() => {});
  }, []);
  return d;
}

/**
 * Bienvenue (maquette Bienvenue) : affichée une seule fois, à la toute
 * première ouverture. Aucun compte demandé : on choisit son quartier et on
 * regarde les annonces.
 */
export function WelcomeSheet({ enabled, onDistrict }: { enabled: boolean; onDistrict?: (d: string) => void }) {
  const router = useRouter();
  const screenTop = useScreenTop();
  const [visible, setVisible] = useState(false);
  const [district, setDistrict] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      // Session retrouvée juste après l'ouverture : un compte existe déjà.
      setVisible(false);
      return;
    }
    SecureStorageAdapter.getItem(SEEN_KEY)
      .then((v) => {
        if (!v) setVisible(true);
      })
      .catch(() => {});
  }, [enabled]);

  const close = (target?: string) => {
    void SecureStorageAdapter.setItem(SEEN_KEY, '1');
    if (district) {
      void SecureStorageAdapter.setItem(PREFERRED_DISTRICT_KEY, district);
      onDistrict?.(district);
    }
    setVisible(false);
    if (target) router.push(target as any);
  };

  if (!visible) return null;

  return (
    <Modal visible animationType="fade" onRequestClose={() => close()}>
      <View style={[styles.container, { paddingTop: screenTop }]}>
        <View style={styles.top}>
          <AppPressable onPress={() => close()} style={styles.skip} accessibilityLabel="Passer">
            <AppText variant="label" color={colors.text.muted}>Passer</AppText>
          </AppPressable>
        </View>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.logo}>
            <ShoppingBag size={32} color={colors.primary[700]} />
          </View>
          <AppText variant="h1" style={styles.title}>Achetez et vendez à Daloa, livré chez vous</AppText>
          <AppText variant="body" color={colors.text.body}>
            Payez à la livraison ou par Mobile Money. Pas de compte à créer pour regarder.
          </AppText>

          <AppText variant="bodyStrong" style={styles.question}>Vous êtes dans quel quartier ?</AppText>
          <View style={styles.chips}>
            {DALOA_DISTRICTS.slice(0, 18).map((d) => {
              const on = district === d;
              return (
                <AppPressable
                  key={d}
                  haptic="selection"
                  onPress={() => setDistrict(on ? null : d)}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityState={{ selected: on }}
                >
                  <AppText variant="label" color={on ? colors.primary[700] : colors.text.body}>{d}</AppText>
                </AppPressable>
              );
            })}
          </View>
          <AppText variant="caption" color={colors.text.muted}>
            On vous montre d'abord ce qui est près de vous. Modifiable à tout moment.
          </AppText>
        </ScrollView>
        <View style={styles.footer}>
          <AppPressable onPress={() => close()} style={styles.cta} accessibilityLabel="Voir les annonces">
            <AppText variant="bodyStrong" color={colors.text.inverse} style={styles.ctaText}>Voir les annonces</AppText>
          </AppPressable>
          <AppPressable onPress={() => close('/auth/login')} style={styles.secondary} accessibilityLabel="J'ai déjà un compte">
            <AppText variant="label" color={colors.text.DEFAULT}>J'ai déjà un compte</AppText>
          </AppPressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.surface },
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing[4] },
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  scroll: { paddingHorizontal: spacing[5], paddingBottom: spacing[6], gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
  logo: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center', marginBottom: spacing[2] },
  title: { fontSize: 28, lineHeight: 34, fontFamily: typography.families.extrabold },
  question: { fontSize: 17, marginTop: spacing[4] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: { height: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', borderWidth: 1, borderColor: colors.border.DEFAULT },
  chipOn: { backgroundColor: colors.primary[50], borderColor: colors.primary.DEFAULT },
  footer: { paddingHorizontal: spacing[5], paddingBottom: spacing[6], gap: 6, maxWidth: 560, width: '100%', alignSelf: 'center' },
  cta: { height: 54, borderRadius: 16, backgroundColor: colors.primary.DEFAULT, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 16, fontFamily: typography.families.bold },
  secondary: { height: 48, alignItems: 'center', justifyContent: 'center' },
});
