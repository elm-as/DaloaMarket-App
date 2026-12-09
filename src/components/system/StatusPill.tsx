import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff, Check, Sparkles, X } from 'lucide-react-native';
import { colors, AppText, typography } from '@daloa/ui';
import { Haptics } from '@daloa/utils';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useStoreUpdate } from '../../hooks/useStoreUpdate';

const TAB_BAR_HEIGHT = 58;

/**
 * Une seule pastille d'état à la fois, au-dessus de la barre d'onglets.
 * Priorité : pas de connexion > connexion rétablie > nouvelle version.
 * Même comportement que la pastille du PWA, pour que les deux se ressemblent.
 */
export const StatusPill: React.FC = () => {
  const insets = useSafeAreaInsets();
  const network = useNetworkStatus();
  const update = useStoreUpdate();
  const [updateDismissed, setUpdateDismissed] = useState(false);

  const kind =
    network === 'offline'
      ? 'offline'
      : network === 'reconnected'
        ? 'reconnected'
        : update.available && !updateDismissed
          ? 'update'
          : null;

  if (!kind) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: insets.bottom + TAB_BAR_HEIGHT + 12 }]}
    >
      <Animated.View
        key={kind}
        entering={FadeInDown.springify().damping(18)}
        exiting={FadeOutDown.duration(180)}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[
          styles.pill,
          kind === 'offline' && styles.offline,
          kind === 'reconnected' && styles.reconnected,
          kind === 'update' && styles.update,
        ]}
      >
        {kind === 'offline' && (
          <>
            <WifiOff size={16} color={colors.status.warningDark} strokeWidth={2} />
            <AppText variant="caption" color={colors.text.DEFAULT} style={styles.text}>
              Pas de connexion. Vérifiez vos données mobiles.
            </AppText>
          </>
        )}
        {kind === 'reconnected' && (
          <>
            <Check size={16} color="#FFFFFF" strokeWidth={2.5} />
            <AppText variant="caption" color="#FFFFFF" style={styles.text}>
              Connexion rétablie
            </AppText>
          </>
        )}
        {kind === 'update' && (
          <>
            <Sparkles size={16} color={colors.primary[600]} strokeWidth={2} />
            <AppText variant="caption" color={colors.text.DEFAULT} style={styles.text}>
              Nouvelle version disponible
            </AppText>
            <Pressable
              onPress={() => {
                Haptics.mediumImpact();
                update.start();
              }}
              style={({ pressed }) => [styles.updateBtn, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
            >
              <AppText variant="caption" color="#FFFFFF" style={styles.updateBtnText}>
                Mettre à jour
              </AppText>
            </Pressable>
            <Pressable
              onPress={() => setUpdateDismissed(true)}
              hitSlop={10}
              accessibilityLabel="Plus tard"
              style={styles.close}
            >
              <X size={14} color={colors.text.subtle} strokeWidth={2} />
            </Pressable>
          </>
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 100,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 999,
    paddingVertical: 9,
    paddingLeft: 14,
    paddingRight: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  offline: { backgroundColor: colors.bg.surface, borderWidth: 1, borderColor: colors.status.warningBorder },
  reconnected: { backgroundColor: '#059669' },
  update: {
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    paddingRight: 6,
    paddingVertical: 6,
  },
  text: { fontFamily: typography.families.medium },
  updateBtn: {
    backgroundColor: colors.primary[600],
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  updateBtnText: { fontFamily: typography.families.semibold },
  close: { padding: 4 },
});
