import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  Modal,
  Animated,
  Pressable,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Plus, Minus, ShoppingCart, Check, BellPlus } from 'lucide-react-native';
import { AppText, AppPressable, colors, spacing, useAccent } from '@daloa/ui';
import { formatFCFA, Haptics } from '@daloa/utils';
import { ListingVariant } from '@daloa/types';
import { variantPickerStyles as styles } from './variantPickerStyles';
import { useRouter } from 'expo-router';
import { useStockWaitlist } from '@daloa/api';
import { useAuth } from '../../context/AuthContext';

const FALLBACK =
  'https://images.pexels.com/photos/4386321/pexels-photo-4386321.jpeg?auto=compress&cs=tinysrgb&w=120';

export interface VariantSelection {
  variant: ListingVariant;
  quantity: number;
}

interface VariantPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  variants: ListingVariant[];
  listingTitle: string;
  listingPhoto?: string;
  basePrice: number;
  /** Mode du sélecteur : ajout panier ou achat direct */
  intent?: 'cart' | 'buyNow';
  /** Pour « Me prévenir » sur une option épuisée. */
  listingId?: string;
  /** Quantités déjà au panier pour pré-remplissage { variantId: qty } */
  initialQuantities?: Record<string, number>;
  /** Sélection multi-options avec quantités individuelles */
  onConfirmQuantities: (selections: VariantSelection[]) => void;
  /** Compatibilité ascendante : sélection d'une seule variante */
  onConfirm?: (variant: ListingVariant) => void;
}

