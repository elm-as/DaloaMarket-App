import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Bike, ChevronRight } from 'lucide-react-native';
import { colors, spacing, AppText, AppPressable } from '@daloa/ui';
import { PRICING_CONFIG } from '@daloa/config';
import { formatFCFA } from '@daloa/utils';

/** Accueil : une simple ligne vers l'envoi de colis, dans le même style que « Les cadeaux du jour ». */
export const HomeDeliveryBanner: React.FC = () => {
  const router = useRouter();
  const price = formatFCFA(PRICING_CONFIG.delivery.baseFee);

  return (
    <AppPressable
      onPress={() => router.push('/express' as any)}
      style={styles.row}
      accessibilityLabel={`Envoyer un colis dans Daloa, dès ${price}`}
    >
      <Bike size={24} color={colors.primary[700]} />
      <View style={styles.texts}>
        <AppText variant="bodyStrong">Envoyer un colis</AppText>
        <AppText variant="caption" color={colors.text.muted}>Un livreur passe le prendre, dès {price}</AppText>
      </View>
      <ChevronRight size={20} color={colors.text.subtle} />
    </AppPressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    marginHorizontal: spacing[4],
    marginBottom: spacing[3],
    padding: spacing[3],
    minHeight: 64,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: colors.bg.surface,
  },
  texts: { flex: 1, minWidth: 0 },
});
