import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Banknote, ChevronRight } from 'lucide-react-native';
import { AppPressable, AppText, colors } from '@daloa/ui';

/** Rappel dans Moi quand le paiement à la livraison est en pause sur le compte. */
export function CodPausedBanner({ onPress }: { onPress: () => void }) {
  return (
    <AppPressable onPress={onPress} style={styles.banner} accessibilityLabel="Paiement à la livraison en pause, en savoir plus">
      <Banknote size={20} color={colors.status.warningDark} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong">Paiement à la livraison en pause</AppText>
        <AppText variant="caption" color={colors.text.body}>Mobile Money et retrait en boutique restent ouverts.</AppText>
      </View>
      <ChevronRight size={18} color={colors.text.subtle} />
    </AppPressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16,
    backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A',
  },
  flex: { flex: 1, minWidth: 0 },
});
