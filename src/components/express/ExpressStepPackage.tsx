import React from 'react';
import { View, TextInput, StyleSheet, Switch, Platform } from 'react-native';
import { colors, typography, AppText, AppPressable } from '@daloa/ui';
import { PACKAGE_TYPES, expressStyles } from './expressForm.types';

interface StepPackageProps {
  packageType: string;
  onType: (id: string) => void;
  description: string;
  onDescription: (v: string) => void;
  isSealed: boolean;
  onSealed: (v: boolean) => void;
  isFragile: boolean;
  onFragile: (v: boolean) => void;
}

export const ExpressStepPackage: React.FC<StepPackageProps> = ({
  packageType,
  onType,
  description,
  onDescription,
  isSealed,
  onSealed,
  isFragile,
  onFragile,
}) => (
  <View style={expressStyles.card}>
    <AppText variant="bodyStrong" style={expressStyles.cardTitle}>Vous envoyez quoi ?</AppText>
    <View style={styles.types}>
      {PACKAGE_TYPES.map(({ id, label, icon: Icon }) => {
        const selected = packageType === id;
        return (
          <AppPressable
            key={id}
            haptic="selection"
            onPress={() => onType(id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[styles.type, selected && styles.typeOn]}
          >
            <Icon size={22} color={selected ? colors.primary[700] : colors.text.body} />
            <AppText
              variant="caption"
              color={selected ? colors.primary[700] : colors.text.body}
              style={[styles.typeLabel, selected && styles.typeLabelOn]}
            >
              {label}
            </AppText>
          </AppPressable>
        );
      })}
    </View>

    <TextInput
      value={description}
      onChangeText={onDescription}
      placeholder="Précision : sac noir, enveloppe A4"
      placeholderTextColor={colors.text.subtle}
      accessibilityLabel="Précision pour le livreur"
      maxLength={140}
      style={[expressStyles.input, styles.precision]}
    />
    <AppText variant="caption" color={colors.text.muted} style={styles.hint}>N’écrivez ni la marque ni la valeur.</AppText>

    {[
      { label: 'Le colis est bien fermé', value: isSealed, onChange: onSealed },
      { label: 'C’est fragile', value: isFragile, onChange: onFragile },
    ].map((o, i) => (
      <View key={o.label} style={[expressStyles.optionRow, i > 0 && expressStyles.separator]}>
        <AppText variant="body">{o.label}</AppText>
        <Switch
          value={o.value}
          onValueChange={o.onChange}
          accessibilityLabel={o.label}
          trackColor={{ true: colors.primary.DEFAULT, false: colors.border.strong }}
          thumbColor={colors.bg.surface}
          // Dans un navigateur, le rond actif est vert par défaut.
          {...(Platform.OS === 'web' ? ({ activeThumbColor: colors.bg.surface } as object) : null)}
        />
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  types: { flexDirection: 'row', gap: 8, marginTop: 12 },
  type: {
    flex: 1,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    backgroundColor: colors.bg.surface,
  },
  typeOn: { borderColor: colors.primary.DEFAULT, backgroundColor: colors.primary[50] },
  typeLabel: { fontSize: 13, fontFamily: typography.families.medium },
  typeLabelOn: { fontFamily: typography.families.bold },
  precision: { marginTop: 12 },
  hint: { fontSize: 13, marginTop: 6, marginBottom: 4 },
});
