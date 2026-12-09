import React, { useEffect, useState, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, Clock, AlertTriangle, ShoppingBag, ArrowRight, RefreshCw, Check, MessageCircle } from 'lucide-react-native';
import { paymentService } from '@daloa/api';
import { Haptics } from '@daloa/utils';
import { colors, spacing, radii, AppText, Button, useAccent, typography } from '@daloa/ui';
import { useCart } from '../../src/context/CartContext';
import { openSupport } from '../../src/lib/support';
import { isFestiveSeason, festiveGreeting } from '../../src/lib/season';

type PaymentScreenStatus = 'verifying' | 'success' | 'pending_operator' | 'error';

/**
 * Écran officiel de retour de paiement Mobile Money.
 * Remplace l'ancien enchaînement chaotique (Panier vide -> 404 -> Redirection)
 * par une expérience de transition fluide et professionnelle.
 */
export default function PaymentSuccessScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const { clearCart } = useCart();
  const params = useLocalSearchParams<{
    transactionId?: string;
    txid?: string;
    token?: string;
    orderId?: string;
    order_id?: string;
    fromCart?: string;
    type?: string;
  }>();

  const effectiveTxId = params.transactionId || params.txid || params.token || '';
  const initialOrderId = params.orderId || params.order_id || null;
  const isFromCart = params.fromCart === '1' || !params.type || params.type === 'order';

  const [status, setStatus] = useState<PaymentScreenStatus>('verifying');
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(initialOrderId);
  const [statusMessage, setStatusMessage] = useState('Confirmation de la transaction avec l’opérateur Mobile Money...');
  const [retryCount, setRetryCount] = useState(0);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handlePaymentSuccess = (orderId: string | null) => {
    Haptics.success();
    if (isFromCart) {
      clearCart();
    }
    setStatus('success');
    setStatusMessage('Paiement validé avec succès ! Préparation de votre commande...');

    setTimeout(() => {
      if (!isMountedRef.current) return;
      if (orderId) {
        router.replace(`/order/${orderId}` as any);
      } else {
        router.replace('/(tabs)/orders' as any);
      }
    }, 1200);
  };

  const verifyTransaction = async () => {
    if (initialOrderId) {
      handlePaymentSuccess(initialOrderId);
      return;
    }

    if (!effectiveTxId) {
      setStatus('pending_operator');
      setStatusMessage('Paiement enregistré. Vous pouvez consulter l’état de vos commandes.');
      return;
    }

    setStatus('verifying');
    setStatusMessage('Confirmation de la transaction avec l’opérateur Mobile Money...');

    // Polling jusqu'à 8 tentatives (≈ 14 secondes max)
    const MAX_POLLS = 8;
    for (let attempt = 0; attempt < MAX_POLLS; attempt++) {
      if (!isMountedRef.current) return;

      try {
        const check = await paymentService.checkPaymentByTransaction(effectiveTxId);
        if (check.orderId || check.isPaid) {
          setConfirmedOrderId(check.orderId);
          handlePaymentSuccess(check.orderId);
          return;
        }
      } catch {
        // En cas d'erreur ponctuelle réseau, on poursuit les tentatives de polling
      }

      await new Promise((resolve) => setTimeout(resolve, 1800));
    }

    if (!isMountedRef.current) return;
    // Si l'opérateur n'a pas encore répondu (webhook asynchrone)
    setStatus('pending_operator');
    setStatusMessage(
      'Votre paiement est en cours de traitement par l’opérateur. Dès réception de la confirmation, votre commande sera disponible dans votre suivi.'
    );
  };

  useEffect(() => {
    verifyTransaction();
  }, [effectiveTxId, retryCount]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing[6], paddingBottom: insets.bottom + spacing[4] }]}>
      <View style={styles.card}>
        {status === 'verifying' && (
          <>
            <View style={[styles.iconCircle, { backgroundColor: accent[50] }]}>
              <ActivityIndicator size="large" color={accent.DEFAULT} />
            </View>
            <AppText variant="title" style={styles.title}>
              Validez le paiement sur votre téléphone
            </AppText>
            <AppText variant="body" color={colors.text.subtle} style={styles.description}>
              {statusMessage}
            </AppText>
            <View style={styles.checklist}>
              {[
                'Un message de votre opérateur arrive sur votre téléphone',
                'Tapez votre code secret pour accepter',
                'Revenez ici : on confirme tout seul',
              ].map((line, i) => (
                <View key={line} style={styles.checkRow}>
                  <AppText variant="caption" color={colors.primary[700]} style={styles.checklistTitle}>{i + 1}</AppText>
                  <AppText variant="caption" color={colors.text.body} style={styles.checkText}>{line}</AppText>
                </View>
              ))}
            </View>
          </>
        )}

        {status === 'success' && (
          <>
            <View style={[styles.iconCircle, { backgroundColor: '#ECFDF5' }]}>
              <CheckCircle2 size={48} color={colors.status.successDark} />
            </View>
            <AppText variant="title" style={styles.title}>
              Paiement confirmé
            </AppText>
            <AppText variant="body" color={colors.text.subtle} style={styles.description}>
              {statusMessage}
            </AppText>
            {isFestiveSeason() && (
              <AppText variant="caption" color={colors.primary[700]} style={styles.description}>
                {festiveGreeting()} de la part de toute l’équipe DaloaMarket 🎄
              </AppText>
            )}
          </>
        )}

        {status === 'pending_operator' && (
          <>
            <View style={[styles.iconCircle, { backgroundColor: '#FFFBEB' }]}>
              <Clock size={48} color="#D97706" />
            </View>
            <AppText variant="title" style={styles.title}>
              Traitement en cours
            </AppText>
            <AppText variant="body" color={colors.text.subtle} style={styles.description}>
              {statusMessage}
            </AppText>
            <View style={styles.buttonStack}>
              <Button
                title="Voir mes commandes"
                variant="primary"
                onPress={() => router.replace('/(tabs)/orders' as any)}
                leftIcon={<ShoppingBag size={18} color="#FFFFFF" />}
              />
              <Button
                title="Réessayer la vérification"
                variant="outline"
                onPress={() => setRetryCount((c) => c + 1)}
                leftIcon={<RefreshCw size={16} color={colors.text.DEFAULT} />}
              />
            </View>
          </>
        )}

        {status === 'error' && (
          <>
            <View style={[styles.iconCircle, { backgroundColor: '#FEF2F2' }]}>
              <AlertTriangle size={48} color={colors.status.error} />
            </View>
            <AppText variant="title" style={styles.title}>
              Paiement non confirmé
            </AppText>
            <AppText variant="body" color={colors.text.subtle} style={styles.description}>
              {statusMessage} Votre commande est gardée.
            </AppText>
            <View style={styles.checklist}>
              <AppText variant="caption" style={styles.checklistTitle}>À vérifier</AppText>
              {[
                'Votre solde Mobile Money couvre le montant',
                'Vous avez validé avec votre code secret',
                'Le SMS de votre opérateur (débit ou échec)',
              ].map((line) => (
                <View key={line} style={styles.checkRow}>
                  <Check size={14} color={colors.text.subtle} strokeWidth={2} />
                  <AppText variant="caption" color={colors.text.muted} style={styles.checkText}>{line}</AppText>
                </View>
              ))}
            </View>
            <View style={styles.buttonStack}>
              <Button
                title="Vérifier à nouveau"
                variant="primary"
                onPress={() => setRetryCount((c) => c + 1)}
              />
              <Button
                title="Débité ? Écrire au support"
                variant="outline"
                onPress={() =>
                  openSupport(
                    effectiveTxId
                      ? `Bonjour, mon paiement DaloaMarket n'a pas été confirmé. Référence : ${effectiveTxId}`
                      : "Bonjour, mon paiement DaloaMarket n'a pas été confirmé.",
                  )
                }
                leftIcon={<MessageCircle size={16} color={colors.status.successDark} />}
              />
              <Pressable onPress={() => router.replace('/(tabs)/orders' as any)} hitSlop={8} style={styles.textLink}>
                <AppText variant="caption" color={colors.text.muted}>Voir mes commandes</AppText>
              </Pressable>
            </View>
            {!!effectiveTxId && (
              <AppText variant="caption" color={colors.text.subtle} style={styles.reference}>
                Référence : {effectiveTxId}
              </AppText>
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.DEFAULT,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing[4],
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.bg.surface,
    borderRadius: radii['2xl'],
    padding: spacing[6],
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing[5],
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing[2],
  },
  description: {
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing[4],
  },
  checklist: {
    width: '100%',
    backgroundColor: colors.bg.DEFAULT,
    borderRadius: radii.xl,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    gap: 6,
  },
  checklistTitle: { fontFamily: typography.families.semibold, color: colors.text.DEFAULT, marginBottom: 2 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  checkText: { flex: 1 },
  textLink: { alignSelf: 'center', paddingVertical: spacing[1] },
  reference: { marginTop: spacing[3], textAlign: 'center' },
  buttonStack: {
    width: '100%',
    gap: spacing[3],
    marginTop: spacing[3],
  },
});
