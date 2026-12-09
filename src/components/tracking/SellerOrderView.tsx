import React, { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ArrowLeft, Banknote, Bike, CheckCircle2, PackageCheck, QrCode, ShieldAlert, Store, UserX } from 'lucide-react-native';
import { AppPressable, AppText, Avatar, Button, DeliveryCodeCard, colors, showAlert, spacing, typography } from '@daloa/ui';
import { OTP_LENGTH, formatFCFA, formatOtp, isPickupMode } from '@daloa/utils';
import { useScreenTop } from '../../hooks/useScreenTop';

type Phase = 'confirm' | 'handover' | 'route' | 'pickup' | 'cod';

interface Props {
  order: any;
  driver?: { full_name?: string | null; avatar_url?: string | null } | null;
  pickupOtp?: string | null;
  isSellerActing: boolean;
  enteredPickupOtp: string;
  onPickupOtpChange: (v: string) => void;
  onBack: () => void;
  onConfirmAvailability: () => void;
  onCancelUnavailable: () => void;
  onDispatchCod: () => void;
  onConfirmCodHandover: () => void;
  onCompletePickup: (withOtp: boolean) => void;
  onOpenCodRefusal?: () => void;
  children?: React.ReactNode;
}

function getPhase(order: any): Phase {
  if (isPickupMode(order.delivery_mode)) return 'pickup';
  if (order.payment_method === 'cod') return 'cod';
  const s: string = order.delivery_assignment?.status ?? '';
  if (!order.delivery_assignment?.pickup_confirmed_by_seller && ['pending_seller_confirmation', 'pending', ''].includes(s)) return 'confirm';
  if (['picked_up', 'in_transit'].includes(s)) return 'route';
  return 'handover';
}

/**
 * Commande vue du vendeur (maquettes Nouvelle commande, Remise au livreur,
 * Retrait vendeur) : une seule chose à faire à l'écran, le code en grand,
 * et ce que le vendeur touchera.
 */
