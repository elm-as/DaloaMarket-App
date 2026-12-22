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

const FIRST_SHOWN = 18;

interface WelcomeSheetProps {
  enabled: boolean;
  onDistrict?: (d: string) => void;
  /** Rouvert depuis « Livré à » pour changer de quartier sans compte. */
  open?: boolean;
  current?: string | null;
  onClose?: () => void;
}

/**
 * Bienvenue (maquette Bienvenue) : affichée une seule fois, à la toute
 * première ouverture. Aucun compte demandé. Un seul appui sur un quartier
 * l'enregistre et ouvre les annonces : pas de bouton à valider ensuite.
 */
export function WelcomeSheet({ enabled, onDistrict, open = false, current = null, onClose }: WelcomeSheetProps) {
  const router = useRouter();
  const screenTop = useScreenTop();
  const [firstVisit, setFirstVisit] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const visible = firstVisit || open;

  useEffect(() => {
    if (!enabled) {
      // Session retrouvée juste après l'ouverture : un compte existe déjà.
      setFirstVisit(false);
      return;
    }
    SecureStorageAdapter.getItem(SEEN_KEY)
      .then((v) => {
        if (!v) setFirstVisit(true);
      })
      .catch(() => {});
  }, [enabled]);

  const close = (target?: string) => {
    void SecureStorageAdapter.setItem(SEEN_KEY, '1');
    setFirstVisit(false);
    setShowAll(false);
    onClose?.();
    if (target) router.push(target as any);
  };

  const choose = (d: string) => {
    void SecureStorageAdapter.setItem(PREFERRED_DISTRICT_KEY, d);
    onDistrict?.(d);
    close();
  };

  const districts = showAll ? DALOA_DISTRICTS : DALOA_DISTRICTS.slice(0, FIRST_SHOWN);

  if (!visible) return null;

  return (
    <Modal visible animationType="fade" onRequestClose={() => close()}>
      <View style={[styles.container, { paddingTop: screenTop }]}>
        <View style={styles.top}>
          <AppPressable onPress={() => close()} style={styles.skip} accessibilityLabel={firstVisit ? 'Passer' : 'Fermer'}>
            <AppText variant="label" color={colors.text.muted}>{firstVisit ? 'Passer' : 'Fermer'}</AppText>
          </AppPressable>
        </View>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {firstVisit && (
            <>
              <View style={styles.logo}>
                <ShoppingBag size={32} color={colors.primary[700]} />
              </View>
              <AppText variant="h1" style={styles.title}>Achetez et vendez à Daloa, livré chez vous</AppText>
              <AppText variant="body" color={colors.text.body}>
                Payez par Mobile Money : votre argent est gardé jusqu’à la livraison. Ou en espèces. Pas de compte à créer pour regarder.
              </AppText>
            </>
          )}

          <AppText variant="bodyStrong" style={styles.question}>Vous êtes dans quel quartier ?</AppText>
          <View style={styles.chips}>
            {districts.map((d) => {
              const on = current === d;
              return (
                <AppPressable
                  key={d}
                  haptic="selection"
                  onPress={() => choose(d)}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityState={{ selected: on }}
                >
                  <AppText variant="label" color={on ? colors.primary[700] : colors.text.body}>{d}</AppText>
                </AppPressable>
              );
            })}
            {!showAll && (
              <AppPressable haptic="selection" onPress={() => setShowAll(true)} style={styles.chip} accessibilityLabel="Voir les autres quartiers">
                <AppText variant="label" color={colors.primary[700]}>Autre quartier</AppText>
              </AppPressable>
            )}
          </View>
          <AppText variant="caption" color={colors.text.muted}>
            Touchez votre quartier pour voir les annonces. Vous pourrez le changer dans « Livré à ».
          </AppText>
        </ScrollView>
        {firstVisit && (
          <View style={styles.footer}>
            <AppPressable onPress={() => close('/auth/login')} style={styles.secondary} accessibilityLabel="J'ai déjà un compte">
              <AppText variant="label" color={colors.text.DEFAULT}>J'ai déjà un compte</AppText>
            </AppPressable>
          </View>
        )}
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
  chip: { height: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', borderWidth: 1, borderColor: colors.border.DEFAULT },
  chipOn: { backgroundColor: colors.primary[50], borderColor: colors.primary.DEFAULT },
  footer: { paddingHorizontal: spacing[5], paddingBottom: spacing[6], gap: 6, maxWidth: 560, width: '100%', alignSelf: 'center' },
  secondary: { height: 48, alignItems: 'center', justifyContent: 'center' },
});