export const VariantPickerSheet: React.FC<VariantPickerSheetProps> = ({
  visible,
  onClose,
  variants,
  listingTitle,
  listingPhoto,
  basePrice,
  intent = 'cart',
  initialQuantities,
  onConfirmQuantities,
  onConfirm,
  listingId,
}) => {
  const router = useRouter();
  const { user } = useAuth();
  const waitlist = useStockWaitlist(user?.id, listingId);
  const isBuyNow = intent === 'buyNow';
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const slideY = useRef(new Animated.Value(600)).current;

  // Dictionnaire { variantId: quantité choisie }
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const hasInitialInCart = Boolean(
    initialQuantities && Object.values(initialQuantities).some((q) => q > 0)
  );

  useEffect(() => {
    if (visible) {
      if (initialQuantities && Object.keys(initialQuantities).length > 0) {
        setQuantities({ ...initialQuantities });
      } else {
        const initial: Record<string, number> = {};
        const firstInStock = variants.find((v) => (v.stock ?? 1) > 0);
        if (firstInStock?.id) {
          initial[firstInStock.id] = 1;
        }
        setQuantities(initial);
      }

      Animated.spring(slideY, {
        toValue: 0,
        damping: 24,
        stiffness: 220,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    } else {
      Animated.timing(slideY, {
        toValue: 600,
        duration: 200,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
  }, [visible, variants, initialQuantities]);

  const handleIncrement = (variantId: string, maxStock: number) => {
    const current = quantities[variantId] || 0;
    if (current >= maxStock) return;
    Haptics.selection();
    setQuantities((prev) => ({ ...prev, [variantId]: current + 1 }));
  };

  const handleDecrement = (variantId: string) => {
    const current = quantities[variantId] || 0;
    if (current <= 0) return;
    Haptics.selection();
    setQuantities((prev) => {
      const next = { ...prev };
      if (current === 1) delete next[variantId];
      else next[variantId] = current - 1;
      return next;
    });
  };

  const summary = useMemo(() => {
    let totalQty = 0;
    let totalPrice = 0;
    const selectedList: VariantSelection[] = [];

    variants.forEach((v) => {
      const q = v.id ? quantities[v.id] || 0 : 0;
      if (q > 0) {
        totalQty += q;
        totalPrice += q * (v.price ?? basePrice);
        selectedList.push({ variant: v, quantity: q });
      }
    });

    return { totalQty, totalPrice, selectedList };
  }, [variants, quantities, basePrice]);

  const handleConfirm = () => {
    if (summary.totalQty === 0 && (isBuyNow || !hasInitialInCart)) return;
    Haptics.success();
    if (onConfirmQuantities) {
      onConfirmQuantities(summary.selectedList);
    } else if (onConfirm && summary.selectedList[0]) {
      onConfirm(summary.selectedList[0].variant);
    }
    onClose();
  };

  // « 40 épuisée. Il reste 2 en 42. » : ce qui manque et ce qui part bientôt.
  const soldOut = variants.filter((v) => (v.stock ?? 1) <= 0);
  const lowest = variants
    .filter((v) => (v.stock ?? 1) > 0 && (v.stock ?? 99) <= 3)
    .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0))[0];
  const stockHint = [
    soldOut.length === 1 ? `${soldOut[0].label} épuisé.` : soldOut.length > 1 ? `${soldOut.length} options épuisées.` : null,
    lowest ? `Il en reste ${lowest.stock} en ${lowest.label}.` : null,
  ].filter(Boolean).join(' ');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} />

      <Animated.View
        style={[
          styles.sheet,
          {
            paddingBottom: Math.max(insets.bottom, spacing[4]),
            transform: [{ translateY: slideY }],
          },
        ]}
      >
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleWrap}>
            <AppText variant="title" style={styles.sheetTitle}>Choisir une option</AppText>
          </View>
          <AppPressable onPress={onClose} rippleBorderless style={styles.closeBtn} accessibilityLabel="Fermer">
            <X size={18} color={colors.text.muted} />
          </AppPressable>
        </View>

        {/* Aperçu produit */}
        <View style={styles.productPreview}>
          <Image
            source={{ uri: listingPhoto || FALLBACK }}
            style={styles.previewImg}
            resizeMode="cover"
          />
          <View style={styles.previewInfo}>
            <AppText variant="bodyStrong" numberOfLines={2} color={colors.text.body}>
              {listingTitle}
            </AppText>
            <AppText variant="bodyStrong" style={styles.startingPrice}>
              {variants.some((v) => v.price != null && v.price !== basePrice) ? `Dès ${formatFCFA(basePrice)}` : formatFCFA(basePrice)}
            </AppText>
          </View>
        </View>

        {stockHint ? (
          <View style={styles.stockHint}>
            <AppText variant="caption" color={colors.status.warningDark}>{stockHint}</AppText>
          </View>
        ) : null}

        <View style={styles.divider} />

        {/* Liste des variantes avec ajustement de quantité par ligne */}
        <ScrollView
          style={styles.variantList}
          contentContainerStyle={styles.variantListContent}
          showsVerticalScrollIndicator={false}
        >
          {variants.map((v) => {
            const vId = v.id || '';
            const qty = quantities[vId] || 0;
            const maxStock = v.stock ?? 1;
            const outOfStock = maxStock <= 0;
            const unitPrice = v.price ?? basePrice;
            const isSelected = qty > 0;

            return (
              <View
                key={vId}
                style={[
                  styles.variantRow,
                  isSelected && { borderColor: accent[300], backgroundColor: accent[50] },
                  outOfStock && styles.variantRowDisabled,
                ]}
              >
                {/* Infos Variante */}
                <View style={styles.variantMeta}>
                  <View style={styles.variantTitleRow}>
                    <AppText
                      variant="bodyStrong"
                      color={outOfStock ? colors.text.subtle : isSelected ? accent[900] ?? accent[700] : colors.text.body}
                      style={outOfStock && { textDecorationLine: 'line-through' }}
                    >
                      {v.label}
                    </AppText>
                    {isSelected && (
                      <View style={[styles.selectedCheck, { backgroundColor: accent.DEFAULT }]}>
                        <Check size={10} color={colors.text.inverse} strokeWidth={2.5} />
                      </View>
                    )}
                  </View>

                  <View style={styles.variantSubRow}>
                    <AppText variant="caption" color={accent[700]} style={styles.priceTag}>
                      {formatFCFA(unitPrice)} / unité
                    </AppText>
                    <AppText
                      variant="caption"
                      color={outOfStock ? colors.status.error : colors.text.subtle}
                    >
                      {outOfStock ? 'Épuisé' : `${maxStock} dispo`}
                    </AppText>
                  </View>
                </View>

                {/* Stepper de quantité dédié à cette option */}
                {!outOfStock ? (
                  <View style={[styles.stepperWrap, isSelected && { borderColor: accent[200] }]}>
                    <AppPressable
                      haptic="light"
                      rippleBorderless
                      disabled={qty <= 0}
                      onPress={() => handleDecrement(vId)}
                      style={[styles.stepBtn, qty <= 0 && styles.stepBtnDisabled]}
                      accessibilityLabel={`Diminuer ${v.label}`}
                    >
                      <Minus size={14} color={qty > 0 ? accent.DEFAULT : colors.text.subtle} strokeWidth={2.5} />
                    </AppPressable>

                    <View style={styles.qtyBox}>
                      <AppText
                        variant="bodyStrong"
                        color={qty > 0 ? accent[800] ?? colors.text.body : colors.text.subtle}
                        style={styles.qtyText}
                      >
                        {qty}
                      </AppText>
                    </View>

                    <AppPressable
                      haptic="light"
                      rippleBorderless
                      disabled={qty >= maxStock}
                      onPress={() => handleIncrement(vId, maxStock)}
                      style={[styles.stepBtn, qty >= maxStock && styles.stepBtnDisabled]}
                      accessibilityLabel={`Augmenter ${v.label}`}
                    >
                      <Plus size={14} color={qty < maxStock ? accent.DEFAULT : colors.text.subtle} strokeWidth={2.5} />
                    </AppPressable>
                  </View>
                ) : (
                  listingId ? (
                    (() => {
                      const key = v.id ?? String(variants.indexOf(v));
                      const on = waitlist.waiting.includes(key);
                      return (
                        <AppPressable
                          onPress={() => {
                            if (!user) {
                              onClose();
                              router.push({ pathname: '/auth/login', params: { returnTo: `/listing/${listingId}` } } as any);
                              return;
                            }
                            waitlist.toggle.mutate({ variantKey: key, label: v.label, on: !on });
                          }}
                          style={[styles.outBadge, styles.notifyBtn, on && styles.notifyBtnOn]}
                          accessibilityLabel={on ? `Ne plus être prévenu pour ${v.label}` : `Me prévenir du retour de ${v.label}`}
                        >
                          {on ? <Check size={14} color={colors.status.successDark} /> : <BellPlus size={14} color={accent[700]} />}
                          <AppText variant="caption" color={on ? colors.status.successDark : accent[700]}>
                            {on ? 'Prévenu' : 'Me prévenir'}
                          </AppText>
                        </AppPressable>
                      );
                    })()
                  ) : (
                    <View style={styles.outBadge}>
                      <AppText variant="caption" color={colors.text.subtle}>
                        Indisponible
                      </AppText>
                    </View>
                  )
                )}
              </View>
            );
          })}
        </ScrollView>

        {/* Barre CTA récapitulative dynamique */}
        <View style={styles.ctaWrap}>
          <AppPressable
            haptic="success"
            onPress={handleConfirm}
            disabled={isBuyNow ? summary.totalQty === 0 : summary.totalQty === 0 && !hasInitialInCart}
            rippleColor="rgba(255,255,255,0.24)"
            style={[
              styles.ctaBtn,
              summary.totalQty > 0
                ? { backgroundColor: accent.DEFAULT }
                : !isBuyNow && hasInitialInCart
                ? { backgroundColor: colors.status.error }
                : { backgroundColor: colors.grey[300] },
            ]}
            accessibilityLabel={
              summary.totalQty > 0
                ? isBuyNow
                  ? 'Passer à la commande'
                  : 'Valider les options'
                : 'Retirer du panier'
            }
          >
            {summary.totalQty > 0 ? (
              <>
                <ShoppingCart size={18} color={colors.text.inverse} strokeWidth={2} />
                <AppText variant="label" color={colors.text.inverse} style={styles.ctaText}>
                  {isBuyNow
                    ? `Commander · ${formatFCFA(summary.totalPrice)}`
                    : hasInitialInCart
                    ? `Enregistrer · ${formatFCFA(summary.totalPrice)}`
                    : summary.totalQty === 1
                    ? `Ajouter au panier · ${formatFCFA(summary.totalPrice)}`
                    : `Ajouter ${summary.totalQty} articles · ${formatFCFA(summary.totalPrice)}`}
                </AppText>
              </>
            ) : !isBuyNow && hasInitialInCart ? (
              <AppText variant="label" color={colors.text.inverse} style={styles.ctaText}>
                Retirer du panier (0 sélectionné)
              </AppText>
            ) : (
              <AppText variant="label" color={colors.text.subtle} style={styles.ctaText}>
                Choisissez une option
              </AppText>
            )}
          </AppPressable>
        </View>
      </Animated.View>
    </Modal>
  );
};

export default VariantPickerSheet;