export function SellerOrderView(p: Props) {
  const screenTop = useScreenTop();
  const [showQr, setShowQr] = useState(false);
  const o = p.order;
  const phase = getPhase(o);
  const buyerFirst = o.buyer?.full_name?.split(' ')[0] || "L'acheteur";
  const net =
    typeof o.product_amount === 'number'
      ? Math.max(0, o.product_amount - (Number(o.platform_commission) || 0))
      : null;
  const refused = Number(o.buyer?.cod_refused_count) || 0;
  const delivered = Number(o.buyer?.cod_delivered_count) || 0;
  const driverName = p.driver?.full_name?.split(' ')[0];

  const head = {
    confirm: { eyebrow: 'Répondez vite, l’acheteur attend', title: 'Nouvelle commande' },
    handover: driverName
      ? { eyebrow: 'Remettre au livreur', title: `${driverName} vient chercher le colis` }
      : { eyebrow: 'Commande confirmée', title: 'On cherche un livreur' },
    route: { eyebrow: 'Colis remis', title: "En route vers l'acheteur" },
    pickup: { eyebrow: 'Retrait en boutique', title: `${buyerFirst} vient retirer` },
    cod: o.status === 'in_transit'
      ? { eyebrow: 'Paiement à la livraison', title: 'Colis en route' }
      : { eyebrow: 'Paiement à la livraison', title: 'Préparez le colis' },
  }[phase];

  const moneyLine =
    o.payment_method === 'cod'
      ? `L'acheteur paie ${formatFCFA(o.total_amount)} à la livraison`
      : o.payment_method === 'cash_at_shop'
      ? `À encaisser sur place : ${formatFCFA(o.total_amount)}`
      : 'Payé en ligne, argent bloqué jusqu’à la remise';

  const askNoCode = () =>
    showAlert('Remise sans code', "À n'utiliser que si l'acheteur n'a pas son code. La remise sera enregistrée sans vérification.", [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Confirmer la remise', onPress: () => p.onCompletePickup(false) },
    ]);

  return (
    <View style={[styles.container, { paddingTop: screenTop }]}>
      <View style={styles.topBar}>
        <AppPressable onPress={p.onBack} style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.headline}>
          <AppText variant="label" color={colors.primary[700]}>{head.eyebrow}</AppText>
          <AppText variant="h1" style={styles.title}>{head.title}</AppText>
        </View>

        {phase === 'confirm' && (
          <View style={styles.callout}>
            <AppText variant="bodyStrong">Vous avez tout en main ?</AppText>
            <AppText variant="caption" color={colors.text.body}>
              Vérifiez sur l'étagère avant de confirmer. Si vous annulez, l'acheteur est remboursé.
            </AppText>
          </View>
        )}

        {p.children}

        {phase === 'pickup' && (
          <View style={styles.card}>
            <AppText variant="bodyStrong">Tapez le code qu'il vous montre</AppText>
            <TextInput
              style={styles.codeInput}
              keyboardType="number-pad"
              placeholder="6 chiffres"
              placeholderTextColor={colors.text.subtle}
              value={p.enteredPickupOtp}
              onChangeText={(t) => p.onPickupOtpChange(t.replace(/\D/g, '').slice(0, OTP_LENGTH))}
              maxLength={OTP_LENGTH}
              accessibilityLabel="Code de l'acheteur"
            />
            <AppText variant="caption" color={colors.text.muted}>Le code est vérifié par le serveur, 5 essais au plus.</AppText>
          </View>
        )}

        {phase === 'handover' && p.pickupOtp && (
          <View style={styles.card}>
            {driverName && (
              <View style={styles.row}>
                <Avatar uri={p.driver?.avatar_url || undefined} name={p.driver?.full_name || 'Livreur'} size={44} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{driverName} est en chemin</AppText>
                  <AppText variant="caption" color={colors.text.muted}>Il vient chercher le colis à la boutique</AppText>
                </View>
              </View>
            )}
            <AppText variant="body" color={colors.text.body}>Donnez ce code au livreur</AppText>
            <AppText style={styles.bigCode} accessibilityLabel={`Code ${p.pickupOtp.split('').join(' ')}`}>
              {formatOtp(p.pickupOtp)}
            </AppText>
            <AppText variant="caption" color={colors.text.muted}>Il le tape dans son appli, ou scanne le QR code.</AppText>
            <AppPressable onPress={() => setShowQr((v) => !v)} style={styles.ghostBtn} accessibilityLabel="Afficher le QR code">
              <QrCode size={18} color={colors.text.DEFAULT} />
              <AppText variant="label">{showQr ? 'Masquer le QR code' : 'Afficher le QR code'}</AppText>
            </AppPressable>
            {showQr && <DeliveryCodeCard code={p.pickupOtp} type="pickup" orderRef={o.id} title="QR de ramassage" />}
          </View>
        )}

        {phase === 'handover' && (
          <View style={styles.list}>
            <Check icon={PackageCheck} text="Colis fermé, nom de l'acheteur écrit dessus" />
            <Check icon={ShieldAlert} text="Ne donnez le colis qu'au livreur qui a le code" />
          </View>
        )}

        <View style={styles.list}>
          <Info icon={phase === 'pickup' ? Store : Bike} text={phase === 'pickup' ? 'Retrait à votre boutique, avec un code à vérifier' : 'Un livreur passe, avec un code à vérifier'} />
          <Info icon={Banknote} text={moneyLine} />
          {net != null && (
            <View style={styles.netRow}>
              <AppText variant="body" color={colors.text.body} style={styles.flex}>Vous recevez</AppText>
              <AppText variant="bodyStrong" style={styles.net}>{formatFCFA(net)}</AppText>
            </View>
          )}
          {o.payment_method !== 'online' && (refused > 0 || delivered > 0) && (
            <Info
              icon={refused > 0 ? UserX : CheckCircle2}
              tone={refused > 0 ? 'warn' : 'ok'}
              text={refused > 0 ? `Attention : ${refused} colis déjà refusé${refused > 1 ? 's' : ''} par cet acheteur` : `Acheteur fiable : ${delivered} commande${delivered > 1 ? 's' : ''} reçue${delivered > 1 ? 's' : ''}`}
            />
          )}
        </View>

        {phase === 'route' && (
          <AppText variant="caption" color={colors.text.muted} center>
            Une fois le code de l'acheteur validé, on vous prévient. Votre argent arrive après la livraison.
          </AppText>
        )}
      </ScrollView>

      {(phase === 'confirm' || phase === 'pickup' || (phase === 'cod' && ['pending', 'paid', 'in_transit'].includes(o.status))) && (
      <View style={styles.footer}>
        {phase === 'confirm' && (
          <>
            <Button title="Oui, c'est prêt" variant="market" size="lg" loading={p.isSellerActing} onPress={p.onConfirmAvailability} fullWidth />
            <Button title="Je ne l'ai plus : annuler" variant="ghost" size="md" disabled={p.isSellerActing} onPress={p.onCancelUnavailable} fullWidth />
          </>
        )}
        {phase === 'pickup' && (
          <>
            <Button
              title={p.enteredPickupOtp.length === OTP_LENGTH ? 'Valider la remise' : `Tapez les ${OTP_LENGTH} chiffres du code`}
              variant="market"
              size="lg"
              loading={p.isSellerActing}
              disabled={p.enteredPickupOtp.length !== OTP_LENGTH}
              onPress={() => p.onCompletePickup(true)}
              fullWidth
            />
            {o.payment_method !== 'online' && (
              <Button title="L'acheteur n'a pas son code" variant="ghost" size="md" disabled={p.isSellerActing} onPress={askNoCode} fullWidth />
            )}
            {['pending', 'paid', 'confirmed'].includes(o.status) && (
              <Button title="Je ne l'ai plus : annuler" variant="ghost" size="md" disabled={p.isSellerActing} onPress={p.onCancelUnavailable} fullWidth />
            )}
          </>
        )}
        {phase === 'cod' && ['pending', 'paid', 'in_transit'].includes(o.status) && (
          <>
            {o.status === 'in_transit' ? (
              <Button title="Colis remis et payé" variant="success" size="lg" loading={p.isSellerActing} onPress={p.onConfirmCodHandover} fullWidth />
            ) : (
              <Button title="Le colis est parti" variant="market" size="lg" loading={p.isSellerActing} onPress={p.onDispatchCod} fullWidth />
            )}
            <View style={styles.footerRow}>
              <Button title="Je ne l'ai plus" variant="ghost" size="md" disabled={p.isSellerActing} onPress={p.onCancelUnavailable} style={styles.flex} />
              {p.onOpenCodRefusal && (
                <Button title="Client absent ou refus" variant="ghost" size="md" disabled={p.isSellerActing} onPress={p.onOpenCodRefusal} style={styles.flex} />
              )}
            </View>
          </>
        )}
      </View>
      )}
    </View>
  );
}

