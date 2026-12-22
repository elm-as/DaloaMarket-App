import { StyleSheet } from 'react-native';
import { FileText, Package, Utensils, KeyRound } from 'lucide-react-native';
import { colors, spacing, typography } from '@daloa/ui';

export const PACKAGE_TYPES = [
  { id: 'parcel', label: 'Colis', icon: Package },
  { id: 'envelope', label: 'Papiers', icon: FileText },
  { id: 'food', label: 'Repas', icon: Utensils },
  { id: 'keys_urgent', label: 'Clés', icon: KeyRound },
] as const;

export type ExpressPayer = 'sender' | 'recipient';

export interface ExpressStop {
  district: string;
  landmark: string;
}

/** Numéro ivoirien à 10 chiffres, avec ou sans +225. Renvoie null si le numéro n'est pas valable. */
export function cleanIvorianPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 15 && digits.startsWith('00225')) digits = digits.slice(5);
  if (digits.length === 13 && digits.startsWith('225')) digits = digits.slice(3);
  return /^(0[157]|2[157])\d{8}$/.test(digits) ? digits : null;
}

export const expressStyles = StyleSheet.create({
  card: { backgroundColor: colors.bg.surface, borderRadius: 16, padding: spacing[4] },
  cardTitle: { fontSize: 17, fontFamily: typography.families.bold },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.bg.surface,
    color: colors.text.DEFAULT,
    fontFamily: typography.families.normal,
    fontSize: 16,
  },
  inputError: { borderColor: colors.status.error },
  optionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  separator: { borderTopWidth: 1, borderTopColor: colors.bg.subtle },
});
