import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, ScrollView, StyleSheet, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { colors, spacing, typography, AppText, AppPressable, Button } from '@daloa/ui';
import { Haptics, formatFCFA } from '@daloa/utils';
import { ExpressDeliveryResult } from '@daloa/types';
import { expressDeliveryService } from '@daloa/api';
import { PRICING_CONFIG } from '@daloa/config';
import { useAuth } from '../../src/context/AuthContext';
import { useScreenTop } from '../../src/hooks/useScreenTop';
import { usePreferredDistrict } from '../../src/components/system/WelcomeSheet';
import { safeBack } from '../../src/utils/navigation';
import { ExpressSuccessView } from '../../src/components/express/ExpressSuccessView';
import { ExpressStepRoute } from '../../src/components/express/ExpressStepRoute';
import { ExpressStepPackage } from '../../src/components/express/ExpressStepPackage';
import { DistrictPickerModal, EXPRESS_DISTRICTS } from '../../src/components/express/DistrictPickerModal';
import {
  cleanIvorianPhone,
  expressStyles,
  type ExpressPayer,
  type ExpressStop,
} from '../../src/components/express/expressForm.types';
import { MarketPattern } from '../../src/components/common/MarketPattern';

type FieldErrors = Partial<Record<'from' | 'to' | 'senderPhone' | 'recipientPhone', string>>;

const PAYERS: { id: ExpressPayer; label: string; hint: string }[] = [
  { id: 'sender', label: 'Moi', hint: 'En espèces, au départ' },
  { id: 'recipient', label: 'La personne qui reçoit', hint: 'En espèces, à l’arrivée' },
];

const EMPTY_DRAFT = {
  from: { district: '', landmark: '' } as ExpressStop,
  to: { district: '', landmark: '' } as ExpressStop,
  senderPhone: '',
  recipientPhone: '',
  recipientName: '',
  packageType: 'parcel',
  description: '',
  isSealed: true,
  isFragile: false,
  payer: 'sender' as ExpressPayer,
};
/** La saisie reste en mémoire le temps de se connecter, puis s'efface une fois la demande envoyée. */
let savedDraft = EMPTY_DRAFT;

