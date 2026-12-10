import { useState } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Haptics } from '@daloa/utils';
import { ordersService, paymentService, analyticsService, QUOTE_RETRY_REASONS, ServerQuote } from '@daloa/api';
import { PaymentMode, MobileMoneyOperator } from './PaymentMethodSelector';
import { resolveBuyerPoint } from '@daloa/utils';
import { showAlert } from '@daloa/ui';
import { openPaymentGateway } from '../../lib/openPaymentGateway';

interface UseCheckoutOrderParams {
  user: any;
  profile: any;
  listingId?: string;
  variantId?: string;
  variant?: any;
  quantity: number;
  listing?: any;
  activePrice: number;
  breakdown: { totalAmount: number };
  daloaCashDiscount?: number;
  /** Distance routière mesurée à l'écran, transmise telle quelle à la base qui
   *  la valide avant de facturer (elle ne la recalcule pas : une fonction SQL
   *  ne peut pas appeler Mapbox). */
  distanceKm: number;
  isCartMode: boolean;
  cartItems: any[];
  clearCart: () => void;
  deliveryMode: 'delivery' | 'pickup';
  deliveryDistrict: string;
  deliveryCoords: { latitude: number; longitude: number } | null;
  deliveryAddress: string;
  buyerPhone: string;
  paymentMode: PaymentMode;
  operator: MobileMoneyOperator;
  onlineDisabled: boolean;
  paymentConfigNotice?: string;
  /** Devis serveur affiché : c'est lui qui est facturé. */
  quote?: ServerQuote | null;
  /** Le devis n'est plus valable (expiré, déjà utilisé, article modifié) : le redemander. */
  onQuoteInvalid?: () => void;
  /** « Offrir » : destinataire du cadeau, envoyé au serveur avec le paiement. */
  gift?: { recipient_name: string; recipient_phone: string; message?: string } | null;
}

