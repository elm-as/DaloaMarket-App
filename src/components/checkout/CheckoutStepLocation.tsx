import React from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { colors, radii, spacing, Input, Button, AppText, AppPressable, useAccent, typography } from '@daloa/ui';
import { MapPin, ChevronDown, Store, ArrowLeft, ArrowRight, Phone, CheckCircle2, AlertTriangle, Navigation, FileText } from 'lucide-react-native';
import { DeliveryLocationMap } from './DeliveryLocationMap';
import { Haptics } from '@daloa/utils';

interface CheckoutStepLocationProps {
  deliveryMode: 'delivery' | 'pickup';
  deliveryDistrict: string;
  onOpenDistrictPicker: () => void;
  deliveryCoords: { latitude: number; longitude: number } | null;
  onDeliveryCoordsChange: (coords: { latitude: number; longitude: number }) => void;
  sellerCoords?: { latitude: number; longitude: number } | null;
  deliveryAddress: string;
  onDeliveryAddressChange: (text: string) => void;
  buyerPhone: string;
  /** Cadeau : le numéro à appeler est celui du destinataire, saisi plus haut. */
  hidePhone?: boolean;
  onBuyerPhoneChange: (phone: string) => void;
  shopName?: string | null;
  sellerDistrict?: string | null;
  onLocateGps?: () => void;
  isLocatingGps?: boolean;
  onBack: () => void;
  onNext: () => void;
  isDigital?: boolean;
}

