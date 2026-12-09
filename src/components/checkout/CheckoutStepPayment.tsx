import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radii, spacing, Button, AppText, useAccent, typography } from '@daloa/ui';
import { PRICING_CONFIG } from '@daloa/config';
import { ArrowLeft, ShieldCheck } from 'lucide-react-native';
import { formatFCFA, Haptics } from '@daloa/utils';
import {
  PaymentMethodSelector,
  PaymentMode,
  MobileMoneyOperator,
} from './PaymentMethodSelector';
import { PromoCodeBox, AppliedMobilePromo } from './PromoCodeBox';

interface CheckoutStepPaymentProps {
  deliveryMode: 'delivery' | 'pickup';
  paymentMode: PaymentMode;
  onPaymentModeChange: (mode: PaymentMode) => void;
  operator: MobileMoneyOperator;
  onOperatorChange: (op: MobileMoneyOperator) => void;
  isCodAllowed: boolean;
  isCodBlocked?: boolean;
  codBlockedNotice?: string;
  onlineDisabled?: boolean;
  onlineNotice?: string;
  quantity: number;
  activePrice: number;
  deliveryFee: number;
  buyerServiceFee: number;
  appliedPromo?: AppliedMobilePromo | null;
  onApplyPromo?: (promo: AppliedMobilePromo | null) => void;
  promoDiscount?: number;
  groupedDeliveryDiscount?: number;
  totalAmount: number;
  distanceKm: number;
  isSubmitting: boolean;
  priceStatus?: 'loading' | 'error' | 'ready';
  onRetryPrice?: () => void;
  onBack: () => void;
  /** Le récapitulatif a déjà son lien « Modifier » : pas de second bouton retour. */
  hideBack?: boolean;
  onSubmit: () => void;
}

