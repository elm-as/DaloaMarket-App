import React from 'react';
import { View, StyleSheet, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { colors, spacing, typography, AppText, Button, WhatsAppIcon } from '@daloa/ui';
import { formatFCFA } from '@daloa/utils';
import { expressDeliveryService } from '@daloa/api';
import { expressStyles, type ExpressPayer } from './expressForm.types';

export interface ExpressSuccessViewProps {
  orderId: string;
  deliveryFee: number;
  pickupOtp: string;
  deliveryOtp: string;
  recipientName: string;
  recipientPhone: string;
  senderName: string;
  pickupDistrict: string;
  dropoffDistrict: string;
  payerRole: ExpressPayer;
}

/** Après la demande : votre code, puis le code à envoyer à la personne qui reçoit. */
export const ExpressSuccessView: React.FC<ExpressSuccessViewProps> = ({
  orderId,
  deliveryFee,
  pickupOtp,
  deliveryOtp,
  recipientName,
  recipientPhone,
  senderName,
  pickupDistrict,
  dropoffDistrict,
  payerRole,
}) => {
  const router = useRouter();
  const price = formatFCFA(deliveryFee);

  const share = () => {
    const url = expressDeliveryService.generateRecipientWhatsAppUrl({
      recipientPhone,
      recipientName,
      deliveryOtp,
      orderId,
      senderName,
      payerRole,
      priceLabel: price,
    });
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <CheckCircle2 size={28} color={colors.status.successDark} />
        <View style={styles.flex}>
          <AppText variant="h2" style={styles.title}>Demande envoyée aux livreurs</AppText>
          <AppText variant="body" color={colors.text.muted}>De {pickupDistrict} à {dropoffDistrict}</AppText>
          <AppText variant="body" color={colors.text.muted}>
            {payerRole === 'sender'
              ? `Préparez ${price} en espèces pour le départ.`
              : `${price} à payer en espèces à l’arrivée.`}
          </AppText>
        </View>
      </View>

      <View style={expressStyles.card}>
        <AppText variant="bodyStrong" style={expressStyles.cardTitle}>1. Votre code</AppText>
        <AppText variant="display" style={styles.code}>{pickupOtp}</AppText>
        <AppText variant="body" color={colors.text.muted}>Donnez-le au livreur quand il prend le colis.</AppText>
      </View>

      <View style={expressStyles.card}>
        <AppText variant="bodyStrong" style={expressStyles.cardTitle}>
          2. Le code de {recipientName || 'la personne qui reçoit'}
        </AppText>
        <AppText variant="display" style={styles.code}>{deliveryOtp}</AppText>
        <AppText variant="body" color={colors.text.muted}>
          Sans ce code, le livreur ne peut pas terminer la livraison.
        </AppText>
        <Button
          variant="whatsapp"
          size="lg"
          title="Lui envoyer le code"
          onPress={share}
          leftIcon={<WhatsAppIcon size={20} color={colors.text.inverse} />}
          style={styles.share}
          fullWidth
        />
      </View>

      <Button variant="outline" size="lg" title="Suivre le colis" onPress={() => router.replace(`/order/${orderId}` as any)} fullWidth />
      <Button variant="ghost" size="md" title="Retour à l’accueil" onPress={() => router.replace('/(tabs)' as any)} fullWidth />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: spacing[4], gap: spacing[3] },
  head: { flexDirection: 'row', gap: 12, paddingBottom: 8 },
  flex: { flex: 1 },
  title: { fontSize: 22, lineHeight: 28 },
  code: { fontSize: 34, lineHeight: 44, letterSpacing: 6, marginTop: 6, fontFamily: typography.families.extrabold, fontVariant: ['tabular-nums'] },
  share: { marginTop: 14, backgroundColor: '#128C4B' },
});
