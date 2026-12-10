import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AppText, Input, colors, spacing, typography } from '@daloa/ui';
import type { GiftRecipient } from '../../lib/gifts';

/** Mode « Offrir » : à qui livrer le cadeau, et un mot facultatif. */
export function GiftRecipientCard({
  value,
  onChange,
  error,
}: {
  value: GiftRecipient;
  onChange: (next: GiftRecipient) => void;
  error?: string | null;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <AppText variant="bodyStrong" style={styles.title}>Pour qui est le cadeau ?</AppText>
        <AppText variant="caption" color={colors.text.muted}>
          Le livreur appelle cette personne. Elle ne voit jamais le prix.
        </AppText>
      </View>
      <Input
        label="Son prénom"
        placeholder="Ex : Awa"
        value={value.recipient_name}
        onChangeText={(t) => onChange({ ...value, recipient_name: t.slice(0, 60) })}
        autoCapitalize="words"
        autoComplete="off"
      />
      <Input
        label="Son numéro"
        placeholder="07 07 12 34 56"
        value={value.recipient_phone}
        onChangeText={(t) => onChange({ ...value, recipient_phone: t.slice(0, 20) })}
        keyboardType="phone-pad"
        autoComplete="off"
      />
      <Input
        label="Un petit mot (facultatif)"
        placeholder="Joyeux Noël ! Tu le mérites."
        value={value.message || ''}
        onChangeText={(t) => onChange({ ...value, message: t.slice(0, 200) })}
        multiline
        error={error || undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bg.surface, borderRadius: 18, padding: 14, gap: spacing[2] },
  head: { gap: 2, marginBottom: spacing[1] },
  title: { fontSize: 17, fontFamily: typography.families.bold },
});