export function CheckoutStepPayment({
  deliveryMode,
  paymentMode,
  onPaymentModeChange,
  operator,
  onOperatorChange,
  isCodAllowed,
  isCodBlocked,
  codBlockedNotice,
  onlineDisabled = false,
  onlineNotice,
  quantity,
  activePrice,
  deliveryFee,
  buyerServiceFee,
  appliedPromo = null,
  onApplyPromo,
  promoDiscount = 0,
  groupedDeliveryDiscount = 0,
  totalAmount,
  distanceKm,
  isSubmitting,
  priceStatus = 'ready',
  onRetryPrice,
  onBack,
  hideBack = false,
  onSubmit,
}: CheckoutStepPaymentProps) {
  const accent = useAccent();

  const actionLabel =
    paymentMode === 'cod'
      ? `Confirmer la commande (${formatFCFA(totalAmount)})`
      : paymentMode === 'cash_at_shop'
      ? `Valider le retrait (${formatFCFA(totalAmount)})`
      : onlineDisabled
      ? 'Paiement en ligne temporairement indisponible'
      : `Payer avec ${operator.toUpperCase()} · ${formatFCFA(totalAmount)}`;

  const estimatedOnlineFee = Math.round(activePrice * quantity * PRICING_CONFIG.marketplace.buyerServiceFeeRate);
  const isCashPayment = paymentMode === 'cod' || paymentMode === 'cash_at_shop' || deliveryMode === 'pickup';

  return (
    <View style={styles.container}>
      {/* 1. Sélecteur de méthode de règlement */}
      <PaymentMethodSelector
        deliveryMode={deliveryMode}
        paymentMode={paymentMode}
        onPaymentModeChange={onPaymentModeChange}
        operator={operator}
        onOperatorChange={onOperatorChange}
        estimatedOnlineFee={estimatedOnlineFee}
        isCodAllowed={isCodAllowed}
        isCodBlocked={isCodBlocked}
        codBlockedNotice={codBlockedNotice}
        onlineDisabled={onlineDisabled}
        onlineNotice={onlineNotice}
      />

      {/* 2. Zone de saisie de Code Promo (V2) */}
      {onApplyPromo ? (
        <PromoCodeBox
          orderSubtotal={activePrice * quantity}
          paymentMode={paymentMode}
          appliedPromo={appliedPromo}
          onApplyPromo={onApplyPromo}
        />
      ) : null}

      {/* 3. Récapitulatif transparent de la commande */}
      <View style={styles.breakdownCard}>
        <AppText variant="bodyStrong" style={styles.breakdownTitle}>
          Récapitulatif de la commande
        </AppText>

        <View style={styles.breakRow}>
          <AppText variant="caption" color={colors.text.muted} style={styles.breakLabel}>
            Article ({quantity}x)
          </AppText>
          <AppText variant="body" style={[styles.boldNum, styles.breakAmount]} numberOfLines={1}>
            {formatFCFA(activePrice * quantity)}
          </AppText>
        </View>

        <View style={styles.breakRow}>
          <AppText variant="caption" color={colors.text.muted} style={styles.breakLabel}>
            {deliveryMode === 'pickup'
              ? 'Retrait en boutique'
              : `Livraison DaloaDelivery (${distanceKm.toFixed(1)} km)`}
          </AppText>
          <AppText
            variant="body"
            color={deliveryMode === 'pickup' ? colors.status.successDark : colors.text.DEFAULT}
            style={[styles.boldNum, styles.breakAmount]}
            numberOfLines={1}
          >
            {deliveryMode === 'pickup' ? '0 FCFA' : formatFCFA(deliveryFee)}
          </AppText>
        </View>

        {deliveryMode !== 'pickup' && (
          <View style={styles.breakRow}>
            <AppText variant="caption" color={colors.text.muted} style={styles.breakLabel}>
              Frais paiement en ligne ({Math.round(PRICING_CONFIG.marketplace.buyerServiceFeeRate * 100)} %)
            </AppText>
            <AppText
              variant="body"
              color={isCashPayment ? colors.status.successDark : colors.text.DEFAULT}
              style={[styles.boldNum, styles.breakAmount]}
              numberOfLines={1}
            >
              {isCashPayment ? '0 FCFA' : formatFCFA(buyerServiceFee)}
            </AppText>
          </View>
        )}

        {promoDiscount > 0 && appliedPromo && (
          <View style={styles.breakRow}>
            <AppText variant="caption" color={colors.status.successDark} style={styles.breakLabel}>
              Code promo ({appliedPromo.code})
            </AppText>
            <AppText
              variant="body"
              color={colors.status.successDark}
              style={[styles.boldNum, styles.breakAmount]}
              numberOfLines={1}
            >
              -{formatFCFA(promoDiscount)}
            </AppText>
          </View>
        )}

        {groupedDeliveryDiscount > 0 && (
          <View style={styles.breakRow}>
            <AppText variant="caption" color={colors.status.successDark} style={styles.breakLabel}>
              Économie livraison groupée
            </AppText>
            <AppText
              variant="body"
              color={colors.status.successDark}
              style={[styles.boldNum, styles.breakAmount]}
              numberOfLines={1}
            >
              -{formatFCFA(groupedDeliveryDiscount)}
            </AppText>
          </View>
        )}

        <View style={styles.divider} />

        <View style={styles.totalRow}>
          <View style={styles.totalLabel}>
            <AppText variant="bodyStrong">Total net à régler</AppText>
            <AppText variant="caption" color={colors.text.muted}>
              {paymentMode === 'cod'
                ? 'Règlement au livreur'
                : paymentMode === 'cash_at_shop'
                ? 'Règlement en boutique'
                : 'Paiement sécurisé en ligne (Mobile Money)'}
            </AppText>
          </View>
          <AppText variant="h2" color={accent[600]} style={styles.totalAmountText} numberOfLines={1}>
            {formatFCFA(totalAmount)}
          </AppText>
        </View>
      </View>

      {/* Garantie double OTP */}
      <View style={styles.otpNoticeBox}>
        <ShieldCheck size={16} color={accent[700]} />
        <AppText variant="caption" color={colors.text.body} style={styles.flex1} numberOfLines={2}>
          <AppText variant="caption" style={styles.boldNum}>Code OTP : </AppText>
          Transmettez votre code au livreur seulement après avoir inspecté l'article.
        </AppText>
      </View>

      {/* Boutons d'action pleine largeur */}
      <View style={styles.navRow}>
        <Button
          title={
            isSubmitting
              ? 'Traitement en cours...'
              : priceStatus === 'loading'
              ? 'Calcul du prix…'
              : priceStatus === 'error'
              ? 'Recalculer le prix'
              : actionLabel
          }
          variant="primary"
          size="lg"
          onPress={() => {
            Haptics.selection();
            if (priceStatus === 'error') onRetryPrice?.();
            else onSubmit();
          }}
          disabled={isSubmitting || priceStatus === 'loading' || (paymentMode === 'online' && onlineDisabled)}
          fullWidth
        />
        {!hideBack && <Button
          title="Modifier l'adresse ou la livraison"
          variant="outline"
          size="md"
          leftIcon={<ArrowLeft size={16} color={colors.text.body} />}
          onPress={() => {
            Haptics.lightImpact();
            onBack();
          }}
          disabled={isSubmitting}
          fullWidth
          style={styles.backBtn}
        />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing[3] },
  breakdownCard: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    padding: spacing[4],
    gap: spacing[2],
  },
  breakdownTitle: { marginBottom: 4 },
  breakRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing[2] },
  breakLabel: { flex: 1, minWidth: 0 },
  breakAmount: { flexShrink: 0 },
  divider: { height: 1, backgroundColor: colors.border.subtle, marginVertical: spacing[1] },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing[1], gap: spacing[3] },
  totalLabel: { flex: 1, minWidth: 0 },
  boldNum: { fontVariant: ['tabular-nums'], fontFamily: typography.families.bold },
  totalAmountText: { flexShrink: 0, fontVariant: ['tabular-nums'], fontFamily: typography.families.extrabold },
  otpNoticeBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg.surface, borderRadius: radii.lg, padding: spacing[3], gap: spacing[2], borderWidth: 1, borderColor: colors.border.subtle },
  flex1: { flex: 1 },
  navRow: { gap: spacing[2], marginTop: spacing[2] },
  backBtn: { marginTop: 2 },
});
