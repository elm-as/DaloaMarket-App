import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, typography, AppText, AppPressable, BottomSheet } from '@daloa/ui';
import { DALOA_DISTRICTS, DALOA_DISTRICT_COORDINATES } from '@daloa/config';

export const EXPRESS_DISTRICTS: string[] = [
  ...new Set<string>([...DALOA_DISTRICTS, ...Object.keys(DALOA_DISTRICT_COORDINATES)]),
].sort((a, b) => a.localeCompare(b, 'fr'));

export interface DistrictPickerModalProps {
  visible: boolean;
  title: string;
  selectedDistrict: string;
  onSelect: (district: string) => void;
  onClose: () => void;
}

/** Choix du quartier : un seul appui choisit et ferme. */
export const DistrictPickerModal: React.FC<DistrictPickerModalProps> = ({
  visible,
  title,
  selectedDistrict,
  onSelect,
  onClose,
}) => (
  <BottomSheet visible={visible} onClose={onClose} title={title}>
    <View style={styles.list}>
      {EXPRESS_DISTRICTS.map((d) => {
        const on = d === selectedDistrict;
        return (
          <AppPressable
            key={d}
            haptic="selection"
            onPress={() => onSelect(d)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <AppText variant="body" color={on ? colors.primary[700] : colors.text.DEFAULT} style={on ? styles.bold : undefined}>
              {d}
            </AppText>
          </AppPressable>
        );
      })}
    </View>
  </BottomSheet>
);

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
  chip: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    backgroundColor: colors.bg.surface,
  },
  chipOn: { borderColor: colors.primary.DEFAULT, backgroundColor: colors.primary[50] },
  bold: { fontFamily: typography.families.bold },
});
