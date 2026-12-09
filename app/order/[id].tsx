import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  Linking,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useOrderDetail, ordersService, antiLapinService, groupedDeliveryService } from '@daloa/api';
import { useAuth } from '../../src/context/AuthContext';
import {
  colors,
  spacing,
  Button,
  DeliveryCodeCard,
  BottomSheet,
  AppText,
  AppPressable,
  useAccent,
  showAlert,
} from '@daloa/ui';
import {
  ArrowLeft,
  AlertTriangle,
  CreditCard,
  Bike,
  Package,
  Truck,
  PartyPopper,
  Store,
  Camera,
  X as XIcon,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { formatDate, formatFCFA, Haptics, isPickupMode, OTP_LENGTH } from '@daloa/utils';
import { CodRefusalReason } from '@daloa/types';
import { OrderStatusHero } from '../../src/components/orders/OrderStatusHero';
import { CodRefusalSellerModal } from '../../src/components/orders/CodRefusalSellerModal';
import { OrderSellerActionCards } from '../../src/components/orders/OrderSellerActionCards';
import { OrderTrackingSections, OrderItemsListCard } from '../../src/components/orders/OrderTrackingSections';
import { orderTrackingStyles as styles } from '../../src/components/orders/orderTrackingStyles';
import { JustOrderedBanner } from '../../src/components/orders/JustOrderedBanner';
import { BuyerTrackingView } from '../../src/components/tracking/BuyerTrackingView';
import { OrderSentView } from '../../src/components/orders/OrderSentView';
import { BuyerDeliveredView } from '../../src/components/tracking/BuyerDeliveredView';
import { SellerOrderView } from '../../src/components/tracking/SellerOrderView';
import { CancelOrderSheet } from '../../src/components/orders/CancelOrderSheet';

import { useScreenTop } from '../../src/hooks/useScreenTop';
/** Motifs les plus fréquents : un tap suffit, le détail reste facultatif. */
const DISPUTE_REASONS = ['Article différent', 'Article abîmé', 'Article manquant', 'Livreur injoignable', 'Autre problème'];

export default function OrderTrackingScreen() {
  const { id, justOrdered } = useLocalSearchParams<{ id: string; justOrdered?: string }>();
  const [sentSeen, setSentSeen] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const accent = useAccent();
  const { user } = useAuth();

  const { data: order, isLoading, isError, refetch } = useOrderDetail(id);
  const [isDisputeOpen, setIsDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputePhoto, setDisputePhoto] = useState<{ uri: string; base64?: string | null } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSellerActing, setIsSellerActing] = useState(false);
  const [enteredPickupOtp, setEnteredPickupOtp] = useState('');
  const [showJourney, setShowJourney] = useState(false);
  const [isCodRefusalOpen, setIsCodRefusalOpen] = useState(false);
  const [isReportingRefusal, setIsReportingRefusal] = useState(false);

  const { data: groupedRun } = useQuery({
    queryKey: ['grouped-run', order?.delivery_group_id],
    enabled: Boolean(order?.is_grouped && order?.delivery_group_id),
    queryFn: () => groupedDeliveryService.getGroupedRunDetails(order!.delivery_group_id!),
  });

  const handleSellerCodRefusal = async (reason: CodRefusalReason, notes?: string) => {
    if (!order) return;
    try {
      setIsReportingRefusal(true);
      await antiLapinService.reportCodRefusal({ orderId: order.id, reason, notes });
      Haptics.warning();
      setIsCodRefusalOpen(false);
      await refetch();
      showAlert('Refus enregistré (Anti-Lapin)', 'La commande a été clôturée et votre stock a été libéré.');
    } catch (err: any) {
      showAlert('Erreur', err.message || 'Impossible d’enregistrer le refus.');
    } finally {
      setIsReportingRefusal(false);
    }
  };

  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const handleCancelOrder = () => {
    if (order) setIsCancelOpen(true);
  };
  const performCancel = async (reason: string) => {
    if (!order) return;
            try {
              setIsSubmitting(true);
              await ordersService.cancelOrder(order.id, reason);
              setIsCancelOpen(false);
              Haptics.success();
              await refetch();
              const isOnlinePaid =
                ['paid', 'confirmed'].includes(order.status) &&
                !['cash_at_shop', 'cod'].includes(order.payment_method ?? '');
              showAlert(
                'Commande annulée',
                isOnlinePaid
                  ? 'Votre commande a été annulée. Votre remboursement Mobile Money est en cours de traitement.'
                  : 'Votre commande a été annulée avec succès.'
              );
            } catch (err: any) {
              if (err?.reason === 'cancellation_limit_reached') {
                showAlert(
                  'Annulations bloquées',
                  err.message ||
                    'Vous avez atteint la limite de 3 annulations consécutives. Contactez le support DaloaMarket pour débloquer votre compte.',
                  [
                    { text: 'Fermer', style: 'cancel' },
                    {
                      text: 'Contacter le support',
                      onPress: () => Linking.openURL('https://wa.me/2250704163361'),
                    },
                  ]
                );
                return;
              }
              showAlert('Erreur', err.message || "Impossible d'annuler cette commande.");
            } finally {
              setIsSubmitting(false);
            }
  };

  useEffect(() => {
    if (!id) return;
    const channel = ordersService.subscribeToOrderUpdates(id, () => refetch());
    return () => {
      channel.unsubscribe();
    };
  }, [id, refetch]);

  const handleReportDispute = async () => {
    if (!disputeReason.trim()) return;
    try {
      setIsSubmitting(true);
      let reason = disputeReason.trim();
      if (disputePhoto && user?.id) {
        try {
          const path = await ordersService.uploadDisputePhoto(user.id, order!.id, { fileUri: disputePhoto.uri, base64: disputePhoto.base64 });
          reason = `${reason}\nPhoto : dispute-photos/${path}`;
        } catch {
          // Le signalement part quand même : la photo est un plus, pas une condition.
        }
      }
      await ordersService.reportDispute(order!.id, reason);
      setDisputePhoto(null);
      Haptics.warning();
      setIsDisputeOpen(false);
      refetch();
      showAlert('Litige signalé', "Votre signalement a été transmis à l'équipe de médiation DaloaMarket.");
    } catch (err: any) {
      showAlert('Erreur', err.message || 'Impossible de signaler le litige.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmAvailability = async () => {
    try {
      setIsSellerActing(true);
      await ordersService.confirmSellerAvailability(order!.id);
      Haptics.success();
      refetch();
      showAlert(
        'Disponibilité confirmée',
        order!.payment_method === 'online'
          ? 'La course est maintenant visible par les livreurs. Préparez le colis.'
          : isPickupMode(order!.delivery_mode)
          ? "Préparez l'article : l'acheteur vient le récupérer et vous paie sur place."
          : "Livrez vous-même ou confiez la course à l'un de vos livreurs affiliés. L'acheteur paie à la réception."
      );
    } catch (err: any) {
      showAlert('Erreur', err.message || 'Confirmation impossible.');
    } finally {
      setIsSellerActing(false);
    }
  };

  const handleDispatchCod = async () => {
    try {
      setIsSellerActing(true);
      await ordersService.dispatchCodOrder(order!.id);
      Haptics.success();
      refetch();
      showAlert('Colis expédié', "L'acheteur est informé que sa commande est en route.");
    } catch (err: any) {
      showAlert('Erreur', err.message || 'Mise à jour impossible.');
    } finally {
      setIsSellerActing(false);
    }
  };

  const handleConfirmCodHandover = () => {
    showAlert(
      'Confirmer la remise ?',
      `Confirmez-vous avoir remis le colis et encaissé ${formatFCFA(order!.total_amount)} ?`,
      [
        { text: 'Pas encore', style: 'cancel' },
        {
          text: 'Oui, encaissé',
          onPress: async () => {
            try {
              setIsSellerActing(true);
              await ordersService.completePickupOrder(order!.id);
              Haptics.success();
              refetch();
              showAlert('Commande clôturée', 'La livraison et l’encaissement sont validés.');
            } catch (err: any) {
              showAlert('Erreur', err.message || 'Validation impossible.');
            } finally {
              setIsSellerActing(false);
            }
          },
        },
      ]
    );
  };

  const handleCancelUnavailable = () => {
    showAlert(
      'Annuler la commande ?',
      "Prévenez l'acheteur : la commande sera annulée et la course libérée. Les annulations répétées pénalisent votre boutique.",
      [
        { text: 'Retour', style: 'cancel' },
        {
          text: "Je n'ai plus l'article",
          style: 'destructive',
          onPress: async () => {
            try {
              setIsSellerActing(true);
              await ordersService.cancelOrderUnavailable(order!.id);
              Haptics.warning();
              refetch();
              showAlert('Commande annulée', "L'acheteur a été informé et sera remboursé.");
            } catch (err: any) {
              showAlert('Erreur', err.message || 'Annulation impossible.');
            } finally {
              setIsSellerActing(false);
            }
          },
        },
      ]
    );
  };

  const handleCompletePickup = async (withOtp: boolean) => {
    if (withOtp && enteredPickupOtp.trim().length !== OTP_LENGTH) {
      showAlert('Code incomplet', `Le code de l'acheteur fait ${OTP_LENGTH} chiffres.`);
      return;
    }
    try {
      setIsSellerActing(true);
      await ordersService.completePickupOrder(order!.id, withOtp ? enteredPickupOtp.trim() : undefined);
      Haptics.success();
      setEnteredPickupOtp('');
      refetch();
      showAlert('Retrait validé', 'La commande est marquée remise. Votre virement Mobile Money est programmé.');
    } catch (err: any) {
      showAlert('Validation refusée', err.message || 'Validation impossible.');
    } finally {
      setIsSellerActing(false);
    }
  };

  if (isLoading || (!order && !isError)) {
    return (
      <View style={[styles.container, { paddingTop: 0 }]}>
        <View style={[styles.header, { paddingTop: screenTop }]}>
          <AppPressable onPress={() => router.back()} rippleBorderless style={styles.backBtn} accessibilityLabel="Retour">
            <ArrowLeft size={20} color={colors.text.DEFAULT} />
          </AppPressable>
          <AppText variant="bodyStrong">Suivi en direct</AppText>
        </View>
        <View style={styles.loadingBox}>
          <ActivityIndicator color={accent.DEFAULT} />
          <AppText variant="caption" color={colors.text.muted}>Chargement du suivi...</AppText>
        </View>
      </View>
    );
  }

  if (isError || !order) {
    return (
      <View style={[styles.container, { paddingTop: 0 }]}>
        <View style={[styles.header, { paddingTop: screenTop }]}>
          <AppPressable onPress={() => router.back()} rippleBorderless style={styles.backBtn} accessibilityLabel="Retour">
            <ArrowLeft size={20} color={colors.text.DEFAULT} />
          </AppPressable>
          <AppText variant="bodyStrong">Suivi de commande</AppText>
        </View>
        <View style={styles.errorBox}>
          <AlertTriangle size={36} color={colors.status.error} />
          <AppText variant="bodyStrong" color={colors.text.body} center style={{ marginTop: spacing[2] }}>
            Impossible de charger le suivi de cette commande.
          </AppText>
          <AppText variant="caption" color={colors.text.muted} center style={{ marginTop: spacing[1] }}>
            Vérifiez votre connexion internet ou réessayez dans un instant.
          </AppText>
          <Button title="Réessayer" variant="market" onPress={() => refetch()} style={{ marginTop: spacing[4], minWidth: 160 }} />
          <AppPressable onPress={() => router.replace('/(tabs)/orders' as any)} style={{ marginTop: spacing[3], padding: spacing[2] }}>
            <AppText variant="label" color={accent.DEFAULT}>Voir mes commandes</AppText>
          </AppPressable>
        </View>
      </View>
    );
  }

  const assignment = order.delivery_assignment;
  const driver = order.delivery_person;
  const seller = order.seller;
  const deliveryOtp = assignment?.delivery_otp;
  const pickupOtp = assignment?.pickup_otp;
  const isSeller = Boolean(user && seller && user.id === seller.id);
  const listing = order.listing;
  const photoUrl = listing?.photos?.[0];
  const isExpress = (order as any).order_type === 'express';

  const isPickup = isPickupMode(order.delivery_mode);
  const isCod = order.payment_method === 'cod';
  const isCashAtShop = order.payment_method === 'cash_at_shop';
  const isDelivered = order.status === 'delivered' || order.status === 'completed';
  const isClosed = order.status === 'cancelled' || order.status === 'disputed' || assignment?.status === 'disputed';
  const amountLabel = isCod || isCashAtShop ? 'Montant à régler' : 'Montant total séquestré';
  const sellerConfirmed = Boolean(assignment?.pickup_confirmed_by_seller) || !['pending_seller_confirmation', 'pending'].includes(assignment?.status ?? '');

  const steps = isPickup
    ? [
        { key: 'reserved', label: 'Réservation enregistrée', sub: isCashAtShop ? 'Vous réglerez directement en boutique' : 'Montant mis en séquestre sécurisé', icon: CreditCard, done: true },
        { key: 'seller_confirmed', label: 'Article mis de côté', sub: 'Le vendeur a confirmé la disponibilité', icon: Package, done: sellerConfirmed || order.status !== 'pending' },
        { key: 'ready_pickup', label: 'Prêt pour le retrait', sub: 'Rendez-vous en boutique avec votre code', icon: Store, done: sellerConfirmed || order.status !== 'pending' },
        { key: 'delivered', label: 'Article retiré', sub: isCashAtShop ? 'Paiement encaissé en boutique' : 'Fonds débloqués vers le vendeur', icon: PartyPopper, done: isDelivered },
      ]
    : [
        { key: 'paid', label: isCod ? 'Commande enregistrée' : 'Commande payée', sub: isCod ? 'Vous réglerez à la remise du colis' : 'Montant mis en séquestre sécurisé', icon: CreditCard, done: true },
        { key: 'seller_confirmed', label: 'Vendeur prêt', sub: 'Le colis est préparé et disponible', icon: Package, done: sellerConfirmed || ['in_transit', 'delivered', 'completed'].includes(order.status) },
        ...(isCod ? [] : [{ key: 'assigned', label: 'Livreur assigné', sub: 'Un coursier a accepté la course', icon: Bike, done: Boolean(assignment?.delivery_person_id) }]),
        { key: 'in_transit', label: 'En acheminement', sub: 'En route vers votre adresse de livraison', icon: Truck, done: ['picked_up', 'in_transit', 'delivered'].includes(assignment?.status ?? '') || ['in_transit', 'delivered', 'completed'].includes(order.status) },
        { key: 'delivered', label: isCod ? 'Livré & encaissé' : 'Livré & validé', sub: isCod ? 'Paiement remis au livreur' : 'Fonds débloqués vers le vendeur', icon: PartyPopper, done: isDelivered },
      ];

  const canCancel =
    !isSeller &&
    !['in_transit', 'picked_up', 'cancelled', 'delivered', 'completed', 'disputed'].includes(order.status) &&
    !['picked_up', 'in_transit', 'delivered', 'auto_released'].includes(assignment?.status ?? '');

  const cancelSheet = (
    <CancelOrderSheet
      visible={isCancelOpen}
      order={order}
      loading={isSubmitting}
      onClose={() => setIsCancelOpen(false)}
      onConfirm={performCancel}
      onMessageSeller={
        seller?.id
          ? () => {
              setIsCancelOpen(false);
              router.push({
                pathname: `/chat/${seller.id}` as any,
                params: { partnerName: seller.shop_name || seller.full_name || 'Vendeur', partnerAvatar: seller.avatar_url || '' },
              } as any);
            }
          : undefined
      }
    />
  );
  const disputeSheet = (
    <BottomSheet visible={isDisputeOpen} onClose={() => setIsDisputeOpen(false)} title="Un problème avec la commande ?">
      <View style={styles.disputeBody}>
        <AppText variant="body" color={colors.text.body} style={styles.disputeIntro}>
          {order.payment_method === 'online'
            ? "L'argent reste bloqué chez DaloaMarket tant que ce n'est pas réglé. Le vendeur ne le reçoit pas."
            : 'Dites-nous ce qui ne va pas, un modérateur vous répond.'}
        </AppText>
        <View style={styles.disputeChips}>
          {DISPUTE_REASONS.map((r) => {
            const active = disputeReason.startsWith(r);
            return (
              <AppPressable
                key={r}
                onPress={() => {
                  Haptics.selection();
                  setDisputeReason(active ? '' : `${r}. `);
                }}
                style={[styles.disputeChip, active && { borderColor: accent.DEFAULT, backgroundColor: accent[50] }]}
                accessibilityState={{ selected: active }}
              >
                <AppText variant="label" color={active ? accent[700] : colors.text.body}>{r}</AppText>
              </AppPressable>
            );
          })}
        </View>
        <TextInput
          style={styles.disputeInput}
          multiline
          numberOfLines={4}
          placeholder="Ajoutez un détail (facultatif)"
          placeholderTextColor={colors.text.subtle}
          value={disputeReason}
          onChangeText={setDisputeReason}
          textAlignVertical="top"
        />
        {disputePhoto ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: spacing[3] }}>
            <Image source={{ uri: disputePhoto.uri }} style={{ width: 64, height: 64, borderRadius: 12 }} contentFit="cover" />
            <AppText variant="caption" color={colors.text.body} style={{ flex: 1 }}>Photo ajoutée</AppText>
            <AppPressable onPress={() => setDisputePhoto(null)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Retirer la photo">
              <XIcon size={18} color={colors.text.muted} />
            </AppPressable>
          </View>
        ) : (
          <AppPressable
            onPress={async () => {
              const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true });
              if (!res.canceled && res.assets?.[0]) setDisputePhoto({ uri: res.assets[0].uri, base64: res.assets[0].base64 });
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing[3], minHeight: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border.DEFAULT }}
            accessibilityLabel="Ajouter une photo"
          >
            <Camera size={18} color={colors.text.body} />
            <AppText variant="label" color={colors.text.body}>Ajouter une photo (conseillé)</AppText>
          </AppPressable>
        )}
        <Button title="Envoyer le signalement" variant="danger" onPress={handleReportDispute} loading={isSubmitting} disabled={!disputeReason.trim()} fullWidth style={styles.disputeSubmit} />
        <AppText variant="caption" color={colors.text.muted} center style={{ marginTop: spacing[2] }}>
          Un modérateur vous répond. Vous suivez l'avancée dans la commande.
        </AppText>
      </View>
    </BottomSheet>
  );

  // Juste après la commande : maquette « Commande envoyée », une seule fois.
  if (!isSeller && !isExpress && justOrdered === '1' && !sentSeen && !isClosed && !isDelivered) {
    return (
      <OrderSentView
        order={order}
        groupOrders={(groupedRun as any)?.orders ?? null}
        onTrack={() => setSentSeen(true)}
        onContinue={() => router.replace('/(tabs)' as any)}
      />
    );
  }

  // Acheteur, commande en cours : nouveau suivi (carte + feuille).
  if (isSeller && !isExpress && !isDelivered && !isClosed) {
    return (
      <>
        <SellerOrderView
          order={order}
          driver={driver as any}
          pickupOtp={pickupOtp}
          isSellerActing={isSellerActing}
          enteredPickupOtp={enteredPickupOtp}
          onPickupOtpChange={setEnteredPickupOtp}
          onBack={() => router.back()}
          onConfirmAvailability={handleConfirmAvailability}
          onCancelUnavailable={handleCancelUnavailable}
          onDispatchCod={handleDispatchCod}
          onConfirmCodHandover={handleConfirmCodHandover}
          onCompletePickup={handleCompletePickup}
          onOpenCodRefusal={() => setIsCodRefusalOpen(true)}
        >
          <OrderItemsListCard orderItems={(order as any).order_items} />
        </SellerOrderView>
        <CodRefusalSellerModal visible={isCodRefusalOpen} onClose={() => setIsCodRefusalOpen(false)} onSubmit={handleSellerCodRefusal} loading={isReportingRefusal} />
      </>
    );
  }

  // Acheteur, commande livrée : maquette « Colis livré » (note + racheter).
  if (!isSeller && !isExpress && isDelivered) {
    return (
      <>
        <BuyerDeliveredView
          order={order}
          onBack={() => router.back()}
          onReportProblem={order.status === 'delivered' && assignment?.status !== 'disputed' ? () => setIsDisputeOpen(true) : undefined}
        >
          <OrderItemsListCard orderItems={(order as any).order_items} />
        </BuyerDeliveredView>
        {disputeSheet}
      </>
    );
  }

  if (!isSeller && !isExpress && !isDelivered && !isClosed) {
    return (
      <>
        <BuyerTrackingView
          order={order}
          grouped={groupedRun ?? null}
          onBack={() => router.back()}
          onCancel={canCancel ? handleCancelOrder : undefined}
          onReportProblem={() => setIsDisputeOpen(true)}
        >
          <OrderItemsListCard orderItems={(order as any).order_items} />
        </BuyerTrackingView>
        {disputeSheet}
        {cancelSheet}
      </>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: screenTop }]}>
        <AppPressable onPress={() => router.back()} rippleBorderless style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={styles.headerThumb} contentFit="cover" transition={200} />
        ) : (
          <View style={[styles.headerThumb, styles.headerThumbFallback]}>
            <Package size={18} color={colors.grey[400]} />
          </View>
        )}
        <View style={styles.headerInfo}>
          <AppText variant="bodyStrong" numberOfLines={1}>{listing?.title || 'Commande DaloaMarket'}</AppText>
          <AppText variant="caption" color={colors.text.muted}>#{order.id.slice(0, 8).toUpperCase()} · {formatDate(order.created_at, true)}</AppText>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {justOrdered === '1' && !isSeller && <JustOrderedBanner />}
        <OrderStatusHero order={order} steps={steps} isSeller={isSeller} userId={user?.id} driverPhone={driver?.phone} groupedRun={groupedRun} />
        <OrderItemsListCard orderItems={(order as any).order_items} />

        {isSeller && (
          <OrderSellerActionCards
            order={order}
            isSellerActing={isSellerActing}
            enteredPickupOtp={enteredPickupOtp}
            onPickupOtpChange={setEnteredPickupOtp}
            onConfirmAvailability={handleConfirmAvailability}
            onCancelUnavailable={handleCancelUnavailable}
            onDispatchCod={handleDispatchCod}
            onConfirmCodHandover={handleConfirmCodHandover}
            onCompletePickup={handleCompletePickup}
            onOpenCodRefusal={() => setIsCodRefusalOpen(true)}
          />
        )}

        {(isSeller || isExpress) && pickupOtp && (assignment?.pickup_confirmed_by_seller || ['awaiting_pickup', 'accepted', 'picked_up'].includes(assignment?.status ?? '')) && (
          <DeliveryCodeCard
            code={pickupOtp}
            type="pickup"
            orderRef={order.id}
            title={isExpress ? 'Code de ramassage (Expéditeur)' : 'Code de ramassage (Vendeur)'}
            subtitle={isExpress ? "Donnez ce code au livreur pour confirmer l'enlèvement du colis." : "Le livreur scanne ce QR code pour confirmer qu'il prend en charge votre colis."}
            style={styles.codeCard}
          />
        )}

        {((!isSeller && order.payment_method === 'online') || isExpress) && deliveryOtp && order.status !== 'delivered' && order.status !== 'cancelled' && (
          <DeliveryCodeCard
            code={deliveryOtp}
            type="delivery"
            orderRef={order.id}
            title={isExpress ? 'Code de remise (Destinataire)' : isPickup ? 'Votre code de retrait' : 'Votre code de remise'}
            subtitle={isExpress ? 'Le destinataire donne ce code au coursier lors de la livraison.' : isPickup ? 'Donnez ce code au vendeur UNIQUEMENT après avoir vérifié votre article.' : 'Donnez ce code au livreur UNIQUEMENT après avoir inspecté votre colis.'}
            style={styles.codeCard}
          />
        )}

        <OrderTrackingSections
          order={order}
          steps={steps}
          isSeller={isSeller}
          isDelivered={isDelivered}
          isClosed={isClosed}
          showJourney={showJourney}
          onToggleJourney={() => setShowJourney((v) => !v)}
          amountLabel={amountLabel}
          groupedRun={groupedRun}
        />

        {canCancel && (
            <AppPressable onPress={handleCancelOrder} disabled={isSubmitting} style={styles.cancelOrderBtn} accessibilityLabel="Annuler la commande">
              <AppText variant="body" color={colors.status.errorDark} style={styles.cancelOrderText}>Annuler ma commande</AppText>
            </AppPressable>
          )}

        {!['cancelled', 'completed', 'disputed'].includes(order.status) && assignment?.status !== 'disputed' && (
          <AppPressable onPress={() => setIsDisputeOpen(true)} style={styles.disputeBtn}>
            <AlertTriangle size={15} color={colors.status.error} />
            <AppText variant="caption" color={colors.status.error}>Un problème avec la commande ?</AppText>
          </AppPressable>
        )}

        <View style={{ height: Math.max(insets.bottom, spacing[6]) }} />
      </ScrollView>

      {disputeSheet}
      {cancelSheet}

      <CodRefusalSellerModal visible={isCodRefusalOpen} onClose={() => setIsCodRefusalOpen(false)} onSubmit={handleSellerCodRefusal} loading={isReportingRefusal} />
    </View>
  );
}
