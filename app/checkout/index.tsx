import React, { useEffect, useRef } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  colors,
  radii,
  spacing,
  AppText,
  AppPressable,
  useAccent,
  KeyboardScreen,
  GroupedDeliveryBanner,
  typography,
} from '@daloa/ui';
import { ArrowLeft, Gift, MapPin, Store } from 'lucide-react-native';
import { formatFCFA } from '@daloa/utils';
import { useListingDetail, useSystemSettings } from '@daloa/api';
import { usePhase } from '../../src/context/PhaseContext';
import { useAuth } from '../../src/context/AuthContext';
import { useCart } from '../../src/context/CartContext';
import { DistrictPickerSheet } from '../../src/components/settings/DistrictPickerSheet';
import { AuthGuardView } from '../../src/components/common/AuthGuardView';
import { CheckoutStepLocation } from '../../src/components/checkout/CheckoutStepLocation';
import { CheckoutStepPayment } from '../../src/components/checkout/CheckoutStepPayment';
import { GiftRecipientCard } from '../../src/components/checkout/GiftRecipientCard';
import { formatCiPhone } from '../../src/lib/gifts';
import { useCheckoutState } from '../../src/components/checkout/useCheckoutState';

import { useScreenTop } from '../../src/hooks/useScreenTop';
const FALLBACK_PHOTO =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80';

