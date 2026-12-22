import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radii, spacing, typography, AppText } from '@daloa/ui';
import { formatFCFA } from '@daloa/utils';
import { PRICING_CONFIG } from '@daloa/config';
import { PackageCheck, ShieldCheck, Truck } from 'lucide-react-native';

interface ListingPsychologicalSignalsProps {
  listingId: string;
  stock: number;
  currentPrice: number;
  originalPrice?: number | null;
  buyerDistrict?: string | null;
  estimatedDeliveryFee?: number | null;
}

/**
 * Indicateurs factuels de stock et garanties transactionnelles
 * sur la fiche produit mobile.
 */
export const ListingPsychologicalSignals: React.FC<ListingPsychologicalSignalsProps> = ({
  stock,
  currentPrice,
  originalPrice,
  buyerDistrict,
  estimatedDeliveryFee,
}) => {
  const effectiveStock = Math.max(0, stock);
  const isLowStock = effectiveStock > 0 && effectiveStock <= 3;
  const savingsAmount =
    originalPrice != null && originalPrice > currentPrice
      ? originalPrice - currentPrice
      : 0;

  return (
    <View style={styles.container}>
      {(isLowStock || savingsAmount > 0) && (
        <View style={styles.badgesWrap}>
          {isLowStock && (
            <View style={[styles.chip, styles.chipAmber]}>
              <AppText variant="caption" color={colors.status.warningDark} style={styles.chipText}>
                Plus que {effectiveStock} en stock
              </AppText>
            </View>
          )}
          {savingsAmount > 0 && (
            <View style={[styles.chip, styles.chipGreen]}>
              <AppText variant="caption" color={colors.status.successDark} style={styles.chipText}>
                {formatFCFA(savingsAmount)} de moins
              </AppText>
            </View>
          )}
        </View>
      )}

      {/* Maquette Produit : trois réponses aux questions qu'on se pose avant d'acheter */}
      <View style={styles.box}>
        <Line icon={<Truck size={18} color={colors.primary[700]} />}>
          <AppText variant="body" style={styles.lineStrong}>Livré à {buyerDistrict || 'Daloa'}</AppText>
          <AppText variant="body" color={colors.text.body}>
            {estimatedDeliveryFee != null
              ? ` · environ ${formatFCFA(estimatedDeliveryFee)}`
              : ` · dès ${formatFCFA(PRICING_CONFIG.delivery.baseFee)}`}
          </AppText>
        </Line>
        <Line icon={<ShieldCheck size={18} color={colors.status.successDark} />}>
          <AppText variant="body" color={colors.text.body}>
            Mobile Money : argent gardé jusqu’à la livraison. Ou espèces au livreur.
          </AppText>
        </Line>
        <Line icon={<PackageCheck size={18} color={colors.secondary.DEFAULT} />}>
          <AppText variant="body" color={colors.text.body}>Vérifiez le colis avant de donner le code</AppText>
        </Line>
      </View>
    </View>
  );
};

function Line({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={styles.line}>
      {icon}
      <AppText variant="body" style={styles.lineText}>{children}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: spacing[3], gap: spacing[2] },
  badgesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.md, borderWidth: 1 },
  chipAmber: { backgroundColor: colors.status.warningLight, borderColor: colors.status.warningBorder },
  chipGreen: { backgroundColor: colors.status.successLight, borderColor: colors.status.successBorder },
  chipText: { fontFamily: typography.families.semibold },
  box: { gap: 10, padding: 14, borderRadius: 16, backgroundColor: colors.bg.DEFAULT },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lineText: { flex: 1, fontSize: 14 },
  lineStrong: { fontSize: 14, fontFamily: typography.families.bold },
});