export function useCheckoutOrder(params: UseCheckoutOrderParams) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const submitOrder = async () => {
    if (!params.user) {
      router.push('/auth/login' as any);
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg(null);

      // Compte test Google Store / Testeurs : simulation client sans écriture en base
      const isTestUser = Boolean(
        params.profile?.is_test_user ||
        params.profile?.is_test_users ||
        params.user?.is_test_user ||
        params.user?.is_test_users ||
        params.user?.email?.toLowerCase().includes('google-play-test') ||
        params.user?.email?.toLowerCase().includes('test-store')
      );

      if (isTestUser) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        Haptics.success();
        params.clearCart();
        showAlert(
          'Commande confirmée',
          params.deliveryMode === 'pickup'
            ? 'Votre réservation en boutique a bien été prise en compte.'
            : 'Votre commande a bien été enregistrée pour livraison.',
          [
            {
              text: 'OK',
              onPress: () => router.replace('/(tabs)/orders' as any),
            },
          ]
        );
        setIsSubmitting(false);
        return;
      }

      if (params.gift && (params.paymentMode !== 'online' || params.onlineDisabled)) {
        setErrorMsg('Un cadeau se paie par Mobile Money, qui est indisponible pour le moment. Réessayez un peu plus tard.');
        setIsSubmitting(false);
        return;
      }

      if (params.onlineDisabled && params.paymentMode === 'online') {
        setErrorMsg(
          params.paymentConfigNotice ||
            'Le paiement en ligne est momentanément indisponible. Veuillez choisir le paiement à la livraison.'
        );
        setIsSubmitting(false);
        return;
      }

      const isDigital = !params.isCartMode && params.listing?.category === 'digital';
      const fullAddress = isDigital
        ? 'Envoi numérique direct en privé (Messagerie / WhatsApp)'
        : params.deliveryMode === 'delivery'
          ? params.deliveryAddress.trim()
          : 'Retrait direct en boutique';

      const resolvedDeliveryPoint = resolveBuyerPoint(
        params.deliveryCoords,
        params.deliveryDistrict
      );
      const deliveryLat = params.deliveryMode === 'delivery' ? resolvedDeliveryPoint.latitude : undefined;
      const deliveryLng = params.deliveryMode === 'delivery' ? resolvedDeliveryPoint.longitude : undefined;

      // ══ 1. MODE PANIER (multi-articles / multi-vendeurs) ══
      if (params.isCartMode) {
        if (params.paymentMode === 'online') {
          const orderInputs = params.cartItems.map((ci) => ({
            buyer_id: params.user.id,
            listing_id: ci.listing.id,
            variant_id: ci.variant?.id || undefined,
            quantity: ci.quantity,
            delivery_address: fullAddress,
            delivery_lat: deliveryLat,
            delivery_lng: deliveryLng,
            delivery_mode: params.deliveryMode,
          }));

          const discountedAmount = Math.max(
            0,
            (params.quote?.totalAmount ?? params.breakdown.totalAmount) - (params.daloaCashDiscount ?? 0)
          );
          const result = await paymentService.initiatePayment({
            type: 'order',
            amount: discountedAmount,
            quoteId: params.quote?.id,
            userId: params.user.id,
            customerName: params.profile?.full_name || 'Client DaloaMarket',
            customerPhone: params.buyerPhone.trim(),
            orderInput: orderInputs[0],
            orderInputs,
          } as any);

          if (!result.paymentUrl) throw new Error('Lien de paiement indisponible. Réessayez.');

          Haptics.success();
          if (Platform.OS === 'web') {
            await openPaymentGateway(result.paymentUrl);
            return;
          }

          // Redirection fluide vers l'écran de chargement dédié.
          // Le panier sera vidé par PaymentSuccessScreen dès confirmation du paiement.
          if (result.transactionId) {
            router.replace(`/payment/success?transactionId=${encodeURIComponent(result.transactionId)}&fromCart=1` as any);
          }
          await openPaymentGateway(result.paymentUrl);
          return;
        }

        // COD / espèces : commandes groupées par vendeur
        // Le web ecrit et lit `cash_at_shop`. Ecrire `cash` rendait la commande
        // orpheline cote vendeur web : aucune branche ne matchait, donc aucun bouton.
        const codMethod = params.paymentMode === 'cod' ? 'cod' : 'cash_at_shop';
        // La distance mesurée l'a été depuis le vendeur du premier article :
        // on ne l'attribue qu'à lui. La base estimera elle-même pour les autres
        // vendeurs plutôt que de leur appliquer une mesure qui n'est pas la leur.
        const measuredSellerId =
          params.cartItems[0]?.listing?.user_id || params.cartItems[0]?.listing?.seller?.id;
        const roadKmBySeller =
          measuredSellerId && params.distanceKm > 0
            ? { [measuredSellerId]: params.distanceKm }
            : {};

        const firstOrderId = await ordersService.createCartOrders(params.user.id, params.cartItems, {
          deliveryMode: params.deliveryMode,
          paymentMethod: codMethod,
          fullAddress,
          deliveryLat,
          deliveryLng,
          deliveryDistrict: params.deliveryDistrict,
          roadKmBySeller,
          quoteId: params.quote?.id,
        });

        Haptics.success();
        const targetPath = firstOrderId ? `/order/${firstOrderId}?justOrdered=1` : '/(tabs)/orders';
        router.replace(targetPath as any);
        setTimeout(() => {
          params.clearCart();
        }, 400);
        return;
      }

      // ══ 2. COMMANDE DIRECTE (un seul article) ══
      if (params.paymentMode === 'online') {
        const discountedAmount = Math.max(
          0,
          (params.quote?.totalAmount ?? params.breakdown.totalAmount) - (params.daloaCashDiscount ?? 0)
        );
        const result = await paymentService.initiatePayment({
          type: 'order',
          amount: discountedAmount,
          quoteId: params.quote?.id,
          userId: params.user.id,
          customerName: params.profile?.full_name || 'Client DaloaMarket',
          customerPhone: params.buyerPhone.trim() || params.profile?.phone || '',
          ...(params.gift ? { gift: params.gift } : {}),
          orderInput: {
            buyer_id: params.user.id,
            listing_id: params.listingId,
            variant_id: params.variantId || undefined,
            quantity: params.quantity,
            delivery_address: fullAddress,
            delivery_lat: deliveryLat,
            delivery_lng: deliveryLng,
            delivery_mode: params.deliveryMode,
          },
        });

        if (!result.paymentUrl) throw new Error('Lien de paiement indisponible. Réessayez.');

        analyticsService.logEvent({
          eventName: 'purchase',
          userId: params.user.id,
          listingId: params.listingId,
          props: {
            category: params.listing?.category,
            amount: discountedAmount,
            quantity: params.quantity,
            payment_method: params.operator,
            transactionId: result.transactionId,
          },
        });

        Haptics.success();
        if (Platform.OS === 'web') {
          await openPaymentGateway(result.paymentUrl);
          return;
        }

        if (result.transactionId) {
          router.replace(`/payment/success?transactionId=${encodeURIComponent(result.transactionId)}&fromCart=0` as any);
        }
        await openPaymentGateway(result.paymentUrl);
        return;
      }

      // ══ 3. COD / Retrait boutique (aucun paiement en ligne) ══
      const effectivePaymentMethod = params.paymentMode === 'cod' ? 'cod' : 'cash_at_shop';
      const order = await ordersService.createOrder(params.user.id, {
        listing_id: params.listingId!,
        variant_id: params.variantId || null,
        variant_label: params.variant?.label || null,
        quantity: params.quantity,
        delivery_mode: params.deliveryMode,
        payment_method: effectivePaymentMethod as any,
        delivery_address: fullAddress,
        delivery_district: params.deliveryDistrict,
        delivery_lat: deliveryLat,
        delivery_lng: deliveryLng,
        buyer_phone: params.buyerPhone.trim(),
      }, params.distanceKm, params.quote?.id);

      analyticsService.logEvent({
        eventName: 'purchase',
        userId: params.user.id,
        listingId: params.listingId,
        props: {
          orderId: order.id,
          category: params.listing?.category,
          amount: params.breakdown.totalAmount,
          quantity: params.quantity,
          payment_method: effectivePaymentMethod,
        },
      });

      Haptics.success();
      router.replace(`/order/${order.id}?justOrdered=1` as any);
    } catch (err: any) {
      let msg = err?.message || 'Échec de la commande. Veuillez réessayer.';
      // Devis périmé ou modifié : on en redemande un, l'acheteur revoit le prix
      // avant de valider. Rien n'a été débité.
      if (err?.reason && QUOTE_RETRY_REASONS.includes(err.reason)) {
        params.onQuoteInvalid?.();
        setErrorMsg(msg);
        return;
      }
      if (msg.includes('insufficient_stock') || msg.includes('stock')) {
        msg = 'Le stock pour cet article est insuffisant pour valider votre commande.';
      } else if (msg.includes('network') || msg.includes('Failed to fetch')) {
        msg = 'Problème de connexion réseau. Veuillez vérifier votre connexion et réessayer.';
      }
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    isSubmitting,
    errorMsg,
    setErrorMsg,
    submitOrder,
  };
}
