import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Zap } from 'lucide-react-native';
import { BOOST_CREDIT_OPTIONS, PRICING_CONFIG } from '@daloa/config';
import { formatFCFA } from '@daloa/utils';
import { colors, radii, spacing, AppText, AppPressable, BottomSheet, Button } from '@daloa/ui';

/**
 * Boost d'une annonce payé en crédits (RPC `buy_boost_with_credits`), comme sur
 * le web. L'app n'offrait jusqu'ici aucun boost : l'écran « Packs » affichait
 * un « Boost 500 F » factice, sans paiement ni effet.
 */

type BoostDays = (typeof BOOST_CREDIT_OPTIONS)[number]['days'];

interface BoostSheetProps {
  visible: boolean;
  listingTitle?: string;
  /** Solde de crédits du vendeur, `null` tant qu'il n'est pas chargé. */
  credits: number | null;
  isLoading?: boolean;
  onCancel: () => void;
  onConfirm: (days: BoostDays) => void;
  onBuyCredits: () => void;
}

export const BoostSheet: React.FC<BoostSheetProps> = ({
  visible,
  listingTitle,
  credits,
  isLoading = false,
  onCancel,
  onConfirm,
  onBuyCredits,
}) => {
  const [selectedDays, setSelectedDays] = React.useState<BoostDays>(7);

  React.useEffect(() => {
    if (visible) setSelectedDays(7);
  }, [visible]);

  const selected = BOOST_CREDIT_OPTIONS.find((o) => o.days === selectedDays)!;
  const balance = credits ?? 0;
  const canAfford = credits !== null && balance >= selected.credits;

  return (
    <BottomSheet
      visible={visible}
      onClose={onCancel}
      title={listingTitle ? `Booster « ${listingTitle.length > 28 ? `${listingTitle.slice(0, 28)}…` : listingTitle} »` : 'Booster une annonce'}
    >
      <AppText variant="body" color={colors.text.body} style={styles.lead}>
        Votre annonce passe en tête des résultats et sur l’accueil des gens de votre quartier.
      </AppText>

      <View style={styles.options}>
        {BOOST_CREDIT_OPTIONS.map((option, i) => {
          const isSelected = option.days === selectedDays;
          // Prix d'un crédit dans le plus petit pack : l'équivalent le plus honnête.
          const p = PRICING_CONFIG.packs[0];
          const approxFcfa = `≈ ${formatFCFA(Math.round((p.price / p.credits) * option.credits))}`;
          return (
            <AppPressable
              key={option.days}
              haptic="selection"
              onPress={() => setSelectedDays(option.days)}
              style={[styles.option, i > 0 && styles.optionDivider, isSelected && styles.optionSelected]}
              accessibilityState={{ selected: isSelected }}
            >
              <View style={[styles.radio, isSelected && styles.radioOn]}>
                {isSelected && <View style={styles.radioDot} />}
              </View>
              <View style={styles.optionText}>
                <AppText variant="bodyStrong">{option.label}</AppText>
                <AppText variant="caption" color={colors.text.muted}>{approxFcfa}</AppText>
              </View>
              <AppText variant="bodyStrong" color={isSelected ? colors.primary[700] : colors.text.DEFAULT} style={styles.tabular}>
                {option.credits} crédit{option.credits > 1 ? 's' : ''}
              </AppText>
            </AppPressable>
          );
        })}
      </View>

      <View style={styles.balanceRow}>
        <Zap size={16} color={canAfford || credits === null ? colors.primary[700] : colors.status.errorDark} />
        <AppText variant="body" color={canAfford || credits === null ? colors.text.body : colors.status.errorDark} style={styles.optionText}>
          {credits === null
            ? 'Chargement de votre solde…'
            : `Vous avez ${balance} crédit${balance > 1 ? 's' : ''}${canAfford ? '' : ', pas assez pour cette durée'}`}
        </AppText>
        <AppPressable onPress={onBuyCredits} style={styles.buyLink} accessibilityLabel="Acheter des crédits">
          <AppText variant="label" color={colors.primary[700]}>Acheter des crédits</AppText>
        </AppPressable>
      </View>

      <Button
        title={`Booster ${selected.label} · ${selected.credits} crédit${selected.credits > 1 ? 's' : ''}`}
        variant="market"
        size="lg"
        disabled={!canAfford}
        loading={isLoading}
        onPress={() => onConfirm(selectedDays)}
        fullWidth
      />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  lead: { marginBottom: spacing[4] },
  options: { borderRadius: 16, borderWidth: 1, borderColor: colors.border.subtle, overflow: 'hidden', backgroundColor: colors.bg.surface },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 60 },
  optionDivider: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  optionSelected: { backgroundColor: colors.primary[50] },
  optionText: { flex: 1, minWidth: 0 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.border.DEFAULT, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.primary.DEFAULT },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary.DEFAULT },
  tabular: { fontVariant: ['tabular-nums'] },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: spacing[4] },
  buyLink: { paddingVertical: 8, paddingLeft: 8 },
});
