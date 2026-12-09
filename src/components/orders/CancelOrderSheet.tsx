import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MessageCircle } from 'lucide-react-native';
import { AppPressable, AppText, BottomSheet, Button, colors, spacing, typography } from '@daloa/ui';
import { formatFCFA } from '@daloa/utils';

const REASONS = ["J'ai changé d'avis", 'Trouvé moins cher', 'Délai trop long', "Erreur dans l'article", 'Autre raison'];

interface Props {
  visible: boolean;
  order: any;
  loading: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  onMessageSeller?: () => void;
}

/**
 * Annuler la commande (maquette AnnulerSheet) : ce que l'on récupère,
 * un motif en un geste, et l'alternative « écrire au vendeur ».
 */
export function CancelOrderSheet({ visible, order, loading, onClose, onConfirm, onMessageSeller }: Props) {
  const [reason, setReason] = useState<string | null>(null);
  const paidOnline = ['paid', 'confirmed'].includes(order?.status) && !['cash_at_shop', 'cod'].includes(order?.payment_method ?? '');
  const message = paidOnline
    ? `C'est gratuit tant que le colis n'est pas parti. Les ${formatFCFA(order?.total_amount || 0)} vous sont remboursés sur Mobile Money.`
    : "C'est gratuit tant que le colis n'est pas parti. Vous n'avez rien payé.";

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Annuler la commande ?">
      <View style={styles.body}>
        <AppText variant="body" color={colors.text.body}>{message}</AppText>

        <AppText variant="label" color={colors.text.muted} style={styles.section}>POURQUOI ? (FACULTATIF)</AppText>
        <View style={styles.chips}>
          {REASONS.map((r) => {
            const on = reason === r;
            return (
              <AppPressable
                key={r}
                haptic="selection"
                onPress={() => setReason(on ? null : r)}
                style={[styles.chip, on && styles.chipOn]}
                accessibilityState={{ selected: on }}
              >
                <AppText variant="label" color={on ? colors.primary[700] : colors.text.body}>{r}</AppText>
              </AppPressable>
            );
          })}
        </View>

        {onMessageSeller && (
          <AppPressable onPress={onMessageSeller} style={styles.alt} accessibilityLabel="Écrire au vendeur">
            <MessageCircle size={20} color={colors.secondary.DEFAULT} />
            <View style={styles.flex}>
              <AppText variant="body">Plutôt changer d'adresse ou d'heure ?</AppText>
              <AppText variant="label" color={colors.secondary.DEFAULT}>Écrire au vendeur</AppText>
            </View>
          </AppPressable>
        )}

        <Button
          title="Oui, annuler"
          variant="danger"
          size="lg"
          loading={loading}
          onPress={() => onConfirm(reason ? `Acheteur : ${reason}` : "Annulation demandée par l'acheteur")}
          fullWidth
        />
        <Button title="Garder ma commande" variant="ghost" size="md" disabled={loading} onPress={onClose} fullWidth />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing[3], paddingBottom: spacing[2] },
  section: { fontSize: 13, fontFamily: typography.families.bold, marginTop: spacing[1] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: { height: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', borderWidth: 1, borderColor: colors.border.DEFAULT, backgroundColor: colors.bg.surface },
  chipOn: { backgroundColor: colors.primary[50], borderColor: colors.primary.DEFAULT },
  alt: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.secondary[50] },
  flex: { flex: 1, minWidth: 0 },
});
