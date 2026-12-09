import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { AlertTriangle } from 'lucide-react-native';
import { colors, spacing, Button, AppText } from '@daloa/ui';
import { openSupport } from '../../lib/support';

interface CrashScreenProps {
  onRetry: () => void;
}

/**
 * Écran affiché si un écran plante (ErrorBoundary d'Expo Router).
 * Ton calme, une action principale, le support en second.
 * Pas de hook de contexte ici : les providers peuvent être indisponibles.
 */
export const CrashScreen: React.FC<CrashScreenProps> = ({ onRetry }) => (
  <View style={styles.container}>
    <View style={styles.iconBox}>
      <AlertTriangle size={34} color={colors.primary[600]} strokeWidth={2} />
    </View>
    <AppText variant="h2" center>
      Cette page a eu un souci
    </AppText>
    <AppText variant="body" color={colors.text.muted} center style={styles.message}>
      Votre panier, vos commandes et votre argent sont en sécurité. Rechargez, ça repart en général.
    </AppText>
    <Button title="Recharger" variant="primary" size="md" onPress={onRetry} style={styles.button} />
    <Pressable
      onPress={() => openSupport("Bonjour, un écran de l'app DaloaMarket ne s'affiche pas.")}
      hitSlop={8}
      accessibilityRole="link"
    >
      <AppText variant="caption" color={colors.text.muted} style={styles.link}>
        Ça recommence ? Écrire au support
      </AppText>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[6],
    gap: spacing[3],
  },
  iconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[2],
  },
  message: { maxWidth: 300 },
  button: { marginTop: spacing[3], minWidth: 180 },
  link: { marginTop: spacing[2], textDecorationLine: 'underline' },
});