export function CheckoutStepLocation({
  deliveryMode,
  deliveryDistrict,
  onOpenDistrictPicker,
  deliveryCoords,
  onDeliveryCoordsChange,
  sellerCoords,
  deliveryAddress,
  onDeliveryAddressChange,
  buyerPhone,
  hidePhone,
  onBuyerPhoneChange,
  shopName,
  sellerDistrict,
  onLocateGps,
  isLocatingGps,
  onBack,
  onNext,
  isDigital = false,
}: CheckoutStepLocationProps) {
  const accent = useAccent();

  return (
    <View style={styles.container}>
      {deliveryMode === 'delivery' ? (
        <>
          {/* Maquette « Adresse de livraison » : la carte d'abord, puis le quartier, le repère et le téléphone. */}
          <View style={styles.mapCard}>
            <DeliveryLocationMap
              latitude={deliveryCoords?.latitude ?? null}
              longitude={deliveryCoords?.longitude ?? null}
              sellerCoords={sellerCoords}
              onChangeLocation={onDeliveryCoordsChange}
            />
            <View style={styles.mapFoot}>
              <AppText variant="caption" color={deliveryCoords ? colors.text.muted : colors.status.errorDark} style={styles.flex1}>
                {deliveryCoords ? 'Déplacez le repère si besoin : le livreur vient à ce point.' : 'Placez le repère sur votre maison, ou utilisez votre position.'}
              </AppText>
              {onLocateGps && (
                <AppPressable
                  haptic="selection"
                  onPress={onLocateGps}
                  disabled={isLocatingGps}
                  style={styles.myPosBtn}
                  accessibilityLabel="Utiliser ma position"
                >
                  {isLocatingGps ? (
                    <ActivityIndicator size="small" color={colors.primary[700]} />
                  ) : (
                    <Navigation size={15} color={colors.primary[700]} />
                  )}
                  <AppText variant="label" color={colors.primary[700]}>Ma position</AppText>
                </AppPressable>
              )}
            </View>
          </View>

          <AppText variant="title" style={styles.question}>Où livrer ?</AppText>
          <AppPressable haptic="selection" onPress={onOpenDistrictPicker} style={styles.districtBtn} accessibilityLabel="Choisir le quartier">
            <MapPin size={18} color={colors.primary[700]} />
            <AppText variant="bodyStrong" style={styles.flex1}>
              {deliveryDistrict || 'Choisir le quartier'}
            </AppText>
            <ChevronDown size={18} color={colors.text.subtle} />
          </AppPressable>

          <Input
            label="Repère pour le livreur"
            placeholder="Ex : portail bleu, après la pharmacie"
            value={deliveryAddress}
            onChangeText={onDeliveryAddressChange}
          />
        </>
      ) : isDigital ? (
        /* Section Envoi numérique en privé */
        <View style={styles.sectionCard}>
          <View style={styles.pickupHeader}>
            <View style={[styles.pickupIconBox, { backgroundColor: '#E0F2FE' }]}>
              <FileText size={22} color="#0284C7" />
            </View>
            <View style={styles.flex1}>
              <AppText variant="bodyStrong">Envoi numérique direct</AppText>
              <AppText variant="caption" color={colors.text.muted}>
                Le vendeur vous transmettra le fichier directement en privé
              </AppText>
            </View>
          </View>

          <View style={styles.pickupDetails}>
            <View style={styles.pickupDetailRow}>
              <CheckCircle2 size={16} color="#0284C7" />
              <AppText variant="caption" color={colors.text.body} style={styles.flex1}>
                Transmission : <AppText variant="caption" style={styles.boldText}>Messagerie DaloaMarket & WhatsApp</AppText>
              </AppText>
            </View>
            <View style={styles.pickupDetailRow}>
              <Store size={16} color={colors.text.muted} />
              <AppText variant="caption" color={colors.text.body} style={styles.flex1}>
                Vendeur : <AppText variant="caption" style={styles.boldText}>{shopName || 'Boutique certifiée Daloa'}</AppText>
              </AppText>
            </View>
          </View>
        </View>
      ) : (
        /* Section Retrait en boutique */
        <View style={styles.sectionCard}>
          <View style={styles.pickupHeader}>
            <View style={[styles.pickupIconBox, { backgroundColor: '#FEF3C7' }]}>
              <Store size={22} color="#B45309" />
            </View>
            <View style={styles.flex1}>
              <AppText variant="bodyStrong">Point de retrait en boutique</AppText>
              <AppText variant="caption" color={colors.text.muted}>
                Votre article sera réservé et préparé chez le commerçant
              </AppText>
            </View>
          </View>

          <View style={styles.pickupDetails}>
            <View style={styles.pickupDetailRow}>
              <Store size={15} color={colors.text.muted} />
              <AppText variant="caption" color={colors.text.body} style={styles.flex1}>
                Commerce : <AppText variant="caption" style={styles.boldText}>{shopName || 'Boutique Daloa'}</AppText>
              </AppText>
            </View>
            <View style={styles.pickupDetailRow}>
              <MapPin size={15} color={colors.text.muted} />
              <AppText variant="caption" color={colors.text.body} style={styles.flex1}>
                Quartier : <AppText variant="caption" style={styles.boldText}>{sellerDistrict || 'Daloa Centre'}</AppText>
              </AppText>
            </View>
          </View>
        </View>
      )}

      {/* Numéro de contact */}
      {!hidePhone && (
      <Input
        label="Téléphone joignable"
        placeholder="Ex : 07 00 00 00 00"
        value={buyerPhone}
        onChangeText={onBuyerPhoneChange}
        keyboardType="phone-pad"
        helperText={deliveryMode === 'delivery' ? 'Le livreur vous appelle à ce numéro.' : 'La boutique vous appelle à ce numéro.'}
      />
      )}

      {/* Boutons de navigation */}
      <View style={styles.navRow}>
        <Button
          title="Retour"
          variant="outline"
          size="lg"
          leftIcon={<ArrowLeft size={16} color={colors.text.body} />}
          onPress={() => {
            Haptics.lightImpact();
            onBack();
          }}
          style={styles.backBtn}
        />
        <Button
          title={deliveryMode === 'delivery' ? 'Utiliser cette adresse' : 'Continuer'}
          variant="market"
          size="lg"
          onPress={() => {
            Haptics.lightImpact();
            onNext();
          }}
          style={styles.nextBtn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapCard: { borderRadius: 18, overflow: 'hidden', backgroundColor: colors.bg.surface, borderWidth: 1, borderColor: colors.border.subtle },
  mapFoot: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  myPosBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.primary[50] },
  question: { fontSize: 20, fontFamily: typography.families.extrabold, marginTop: spacing[1] },
  container: {
    gap: spacing[3],
  },
  sectionCard: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    padding: spacing[3],
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    gap: spacing[2],
  },
  districtBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    borderRadius: radii.lg,
    paddingHorizontal: spacing[3],
    paddingVertical: 10,
    gap: spacing[2],
  },
  pinCircle: {
    width: 28,
    height: 28,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  pickupIconBox: {
    width: 44,
    height: 44,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupDetails: {
    backgroundColor: colors.bg.subtle,
    padding: spacing[3],
    borderRadius: radii.lg,
    gap: 8,
    marginTop: 4,
  },
  pickupDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  boldText: {
    fontFamily: typography.families.bold,
  },
  navRow: {
    flexDirection: 'row',
    gap: spacing[2],
    marginTop: spacing[2],
  },
  backBtn: {
    flex: 1,
  },
  nextBtn: {
    flex: 2,
  },
  flex1: {
    flex: 1,
  },
  gpsStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing[3],
    borderRadius: radii.xl,
    borderWidth: 1.5,
    gap: spacing[3],
  },
  gpsCardSuccess: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  gpsCardAlert: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  gpsIconCircle: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activateGpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radii.lg,
  },
  activateGpsText: {
    fontFamily: typography.families.extrabold,
  },
});