export default function ExpressDeliveryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const { user } = useAuth();
  const guestDistrict = usePreferredDistrict();
  const scrollRef = useRef<ScrollView>(null);
  const contactsY = useRef(0);

  const [from, setFrom] = useState<ExpressStop>(savedDraft.from);
  const [to, setTo] = useState<ExpressStop>(savedDraft.to);
  const [senderPhone, setSenderPhone] = useState(savedDraft.senderPhone);
  const [recipientPhone, setRecipientPhone] = useState(savedDraft.recipientPhone);
  const [recipientName, setRecipientName] = useState(savedDraft.recipientName);
  const [packageType, setPackageType] = useState(savedDraft.packageType);
  const [description, setDescription] = useState(savedDraft.description);
  const [isSealed, setIsSealed] = useState(savedDraft.isSealed);
  const [isFragile, setIsFragile] = useState(savedDraft.isFragile);
  const [payer, setPayer] = useState<ExpressPayer>(savedDraft.payer);

  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [created, setCreated] = useState<ExpressDeliveryResult | null>(null);

  useEffect(() => {
    savedDraft = created
      ? EMPTY_DRAFT
      : { from, to, senderPhone, recipientPhone, recipientName, packageType, description, isSealed, isFragile, payer };
  }, [created, from, to, senderPhone, recipientPhone, recipientName, packageType, description, isSealed, isFragile, payer]);

  const clear = (key: keyof FieldErrors) => setErrors((e) => ({ ...e, [key]: undefined }));

  // On part de ce qu'on sait déjà : son quartier et son numéro.
  const myDistrict: string | null = user?.district || guestDistrict;
  useEffect(() => {
    if (!myDistrict || !EXPRESS_DISTRICTS.includes(myDistrict)) return;
    setFrom((s) => (s.district ? s : { ...s, district: myDistrict }));
  }, [myDistrict]);
  useEffect(() => {
    if (user?.phone) setSenderPhone((p) => p || user.phone || '');
  }, [user?.phone]);

  const quote = useMemo(() => {
    if (!from.district || !to.district) return null;
    const { deliveryFee, distanceKm } = expressDeliveryService.estimateExpressDelivery({
      pickupDistrict: from.district,
      dropoffDistrict: to.district,
    });
    // Le livreur rejoint le départ puis roule en ville (environ 3 min par km à moto).
    return { fee: deliveryFee, minutes: Math.max(15, Math.round((10 + distanceKm * 3) / 5) * 5) };
  }, [from.district, to.district]);

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setSubmitError('');
    const mine = cleanIvorianPhone(senderPhone);
    const theirs = cleanIvorianPhone(recipientPhone);
    setErrors({
      from: from.district ? undefined : 'Choisissez le quartier de départ.',
      to: to.district ? undefined : 'Choisissez le quartier d’arrivée.',
      senderPhone: mine ? undefined : 'Écrivez votre numéro à 10 chiffres.',
      recipientPhone: theirs ? undefined : 'Écrivez son numéro à 10 chiffres.',
    });
    if (!from.district || !to.district) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    if (!mine || !theirs) {
      scrollRef.current?.scrollTo({ y: Math.max(0, contactsY.current - 12), animated: true });
      return;
    }
    // Le compte n'est demandé qu'ici ; la saisie est gardée (savedDraft).
    if (!user) {
      router.push('/auth/login' as any);
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await expressDeliveryService.createExpressRun({
        pickupDistrict: from.district,
        pickupAddress: from.landmark.trim() || 'Appeler pour le repère',
        dropoffDistrict: to.district,
        dropoffAddress: to.landmark.trim() || 'Appeler pour le repère',
        packageType,
        packageDescription:
          [isSealed ? '[Scellé]' : null, isFragile ? '[Fragile]' : null, description.trim() || null]
            .filter(Boolean)
            .join(' ') || 'Colis',
        senderName: user.full_name || 'Expéditeur',
        senderPhone: mine,
        recipientName: recipientName.trim() || 'Destinataire',
        recipientPhone: theirs,
        payerRole: payer,
        paymentMethod: payer === 'recipient' ? 'cod' : 'cash',
      });
      if (!res.success) {
        setSubmitError(
          res.reason === 'unauthenticated'
            ? 'Votre session a expiré. Reconnectez-vous et réessayez.'
            : 'La demande n’est pas partie. Vérifiez votre connexion et réessayez.'
        );
        return;
      }
      Haptics.success();
      setCreated(res);
    } catch {
      setSubmitError('La demande n’est pas partie. Vérifiez votre connexion et réessayez.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (created) {
    return (
      <View style={[styles.container, { paddingTop: screenTop }]}>
        <MarketPattern />
      <ScrollView style={styles.flex} contentContainerStyle={{ paddingBottom: insets.bottom + spacing[6] }}>
        <ExpressSuccessView
          orderId={created.orderId!}
          deliveryFee={created.deliveryFee!}
          pickupOtp={created.pickupOtp!}
          deliveryOtp={created.deliveryOtp!}
          recipientName={recipientName.trim()}
          recipientPhone={recipientPhone}
          senderName={user?.full_name || ''}
          payerRole={payer}
          pickupDistrict={from.district}
          dropoffDistrict={to.district}
        />
      </ScrollView>
      </View>
    );
  }

  const phoneField = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    placeholder: string,
    key: 'senderPhone' | 'recipientPhone'
  ) => (
    <View>
      <AppText variant="bodyStrong" style={styles.label}>{label}</AppText>
      <TextInput
        value={value}
        onChangeText={(v) => {
          onChange(v);
          clear(key);
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.text.subtle}
        keyboardType="phone-pad"
        accessibilityLabel={`Numéro : ${label}`}
        style={[expressStyles.input, styles.tabular, errors[key] ? expressStyles.inputError : null]}
      />
      {errors[key] ? (
        <AppText variant="caption" color={colors.status.errorDark} style={styles.hint}>{errors[key]}</AppText>
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <MarketPattern />
      <View style={[styles.header, { paddingTop: screenTop }]}>
        <AppPressable onPress={() => safeBack(router, '/(tabs)')} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Retour">
          <ArrowLeft size={22} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="h2" style={styles.title}>Envoyer un colis</AppText>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <ExpressStepRoute
          from={from}
          to={to}
          onFrom={setFrom}
          onTo={setTo}
          onPick={setPicking}
          onSwap={() => {
            setFrom(to);
            setTo(from);
            setErrors((e) => ({ ...e, from: undefined, to: undefined }));
          }}
          fromError={errors.from}
          toError={errors.to}
        />

        <View
          style={[expressStyles.card, styles.contacts]}
          onLayout={(e) => {
            contactsY.current = e.nativeEvent.layout.y;
          }}
        >
          <AppText variant="bodyStrong" style={expressStyles.cardTitle}>Qui le livreur appelle ?</AppText>
          {phoneField('Vous', senderPhone, setSenderPhone, '07 00 00 00 00', 'senderPhone')}
          {phoneField('La personne qui reçoit', recipientPhone, setRecipientPhone, '05 00 00 00 00', 'recipientPhone')}
          <View>
            <AppText variant="bodyStrong" style={styles.label}>
              Son nom <AppText variant="body" color={colors.text.muted}>(facultatif)</AppText>
            </AppText>
            <TextInput
              value={recipientName}
              onChangeText={setRecipientName}
              placeholder="Koffi Aya"
              placeholderTextColor={colors.text.subtle}
              accessibilityLabel="Nom de la personne qui reçoit"
              maxLength={80}
              style={expressStyles.input}
            />
          </View>
        </View>

        <ExpressStepPackage
          packageType={packageType}
          onType={setPackageType}
          description={description}
          onDescription={setDescription}
          isSealed={isSealed}
          onSealed={setIsSealed}
          isFragile={isFragile}
          onFragile={setIsFragile}
        />

        <View style={expressStyles.card}>
          <AppText variant="bodyStrong" style={expressStyles.cardTitle}>Qui paie le livreur ?</AppText>
          {PAYERS.map((p, i) => (
            <AppPressable
              key={p.id}
              haptic="selection"
              onPress={() => setPayer(p.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: payer === p.id }}
              style={[expressStyles.optionRow, styles.payer, i > 0 && expressStyles.separator]}
            >
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{p.label}</AppText>
                <AppText variant="caption" color={colors.text.muted} style={styles.hintText}>{p.hint}</AppText>
              </View>
              <View style={[styles.radio, payer === p.id && styles.radioOn]}>
                {payer === p.id ? <View style={styles.radioDot} /> : null}
              </View>
            </AppPressable>
          ))}
        </View>
      </ScrollView>

      {/* Le prix n'apparaît qu'ici, à côté du bouton. */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing[3]) }]}>
        <View style={styles.footerLine}>
          <AppText variant="h2" style={styles.price}>
            {quote ? formatFCFA(quote.fee) : `Dès ${formatFCFA(PRICING_CONFIG.delivery.baseFee)}`}
          </AppText>
          <AppText variant="caption" color={colors.text.muted} style={styles.hintText}>
            {quote ? `Livré en ${quote.minutes} min environ` : 'Choisissez les deux quartiers'}
          </AppText>
        </View>
        {submitError ? (
          <AppText variant="caption" color={colors.status.errorDark} style={styles.submitError}>{submitError}</AppText>
        ) : null}
        <Button variant="market" size="lg" title="Trouver un livreur" onPress={handleSubmit} loading={isSubmitting} fullWidth style={styles.cta} />
      </View>

      <DistrictPickerModal
        visible={picking !== null}
        title={picking === 'from' ? 'On récupère où ?' : 'On livre où ?'}
        selectedDistrict={picking === 'from' ? from.district : to.district}
        onSelect={(district) => {
          if (picking === 'from') {
            setFrom((s) => ({ ...s, district }));
            clear('from');
          } else {
            setTo((s) => ({ ...s, district }));
            clear('to');
          }
          setPicking(null);
        }}
        onClose={() => setPicking(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing[2], paddingBottom: spacing[2] },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontFamily: typography.families.extrabold },
  content: { paddingHorizontal: spacing[4], paddingTop: 4, paddingBottom: spacing[6], gap: spacing[3] },
  contacts: { gap: 14 },
  label: { fontSize: 15, marginBottom: 6 },
  tabular: { fontVariant: ['tabular-nums'] },
  hint: { fontSize: 13, marginTop: 4 },
  hintText: { fontSize: 13 },
  payer: { minHeight: 60 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.border.strong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.primary.DEFAULT },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary.DEFAULT },
  footer: {
    backgroundColor: colors.bg.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border.DEFAULT,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
  },
  footerLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing[2] },
  price: { fontSize: 22, fontFamily: typography.families.extrabold, fontVariant: ['tabular-nums'] },
  submitError: { fontSize: 13, marginTop: 6 },
  cta: { marginTop: 10, minHeight: 54 },
});