function Info({ icon: Icon, text, tone }: { icon: React.ComponentType<any>; text: string; tone?: 'ok' | 'warn' }) {
  const color = tone === 'warn' ? colors.status.warningDark : tone === 'ok' ? colors.status.successDark : colors.text.body;
  return (
    <View style={styles.infoRow}>
      <Icon size={18} color={color} />
      <AppText variant="body" color={color} style={styles.flex}>{text}</AppText>
    </View>
  );
}

function Check({ icon: Icon, text }: { icon: React.ComponentType<any>; text: string }) {
  return (
    <View style={styles.infoRow}>
      <Icon size={18} color={colors.status.successDark} />
      <AppText variant="body" style={styles.flex}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  topBar: { paddingHorizontal: spacing[4], paddingBottom: spacing[2] },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: spacing[4], paddingBottom: spacing[6], gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' },
  headline: { gap: 4 },
  title: { fontSize: 26, lineHeight: 32, fontFamily: typography.families.extrabold },
  callout: { backgroundColor: colors.primary[50], borderRadius: 18, padding: 16, gap: 4 },
  card: { backgroundColor: colors.bg.surface, borderRadius: 18, padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  codeInput: {
    height: 64,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.primary.DEFAULT,
    textAlign: 'center',
    fontSize: 30,
    letterSpacing: 8,
    fontFamily: typography.families.extrabold,
    color: colors.text.DEFAULT,
    backgroundColor: colors.bg.surface,
  },
  bigCode: { fontSize: 44, lineHeight: 52, letterSpacing: 6, textAlign: 'center', fontFamily: typography.families.black, color: colors.text.DEFAULT },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
  list: { backgroundColor: colors.bg.surface, borderRadius: 18, padding: 16, gap: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  netRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border.subtle },
  net: { fontSize: 18, fontFamily: typography.families.extrabold, color: colors.status.successDark },
  footer: { paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[5], gap: 4, backgroundColor: colors.bg.surface, borderTopWidth: 1, borderTopColor: colors.border.subtle },
  footerRow: { flexDirection: 'row', gap: spacing[2] },
});
