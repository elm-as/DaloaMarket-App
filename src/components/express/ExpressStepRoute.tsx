import React from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import { ArrowUpDown, ChevronDown } from 'lucide-react-native';
import { colors, typography, AppText, AppPressable } from '@daloa/ui';
import { expressStyles, type ExpressStop } from './expressForm.types';

interface StepRouteProps {
  from: ExpressStop;
  to: ExpressStop;
  onFrom: (stop: ExpressStop) => void;
  onTo: (stop: ExpressStop) => void;
  onPick: (target: 'from' | 'to') => void;
  onSwap: () => void;
  fromError?: string;
  toError?: string;
}

/** Le trajet : deux arrêts reliés, chacun avec son quartier et un repère. */
export const ExpressStepRoute: React.FC<StepRouteProps> = ({
  from,
  to,
  onFrom,
  onTo,
  onPick,
  onSwap,
  fromError,
  toError,
}) => {
  const stop = (
    id: 'from' | 'to',
    title: string,
    value: ExpressStop,
    onChange: (s: ExpressStop) => void,
    placeholder: string,
    error?: string
  ) => (
    <View style={styles.stop}>
      <View style={styles.rail}>
        <View style={[styles.mark, id === 'from' ? styles.markFrom : styles.markTo]} />
        {id === 'from' ? <View style={styles.line} /> : null}
      </View>
      <View style={styles.flex}>
        <AppPressable
          onPress={() => onPick(id)}
          style={styles.district}
          accessibilityRole="button"
          accessibilityLabel={`${title} ${value.district || 'choisir le quartier'}`}
        >
          <View style={styles.flex}>
            <AppText variant="caption" color={colors.text.muted} style={styles.small}>{title}</AppText>
            <AppText
              variant="bodyStrong"
              numberOfLines={1}
              color={value.district ? colors.text.DEFAULT : colors.primary[700]}
              style={styles.districtName}
            >
              {value.district || 'Choisir le quartier'}
            </AppText>
          </View>
          <ChevronDown size={20} color={colors.text.subtle} />
        </AppPressable>
        {error ? (
          <AppText variant="caption" color={colors.status.errorDark} style={styles.small}>{error}</AppText>
        ) : null}
        <TextInput
          value={value.landmark}
          onChangeText={(landmark) => onChange({ ...value, landmark })}
          placeholder={placeholder}
          placeholderTextColor={colors.text.subtle}
          accessibilityLabel={`${title} : un repère`}
          maxLength={120}
          style={[expressStyles.input, styles.landmark]}
        />
        {id === 'from' ? (
          <AppPressable onPress={onSwap} style={styles.swap} accessibilityRole="button" accessibilityLabel="Inverser le départ et l’arrivée">
            <ArrowUpDown size={20} color={colors.text.body} />
          </AppPressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <View style={expressStyles.card}>
      {stop('from', 'On récupère le colis à', from, onFrom, 'Repère : face à la pharmacie', fromError)}
      {stop('to', 'On le livre à', to, onTo, 'Repère : portail bleu', toError)}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stop: { flexDirection: 'row', gap: 14 },
  rail: { width: 14, alignItems: 'center', paddingTop: 14 },
  mark: { width: 14, height: 14, borderWidth: 3, backgroundColor: colors.bg.surface },
  markFrom: { borderRadius: 7, borderColor: colors.primary.DEFAULT },
  markTo: { borderRadius: 4, borderColor: colors.text.DEFAULT },
  line: { flex: 1, width: 2, marginTop: 4, marginBottom: -10, backgroundColor: colors.border.DEFAULT },
  district: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  small: { fontSize: 13 },
  districtName: { fontSize: 17, fontFamily: typography.families.bold },
  landmark: { marginTop: 8 },
  swap: {
    alignSelf: 'flex-end',
    width: 44,
    height: 44,
    marginVertical: 8,
    borderRadius: 22,
    backgroundColor: colors.bg.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