export default function CheckoutScreen() {
  const scrollRef = useRef<ScrollView>(null);
  const router = useRouter();
  const accent = useAccent();
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const { listingId, variantId, qty, quantity: qtyParam, cart, cadeau } = useLocalSearchParams<{
    listingId?: string;
    variantId?: string;
    qty?: string;
    quantity?: string;
    cart?: string;
    cadeau?: string;
  }>();
  const quantity = Math.max(1, parseInt(qty || qtyParam || '1', 10));
  const isCartMode = cart === '1' || cart === 'true';

  const { user, profile, isAuthenticated } = useAuth();
  const { items: cartItems, clearCart } = useCart();
  const { data: listing, isLoading } = useListingDetail(isCartMode ? undefined : listingId);
  const { data: settings } = useSystemSettings();
  const phase = usePhase();

  const state = useCheckoutState({
    user,
    profile,
    isAuthenticated,
    listingId,
    variantId,
    quantity,
    isCartMode,
    cartItems,
    clearCart,
    listing,
    settings,
    phase,
    // « Offrir » : un seul article physique, livré à quelqu'un d'autre.
    isGift: cadeau === '1' && !isCartMode && listing?.category !== 'digital',
  });
  const isGift = state.isGift;

  // Vrai dès que le récapitulatif a été affiché : « Retour » depuis l'adresse y ramène.
  const sawRecapRef = useRef(false);
  useEffect(() => {
    if (state.step === 3) sawRecapRef.current = true;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [state.step]);
  const leaveAddress = () => (sawRecapRef.current ? state.handleStep2Next() : router.back());

  if (!isAuthenticated || !user) {
    return (
      <AuthGuardView
        title="Connexion requise pour commander"
        description="Connectez-vous à votre compte DaloaMarket pour finaliser votre commande et sécuriser votre achat."
        fallbackRoute="/(tabs)/cart"
      />
    );
  }

  if (!isCartMode && (isLoading || !listing)) {
    return (
      <View style={styles.loadingBox}>
        <ActivityIndicator size="large" color={accent.DEFAULT} />
        <AppText variant="body" color={colors.text.muted}>
          Chargement de la commande...
        </AppText>
      </View>
    );
  }

  if (!isCartMode && (listing?.variants?.length ?? 0) > 0 && !state.variant) {
    return (
      <View style={styles.loadingBox}>
        <AppText variant="bodyStrong" color={colors.text.body} center>
          Choisissez d’abord une option
        </AppText>
        <AppText variant="caption" color={colors.text.muted} center>
          Cet article propose plusieurs tailles, pointures ou couleurs.
        </AppText>
        <AppPressable
          onPress={() => router.replace(`/listing/${listing!.id}` as any)}
          style={{
            marginTop: spacing[3],
            paddingHorizontal: spacing[4],
            paddingVertical: spacing[3],
            borderRadius: radii.xl,
            backgroundColor: accent.DEFAULT,
          }}
        >
          <AppText variant="label" color={colors.text.inverse}>
            Choisir une option
          </AppText>
        </AppPressable>
      </View>
    );
  }

  const giftBlocked = !isGift
    ? null
    : state.onlineDisabled
      ? 'Le paiement Mobile Money est suspendu pour le moment. Un cadeau se paie toujours en ligne : réessayez un peu plus tard.'
      : (listing as any)?.accepts_delivery === false
        ? 'Cette boutique ne livre pas à domicile. Vous ne pouvez pas faire livrer ce cadeau.'
        : null;
  if (giftBlocked) {
    return (
      <View style={[styles.loadingBox, { paddingHorizontal: spacing[6] }]}>
        <AppText variant="bodyStrong" color={colors.text.body} center>
          Impossible d’offrir pour l’instant
        </AppText>
        <AppText variant="caption" color={colors.text.muted} center>
          {giftBlocked}
        </AppText>
        <AppPressable
          onPress={() => router.back()}
          style={{ marginTop: spacing[3], paddingHorizontal: spacing[4], paddingVertical: spacing[3], borderRadius: radii.xl, backgroundColor: accent.DEFAULT }}
        >
          <AppText variant="label" color={colors.text.inverse}>
            Retour à l’article
          </AppText>
        </AppPressable>
      </View>
    );
  }

  if (isCartMode && cartItems.length === 0) {
    return (
      <View style={styles.loadingBox}>
        <AppText variant="body" color={colors.text.muted}>
          Votre panier est vide.
        </AppText>
      </View>
    );
  }

  const photoUrl = isCartMode
    ? cartItems[0]?.listing?.photos?.[0] || FALLBACK_PHOTO
    : listing?.photos?.[0] || FALLBACK_PHOTO;

  const setMode = (m: 'delivery' | 'pickup') => {
    state.setDeliveryMode(m);
    if (m === 'pickup' && state.paymentMode === 'cod') state.setPaymentMode('cash_at_shop');
    else if (m === 'delivery' && state.paymentMode === 'cash_at_shop') state.setPaymentMode('online');
  };
  const shopName = isCartMode
    ? state.cartSellerCount > 1
      ? `${state.cartSellerCount} boutiques`
      : cartItems[0]?.listing?.seller?.shop_name || cartItems[0]?.listing?.seller?.full_name || 'la boutique'
    : listing?.seller?.shop_name || listing?.seller?.full_name || 'la boutique';
  const itemTitle = isCartMode
    ? `${cartItems.length} article${cartItems.length > 1 ? 's' : ''} · ${shopName}`
    : `${listing!.title}${quantity > 1 ? ` × ${quantity}` : ''}`;
  const itemsTotal = isCartMode ? state.cartProductTotal : state.activePrice * quantity;
  const showModeSwitch = !state.isDigital && state.isPickupAllowed && !isGift;

  const modeSwitch = showModeSwitch ? (
    <View style={styles.segment}>
      {(['delivery', 'pickup'] as const).map((m) => {
        const active = state.deliveryMode === m;
        return (
          <AppPressable
            key={m}
            haptic="selection"
            onPress={() => setMode(m)}
            style={[styles.segBtn, active && styles.segBtnActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <AppText variant="body" style={active ? styles.bold : undefined} color={active ? colors.text.DEFAULT : colors.text.body}>
              {m === 'delivery' ? 'Livraison' : 'Retrait · gratuit'}
            </AppText>
          </AppPressable>
        );
      })}
    </View>
  ) : null;

  return (
    <KeyboardScreen>
      <View style={[styles.container, { paddingTop: screenTop }]}>
        <View style={styles.header}>
          <AppPressable
            onPress={() => (state.step === 2 ? leaveAddress() : router.back())}
            style={styles.backBtn}
            accessibilityLabel="Retour"
          >
            <ArrowLeft size={20} color={colors.text.DEFAULT} />
          </AppPressable>
          <AppText variant="h2" style={styles.title}>
            {isGift ? 'Offrir' : state.step === 2 ? (state.deliveryMode === 'pickup' ? 'Votre contact' : 'Adresse de livraison') : 'Commander'}
          </AppText>
        </View>

        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {state.errorMsg && (
            <View style={styles.errorBanner}>
              <AppText variant="caption" color={colors.status.errorDark} center>
                {state.errorMsg}
              </AppText>
            </View>
          )}

          {modeSwitch}

          {isGift && (
            <View style={styles.giftNote}>
              <Gift size={20} color={colors.primary[700]} />
              <AppText variant="body" style={styles.flex}>
                Vous payez maintenant. Le livreur remet le cadeau à la personne, sans parler du prix.
              </AppText>
            </View>
          )}

          {state.step === 3 && (
            <>
              <View style={styles.card}>
                {state.deliveryMode === 'pickup' ? (
                  <Store size={20} color={colors.primary[700]} />
                ) : (
                  <MapPin size={20} color={colors.primary[700]} />
                )}
                <View style={styles.flex}>
                  <AppText variant="caption" color={colors.text.muted}>
                    {isGift
                      ? `Cadeau pour ${state.giftRecipient.recipient_name.trim()}`
                      : state.isDigital ? 'Envoi numérique' : state.deliveryMode === 'pickup' ? 'Retrait chez' : 'Livrer à'}
                  </AppText>
                  <AppText variant="bodyStrong" numberOfLines={2}>
                    {state.isDigital
                      ? 'Le vendeur vous envoie le fichier en privé'
                      : state.deliveryMode === 'pickup'
                      ? shopName
                      : `${state.deliveryDistrict}${state.deliveryAddress ? `, ${state.deliveryAddress}` : ''}`}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    {isGift ? formatCiPhone(state.giftRecipient.recipient_phone) : state.buyerPhone}
                  </AppText>
                </View>
                <AppPressable onPress={() => state.setStep(2)} style={styles.editBtn} accessibilityLabel="Modifier l'adresse ou le téléphone">
                  <AppText variant="label" color={colors.primary[700]}>Modifier</AppText>
                </AppPressable>
              </View>

              <View style={styles.card}>
                <Image source={{ uri: photoUrl }} style={styles.thumb} contentFit="cover" />
                <View style={styles.flex}>
                  <AppText variant="body" numberOfLines={1}>{itemTitle}</AppText>
                  {!isCartMode && state.variant?.label ? (
                    <AppText variant="caption" color={colors.text.muted}>{state.variant.label}</AppText>
                  ) : null}
                </View>
                <AppText variant="bodyStrong" style={styles.tnum}>{formatFCFA(itemsTotal)}</AppText>
              </View>
            </>
          )}

          {state.step === 2 && isGift && (
            <GiftRecipientCard value={state.giftRecipient} onChange={state.setGiftRecipient} error={state.giftError} />
          )}

          {state.step === 2 && (
            <CheckoutStepLocation
              hidePhone={isGift}
              deliveryMode={state.deliveryMode}
              deliveryDistrict={state.deliveryDistrict}
              onOpenDistrictPicker={() => state.setIsDistrictPickerOpen(true)}
              deliveryCoords={state.deliveryCoords}
              onDeliveryCoordsChange={state.setDeliveryCoords}
              sellerCoords={state.pricing.sellerCoords}
              deliveryAddress={state.deliveryAddress}
              onDeliveryAddressChange={state.setDeliveryAddress}
              buyerPhone={state.buyerPhone}
              onBuyerPhoneChange={state.setBuyerPhone}
              shopName={listing ? listing.seller?.shop_name || listing.seller?.full_name : undefined}
              sellerDistrict={listing?.seller?.district || listing?.district}
              onLocateGps={() => state.handleRequestGps(false)}
              isLocatingGps={state.isLocatingGps}
              onBack={leaveAddress}
              isDigital={state.isDigital}
              onNext={state.handleStep2Next}
            />
          )}

          {state.step === 3 && (
            <>
              {isCartMode && state.cartSellerCount > 1 && state.deliveryMode === 'delivery' && (
                <GroupedDeliveryBanner sellerCount={state.cartSellerCount} savings={state.pricing.groupedSavings} />
              )}
              <CheckoutStepPayment
                deliveryMode={state.deliveryMode}
                paymentMode={state.paymentMode}
                onPaymentModeChange={state.setPaymentMode}
                operator={state.operator}
                onOperatorChange={state.setOperator}
                isCodAllowed={isGift ? false : state.isCodAllowed}
                isCodBlocked={isGift ? false : state.isBuyerCodBlocked}
                codBlockedNotice="En pause sur votre compte. Payez par Mobile Money, ou touchez pour savoir pourquoi."
                onlineDisabled={state.onlineDisabled}
                onlineNotice={state.paymentConfig?.notice}
                quantity={isCartMode ? 1 : quantity}
                activePrice={isCartMode ? state.cartProductTotal : state.activePrice}
                appliedPromo={state.appliedPromo}
                onApplyPromo={state.setAppliedPromo}
                promoDiscount={state.pricing.daloaCashDiscount}
                groupedDeliveryDiscount={state.pricing.groupedSavings}
                deliveryFee={state.pricing.currentDeliveryFee}
                buyerServiceFee={state.pricing.currentBuyerServiceFee}
                totalAmount={state.pricing.effectiveTotalAmount}
                distanceKm={state.pricing.serverQuote ? state.pricing.serverQuote.distanceKm : state.pricing.distanceKm}
                isSubmitting={state.isSubmitting}
                priceStatus={state.pricing.priceStatus}
                onRetryPrice={() => {
                  state.setErrorMsg(null);
                  state.pricing.refetchQuote();
                }}
                onBack={() => state.setStep(2)}
                hideBack
                onSubmit={state.submitOrder}
              />
            </>
          )}

          <View style={{ height: insets.bottom + spacing[6] }} />
        </ScrollView>

        <DistrictPickerSheet
          visible={state.isDistrictPickerOpen}
          onClose={() => state.setIsDistrictPickerOpen(false)}
          selectedDistrict={state.deliveryDistrict}
          onSelectDistrict={state.handleSelectDistrict}
        />
      </View>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing[4], paddingBottom: spacing[3] },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontFamily: typography.families.extrabold },
  scrollContent: { paddingHorizontal: spacing[4], gap: spacing[3], maxWidth: 720, width: '100%', alignSelf: 'center' },
  segment: { flexDirection: 'row', gap: 6, padding: 4, borderRadius: 14, backgroundColor: colors.border.DEFAULT },
  segBtn: { flex: 1, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segBtnActive: { backgroundColor: colors.bg.surface },
  bold: { fontFamily: typography.families.bold },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: colors.bg.surface, borderRadius: 18, padding: 14 },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  editBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  thumb: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.bg.subtle },
  tnum: { fontVariant: ['tabular-nums'] },
  giftNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    borderRadius: 18,
    padding: 14,
  },
  errorBanner: {
    backgroundColor: colors.status.errorLight,
    padding: spacing[3],
    borderRadius: radii.lg,
  },
});
