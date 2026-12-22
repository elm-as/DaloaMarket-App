import React, { useState, useMemo, useEffect, useRef } from 'react';
import { View, ScrollView, StyleSheet, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useListingDetail, useSimilarListings, useReviews, analyticsService, listingsService } from '@daloa/api';
import { findSimilar } from '../../src/lib/recommendationEngine';
import { useCart } from '../../src/context/CartContext';
import { useFavorites } from '../../src/context/FavoritesContext';
import { useAuth } from '../../src/context/AuthContext';
import { userBehaviorService } from '../../src/services/userBehaviorService';
import { ListingVariant } from '@daloa/types';
import { colors, radii, spacing, Skeleton, ListingCard, AppText, AppPressable, useAccent, useResponsive, typography, showAlert } from '@daloa/ui';
import { Gift, Tag, MapPin, Truck, Check, Home, ChevronLeft } from 'lucide-react-native';
import { formatFCFA, formatRelativeTime, Haptics, getListingPriceRange, getUnavailabilityReason, buildListingShareUrl, resolveSellerPoint, resolveBuyerPoint, straightDistanceKm } from '@daloa/utils';
import { calculateDeliveryFee, DELIVERY_DISTANCE_RULE } from '@daloa/config';
import { usePreferredDistrict } from '../../src/components/system/WelcomeSheet';
import { useStockWaitlist } from '@daloa/api';
import { ListingPhotosGallery } from '../../src/components/listing-detail/ListingPhotosGallery';
import { ListingSellerBox } from '../../src/components/listing-detail/ListingSellerBox';
import { ListingStickyFooter } from '../../src/components/listing-detail/ListingStickyFooter';
import { CartNotificationBanner } from '../../src/components/listing-detail/CartNotificationBanner';
import { ListingReviewsSection } from '../../src/components/listing-detail/ListingReviewsSection';
import { VariantPickerSheet } from '../../src/components/listing-detail/VariantPickerSheet';
import { OwnerActionSheet } from '../../src/components/listing-detail/OwnerActionSheet';
import { ListingPsychologicalSignals } from '../../src/components/listing-detail/ListingPsychologicalSignals';

// ─── helpers ────────────────────────────────────────────────────────────────

const CONDITION_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  new:      { label: 'Neuf',         color: colors.status.successDark, bg: colors.status.successLight },
  like_new: { label: 'Très bon état', color: colors.status.infoDark,   bg: colors.status.infoLight   },
  good:     { label: 'Bon état',      color: '#92400E',                  bg: '#FEF3C7'                 },
  used:     { label: 'Usagé',         color: colors.grey[600],           bg: colors.bg.subtle          },
};

function getCondition(raw: string | null | undefined) {
  return raw ? (CONDITION_LABELS[raw] ?? { label: raw, color: colors.grey[600], bg: colors.bg.subtle }) : null;
}

const FALLBACK_PHOTO =
  'https://images.pexels.com/photos/4386321/pexels-photo-4386321.jpeg?auto=compress&cs=tinysrgb&w=600';

const DESC_LIMIT = 220;

// ─── screen ─────────────────────────────────────────────────────────────────

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const accent = useAccent();
  const { addToCart, updateQuantity, removeFromCart, setListingVariants, items, itemCount } = useCart();
  const { isFavorited, toggleFavorite } = useFavorites();
  const { user, isAuthenticated, profile } = useAuth();
  const preferredDistrict = usePreferredDistrict();
  const restockWait = useStockWaitlist(user?.id, typeof id === 'string' ? id : undefined);
  const { width: screenWidth } = useResponsive();

  const [selectedVariant, setSelectedVariant] = useState<ListingVariant | null>(null);
  const [descExpanded, setDescExpanded] = useState(false);
  const [showVariantPicker, setShowVariantPicker] = useState(false);
  const [pickerIntent, setPickerIntent] = useState<'cart' | 'buyNow'>('cart');
  const [showOwnerSheet, setShowOwnerSheet] = useState(false);
  const [showCartBanner, setShowCartBanner] = useState(false);

  const isFavorite = id ? isFavorited(id) : false;

  const { data: listing, isLoading, refetch } = useListingDetail(id);
  const { data: similarCandidates } = useSimilarListings(listing?.category, id);
  const { data: reviews = [] } = useReviews('seller', listing?.seller?.id);

  // Re-classement pertinent du pool de candidats (garde-fou cluster + diversité)
  const similarItems = useMemo(() => {
    if (!listing || !similarCandidates?.length) return [];
    return findSimilar(listing as any, similarCandidates as any, { limit: 6 });
  }, [listing, similarCandidates]);

  // Log comportemental On-Device ML & Analytics Supabase
  useEffect(() => {
    if (!listing?.id) return;

    userBehaviorService.trackInteraction(
      {
        type: 'view',
        listingId: listing.id,
        category: listing.category,
        price: listing.price,
        title: listing.title,
        district: listing.district,
      },
      user?.id
    );

    void analyticsService.incrementListingViews(listing.id, user?.id);
  }, [listing?.id, user?.id]);

  const variants = listing?.variants || [];
  const priceInfo = useMemo(
    () => (listing ? getListingPriceRange(listing.price, variants) : { min: 0, max: 0, hasRange: false, label: '' }),
    [listing?.price, variants]
  );

  const hasVariants = variants.length > 0;
  const listingCartItems = useMemo(
    () => (listing?.id ? items.filter((i) => i.listing.id === listing.id) : []),
    [items, listing?.id]
  );
  const totalListingCartQty = useMemo(
    () => listingCartItems.reduce((sum, i) => sum + i.quantity, 0),
    [listingCartItems]
  );

  const initialVariantQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    listingCartItems.forEach((i) => {
      if (i.variant?.id) {
        map[i.variant.id] = i.quantity;
      }
    });
    return map;
  }, [listingCartItems]);

  const scrollViewRef = useRef<ScrollView>(null);

  // Remonter en haut de page dès qu'on navigue vers une autre annonce
  useEffect(() => {
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  }, [id]);

  const handleBack = () => {
    Haptics.lightImpact();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)' as any);
    }
  };

  /**
   * Raccourci accueil : sert a sortir d'une chaine d'articles consultes a la
   * suite sans repasser par chacun d'eux.
   *
   * `replace` ne remplacerait que l'ecran courant et laisserait les articles
   * precedents dans la pile — le retour systeme les reparcourrait un a un,
   * exactement ce que ce bouton doit eviter. `dismissAll` depile jusqu'a la
   * racine. Le repli couvre l'arrivee directe par lien partage, ou il n'y a
   * rien a depiler.
   */
  const handleGoHome = () => {
    Haptics.lightImpact();
    if (router.canDismiss()) {
      router.dismissAll();
    } else {
      router.replace('/(tabs)' as any);
    }
  };

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum: number, r: any) => sum + r.rating, 0) / reviews.length
      : 0;

  // ── loading skeleton ──────────────────────────────────────────────────────
  if (isLoading || !listing) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.skeletonHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppPressable onPress={handleBack} rippleBorderless style={styles.iconBtn} accessibilityLabel="Retour">
              <ChevronLeft size={20} color={colors.text.body} />
            </AppPressable>
            <AppPressable onPress={handleGoHome} rippleBorderless style={styles.iconBtn} accessibilityLabel="Accueil">
              <Home size={17} color={colors.text.body} />
            </AppPressable>
          </View>
          <Skeleton width={140} height={18} borderRadius={6} />
          <View style={styles.iconBtn} />
        </View>
        <ScrollView contentContainerStyle={styles.skeletonScroll}>
          <Skeleton width="100%" height={320} borderRadius={0} />
          <View style={{ padding: spacing[4], gap: spacing[3] }}>
            <Skeleton width="40%" height={28} borderRadius={6} />
            <Skeleton width="75%" height={22} borderRadius={6} />
            <Skeleton width="60%" height={16} borderRadius={6} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const photos = listing.photos && listing.photos.length > 0 ? listing.photos : [FALLBACK_PHOTO];
  const seller = listing.seller;
  // Estimation affichée sur la fiche ; le prix exact est calculé au moment de commander.
  const buyerDistrict = profile?.district || preferredDistrict || null;
  const estimatedDeliveryFee = buyerDistrict
    ? calculateDeliveryFee(
        straightDistanceKm(resolveSellerPoint(listing), resolveBuyerPoint(null, buyerDistrict)) * DELIVERY_DISTANCE_RULE.roadFactor
      )
    : null;
  const isPro = Boolean(seller?.pro_until && new Date(seller.pro_until) > new Date());
  const activePrice = selectedVariant?.price ?? listing.price;
  const activePriceDisplay = selectedVariant
    ? formatFCFA(selectedVariant.price ?? listing.price)
    : priceInfo.label;

  const cartItemId = `${listing.id}_${selectedVariant?.id || 'base'}`;
  const cartItem = items.find((i) => i.id === cartItemId);
  const cartQty = cartItem?.quantity || 0;
  const isOwner = isAuthenticated && user?.id === seller?.id;
  const unavailableReason = isOwner ? null : getUnavailabilityReason(listing);

  const conditionInfo = getCondition(listing.condition);
  const hasDiscount = listing.original_price != null && listing.original_price > activePrice;
  const discountPct = hasDiscount && listing.original_price
    ? Math.round(((listing.original_price - activePrice) / listing.original_price) * 100)
    : 0;
  const descLong = (listing.description || '').length > DESC_LIMIT;

  // ── handlers ──────────────────────────────────────────────────────────────

  const handleShare = async () => {
    Haptics.lightImpact();
    const shareUrl = buildListingShareUrl(listing.id);
    await Share.share({
      title: listing.title,
      message: `${listing.title} à ${formatFCFA(activePrice)} sur DaloaMarket !\n${shareUrl}`,
    });
  };

  // Le bouton se contentait d'une vibration : aucun signalement n'arrivait à la
  // modération. Il écrit désormais dans `reports`, comme le site.
  const sendReport = async (reason: string) => {
    if (!listing || !user?.id) return;
    try {
      await listingsService.reportListing({
        listingId: listing.id,
        sellerId: listing.user_id || seller?.id || null,
        reporterId: user.id,
        reason,
      });
      Haptics.warning();
      showAlert('Signalement envoyé', "Merci. L'équipe DaloaMarket va examiner cette annonce.");
    } catch (err: any) {
      showAlert('Signalement impossible', err?.message || 'Réessayez dans un instant.');
    }
  };

  const handleReport = () => {
    if (!isAuthenticated) {
      router.push('/auth/login' as any);
      return;
    }
    showAlert('Signaler l\'annonce', 'Quel est le problème avec cette annonce ?', [
      { text: 'Arnaque ou fraude', onPress: () => sendReport('Arnaque ou fraude') },
      { text: 'Article interdit', onPress: () => sendReport('Article interdit') },
      { text: 'Contenu inapproprié', onPress: () => sendReport('Contenu inapproprié') },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const handleToggleFavorite = () => {
    if (!id || !listing) return;
    toggleFavorite(id);
    if (!isFavorite) {
      userBehaviorService.trackInteraction(
        {
          type: 'favorite',
          listingId: listing.id,
          category: listing.category,
          price: listing.price,
          title: listing.title,
          district: listing.district,
        },
        user?.id
      );
    }
  };

  const openVariantPicker = (intent: 'cart' | 'buyNow') => {
    setPickerIntent(intent);
    setShowVariantPicker(true);
  };

  const handleAddToCart = () => {
    if (hasVariants) {
      openVariantPicker('cart');
      return;
    }
    Haptics.lightImpact();
    addToCart(listing, null, 1);
    setShowCartBanner(true);
    userBehaviorService.trackInteraction(
      {
        type: 'add_to_cart',
        listingId: listing.id,
        category: listing.category,
        price: listing.price,
        title: listing.title,
        district: listing.district,
      },
      user?.id
    );
  };

  const handleVariantsQuantitiesConfirm = (selections: { variant: ListingVariant; quantity: number }[]) => {
    const intent = pickerIntent;
    setShowVariantPicker(false);
    setPickerIntent('cart');

    if (intent === 'buyNow') {
      if (selections.length === 0) return;
      Haptics.success();
      if (selections.length === 1) {
        const chosen = selections[0];
        setSelectedVariant(chosen.variant);
        router.push({
          pathname: '/checkout' as any,
          params: {
            listingId: listing.id,
            variantId: chosen.variant.id,
            quantity: String(chosen.quantity),
          },
        });
        return;
      }
      setListingVariants(listing, selections);
      router.push({ pathname: '/checkout' as any, params: { cart: '1' } });
      return;
    }

    Haptics.success();
    setListingVariants(listing, selections);
    setSelectedVariant(selections.length === 1 ? selections[0].variant : null);
    setShowCartBanner(true);
    userBehaviorService.trackInteraction(
      {
        type: 'add_to_cart',
        listingId: listing.id,
        category: listing.category,
        price: listing.price,
        title: listing.title,
        district: listing.district,
      },
      user?.id
    );
  };

  const handleVariantConfirm = (variant: ListingVariant) => {
    setSelectedVariant(variant);
    setShowVariantPicker(false);
    Haptics.success();
    addToCart(listing, variant, 1);
    setShowCartBanner(true);
    userBehaviorService.trackInteraction(
      {
        type: 'add_to_cart',
        listingId: listing.id,
        category: listing.category,
        price: listing.price,
        title: listing.title,
        district: listing.district,
      },
      user?.id
    );
  };

  const handleBuyNow = () => {
    if (!isAuthenticated) {
      Haptics.warning();
      router.push('/auth/login' as any);
      return;
    }
    if (hasVariants) {
      if (listingCartItems.length === 1 && listingCartItems[0].variant?.id) {
        Haptics.success();
        router.push({
          pathname: '/checkout' as any,
          params: {
            listingId: listing.id,
            variantId: listingCartItems[0].variant.id,
            quantity: String(listingCartItems[0].quantity),
          },
        });
        return;
      }
      if (listingCartItems.length > 1) {
        Haptics.success();
        router.push({ pathname: '/checkout' as any, params: { cart: '1' } });
        return;
      }
      if (selectedVariant?.id) {
        Haptics.success();
        router.push({
          pathname: '/checkout' as any,
          params: {
            listingId: listing.id,
            variantId: selectedVariant.id,
            quantity: '1',
          },
        });
        return;
      }
      openVariantPicker('buyNow');
      return;
    }
    Haptics.success();
    router.push({
      pathname: '/checkout' as any,
      params: {
        listingId: listing.id,
        quantity: totalListingCartQty > 0 ? String(totalListingCartQty) : '1',
      },
    });
  };

  const handleMarkSold = () => {
    setShowOwnerSheet(true);
  };

  // ── render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView ref={scrollViewRef} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

        {/* ① Galerie avec nav flottante intégrée */}
        <ListingPhotosGallery
          photos={photos}
          screenWidth={screenWidth}
          isFavorite={isFavorite}
          onBack={handleBack}
          onGoHome={handleGoHome}
          onShare={handleShare}
          onToggleFavorite={handleToggleFavorite}
          onReport={handleReport}
          cartCount={itemCount}
          onOpenCart={() => router.push('/(tabs)/cart' as any)}
        />

        {/* ② Bloc info principal */}
        <View style={styles.detailsContainer}>

          {/* Prix + badge réduction */}
          <View style={styles.priceRow}>
            <AppText variant="h1" color={colors.text.DEFAULT} style={styles.priceText}>
              {activePriceDisplay}
            </AppText>
            {hasDiscount && listing.original_price && !priceInfo.hasRange && (
              <AppText variant="body" color={colors.text.subtle} style={styles.originalPrice}>
                {formatFCFA(listing.original_price)}
              </AppText>
            )}
            {hasDiscount && discountPct > 0 && (
              <View style={styles.discountBadge}>
                <Tag size={10} color={colors.text.inverse} />
                <AppText variant="overline" color={colors.text.inverse}>
                  -{discountPct}%
                </AppText>
              </View>
            )}
          </View>

          {/* Titre */}
          <AppText variant="title" style={styles.listingTitle}>
            {listing.title}
          </AppText>

          {/* Une ligne d'infos (maquette Produit) au lieu de pastilles */}
          <AppText variant="caption" color={colors.text.muted} style={styles.metaLine}>
            {[conditionInfo?.label, listing.district, listing.created_at ? `publié ${formatRelativeTime(listing.created_at).toLowerCase()}` : null]
              .filter(Boolean)
              .join(' · ')}
          </AppText>

          {/* Le vendeur, juste sous l'article : à qui j'achète ? */}
          <View style={styles.sellerTop}>
            <ListingSellerBox seller={seller} isPro={isPro} listing={listing} />
          </View>

          {/* Signaux psychologiques : FOMO, Confiance (Satisfait ou remboursé) & Livraison Express */}
          <ListingPsychologicalSignals
            listingId={listing.id}
            stock={selectedVariant?.stock ?? listing.stock ?? 1}
            currentPrice={activePrice}
            originalPrice={listing.original_price}
            buyerDistrict={buyerDistrict}
            estimatedDeliveryFee={estimatedDeliveryFee}
          />
 
          {/* Signalement article vendu / indisponible */}
          {unavailableReason ? (
            <View style={styles.unavailableBanner}>
              <View style={styles.unavailableBannerHeader}>
                <View style={[styles.unavailablePill, { backgroundColor: colors.status.warningDark }]}>
                  <AppText variant="overline" color={colors.text.inverse}>
                    {unavailableReason === 'sold' ? 'Vendu' : 'Épuisé'}
                  </AppText>
                </View>
                <AppText variant="bodyStrong" color={colors.text.body}>
                  {unavailableReason === 'sold'
                    ? 'Cet article a déjà été vendu'
                    : 'Article temporairement épuisé'}
                </AppText>
              </View>
              <AppText variant="caption" color={colors.text.muted}>
                {unavailableReason === 'sold'
                  ? "Cette annonce n'est plus disponible à l'achat sur le marché."
                  : 'Le vendeur est momentanément en rupture de stock sur cet article.'}
              </AppText>
              {unavailableReason !== 'sold' && !isOwner && (
                <AppPressable
                  haptic="medium"
                  onPress={() => {
                    if (!user) {
                      router.push({ pathname: '/auth/login', params: { returnTo: `/listing/${listing.id}` } } as any);
                      return;
                    }
                    restockWait.toggle.mutate({ variantKey: '', on: !restockWait.waiting.includes('') });
                  }}
                  style={[styles.bannerBrowseBtn, { backgroundColor: restockWait.waiting.includes('') ? colors.status.successLight : accent[50] }]}
                  accessibilityRole="button"
                  accessibilityLabel={restockWait.waiting.includes('') ? 'Ne plus être prévenu du retour' : 'Me prévenir du retour en stock'}
                >
                  <AppText variant="label" color={restockWait.waiting.includes('') ? colors.status.successDark : accent[700]}>
                    {restockWait.waiting.includes('') ? 'On vous prévient dès le retour' : 'Me prévenir du retour'}
                  </AppText>
                </AppPressable>
              )}
              <AppPressable
                haptic="medium"
                onPress={handleGoHome}
                style={[styles.bannerBrowseBtn, { backgroundColor: accent.DEFAULT }]}
                accessibilityRole="button"
                accessibilityLabel="Voir les autres articles du marché"
              >
                <AppText variant="label" color={colors.text.inverse}>
                  Voir les autres articles
                </AppText>
              </AppPressable>
            </View>
          ) : null}

          {/* Variantes — signal visuel si options dispo */}
          {hasVariants && (
            <AppPressable
              haptic="selection"
              onPress={() => setShowVariantPicker(true)}
              style={[
                styles.variantBanner,
                {
                  borderColor: totalListingCartQty > 0 ? accent[300] : accent[200],
                  backgroundColor: totalListingCartQty > 0 ? accent[50] : colors.bg.surface,
                },
              ]}
              accessibilityLabel="Choisir ou modifier les options"
            >
              <View style={styles.variantBannerLeft}>
                <View style={styles.variantTitleRow}>
                  {totalListingCartQty > 0 && (
                    <Check size={14} color={accent[700]} strokeWidth={2.5} />
                  )}
                  <AppText variant="label" color={accent[700]}>
                    {totalListingCartQty > 0
                      ? `${totalListingCartQty} au panier`
                      : selectedVariant
                      ? `Option : ${selectedVariant.label}`
                      : 'Choisir une option'}
                  </AppText>
                </View>
                {totalListingCartQty > 0 ? (
                  <AppText variant="caption" color={colors.text.subtle} numberOfLines={1}>
                    {listingCartItems.map((i) => `${i.quantity}x ${i.variant?.label || 'Option'}`).join(' · ')}
                  </AppText>
                ) : selectedVariant?.price != null ? (
                  <AppText variant="caption" color={accent[600]}>
                    {formatFCFA(selectedVariant.price)}
                  </AppText>
                ) : (
                  <AppText variant="caption" color={accent[500] ?? accent[600]}>
                    {variants.length} option{variants.length > 1 ? 's' : ''} disponible{variants.length > 1 ? 's' : ''}
                  </AppText>
                )}
              </View>
              <View style={[styles.variantBannerBadge, { backgroundColor: accent.DEFAULT }]}>
                <AppText variant="overline" color={colors.text.inverse}>
                  {totalListingCartQty > 0 || selectedVariant ? 'Modifier' : 'Choisir'}
                </AppText>
              </View>
            </AppPressable>
          )}

          {/* « Offrir » : payé par Mobile Money, livré à quelqu'un d'autre. Lien secondaire. */}
          {!isOwner && !unavailableReason && listing.category !== 'digital' && (listing as any).accepts_delivery !== false && (
            <AppPressable
              onPress={() => {
                if (!isAuthenticated) {
                  router.push('/auth/login' as any);
                  return;
                }
                router.push({
                  pathname: '/checkout' as any,
                  params: { listingId: listing.id, cadeau: '1', ...(selectedVariant?.id ? { variantId: selectedVariant.id } : {}) },
                });
              }}
              style={styles.giftLink}
              accessibilityLabel="Offrir cet article à quelqu'un"
            >
              <Gift size={16} color={accent[700]} />
              <AppText variant="label" color={accent[700]}>Offrir à quelqu’un</AppText>
            </AppPressable>
          )}

          {/* Description avec collapse */}
          {listing.description ? (
            <View style={styles.sectionCard}>
              <AppText variant="overline" color={colors.text.muted} style={styles.overline}>
                Description de l'article
              </AppText>
              <AppText variant="body" color={colors.grey[600]}>
                {descExpanded || !descLong
                  ? listing.description
                  : `${listing.description.slice(0, DESC_LIMIT)}...`}
              </AppText>
              {descLong && (
                <AppPressable
                  haptic="selection"
                  onPress={() => setDescExpanded((p) => !p)}
                  style={styles.readMoreBtn}
                >
                  <AppText variant="label" color={accent[600]}>
                    {descExpanded ? 'Voir moins ↑' : 'Lire toute la description ↓'}
                  </AppText>
                </AppPressable>
              )}
            </View>
          ) : null}


          {/* ⑤ Contrôles propriétaire */}
          {isOwner && (
            <View style={styles.ownerCard}>
              <AppText variant="label" color={colors.text.body} style={styles.sectionSubtitle}>
                Gestion de votre annonce
              </AppText>
              <View style={styles.ownerButtons}>
                <AppPressable
                  onPress={handleMarkSold}
                  style={[styles.ownerBtn, { backgroundColor: accent.DEFAULT }]}
                >
                  <AppText variant="label" color={colors.text.inverse}>
                    Marquer vendu
                  </AppText>
                </AppPressable>
                <AppPressable
                  onPress={() => router.push(`/listing/create?id=${listing.id}` as any)}
                  style={[styles.ownerBtn, styles.ownerBtnOutline, { borderColor: accent[300] }]}
                >
                  <AppText variant="label" color={accent[700]}>
                    Modifier
                  </AppText>
                </AppPressable>
              </View>
            </View>
          )}

          {/* ⑥ Avis acheteurs */}
          <ListingReviewsSection reviews={reviews} avgRating={avgRating} />

          {/* ⑦ Annonces similaires — grille 2 colonnes */}
          {similarItems && similarItems.length > 0 && (
            <View>
              <AppText variant="overline" color={colors.text.muted} style={styles.sectionOverline}>
                Articles similaires
              </AppText>
              <View style={styles.similarGrid}>
                {similarItems.map((simItem: any) => (
                  <View key={simItem.id} style={styles.similarCell}>
                    <ListingCard
                      listing={{
                        id: simItem.id,
                        title: simItem.title,
                        price: simItem.price,
                        photos: simItem.photos,
                        district: simItem.district,
                        createdAt: simItem.created_at,
                      }}
                      onPress={() => router.replace(`/listing/${simItem.id}` as any)}
                    />
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={styles.bottomSpacer} />
        </View>
      </ScrollView>

      {/* Picker variantes */}
      {hasVariants && (
        <VariantPickerSheet
          listingId={listing.id}
          visible={showVariantPicker}
          onClose={() => {
            setShowVariantPicker(false);
            setPickerIntent('cart');
          }}
          onConfirmQuantities={handleVariantsQuantitiesConfirm}
          variants={variants}
          listingTitle={listing.title}
          listingPhoto={photos[0]}
          basePrice={listing.price}
          intent={pickerIntent}
          initialQuantities={initialVariantQuantities}
        />
      )}

      {/* Notification toast/banner when item added to cart */}
      <CartNotificationBanner
        visible={showCartBanner}
        onClose={() => setShowCartBanner(false)}
        onViewCart={() => router.push('/(tabs)/cart' as any)}
      />

      {/* Sticky footer */}
      <ListingStickyFooter
        cartQty={hasVariants ? totalListingCartQty : cartQty}
        cartItemId={cartItemId}
        hasVariants={hasVariants}
        onAddToCart={handleAddToCart}
        onOpenOptions={() => openVariantPicker('cart')}
        onUpdateQty={updateQuantity}
        onRemoveFromCart={removeFromCart}
        onBuyNow={handleBuyNow}
        onViewCart={() => router.push('/(tabs)/cart' as any)}
        isOwner={isOwner}
        onEditListing={() => router.push(`/listing/create?id=${listing.id}` as any)}
        onManageListing={() => setShowOwnerSheet(true)}
        unavailableReason={unavailableReason}
        onBrowseOtherListings={handleGoHome}
      />

      {/* Feuille d'actions rapides propriétaire */}
      {isOwner && (
        <OwnerActionSheet
          visible={showOwnerSheet}
          onClose={() => setShowOwnerSheet(false)}
          listing={listing}
          onListingUpdated={() => refetch()}
        />
      )}
    </SafeAreaView>
  );
}

// ─── styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  giftLink: { minHeight: 44, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  metaLine: { marginTop: 4, fontSize: 13 },
  sellerTop: { marginTop: spacing[3] },
  container: {
    flex: 1,
    backgroundColor: colors.bg.surface,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.bg.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonScroll: {
    paddingBottom: spacing[8],
  },
  scrollContent: {
    backgroundColor: colors.bg.DEFAULT,
  },
  detailsContainer: {
    backgroundColor: colors.bg.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -20,
    padding: spacing[4],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 4,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    flexWrap: 'wrap',
  },
  priceText: {
    fontVariant: ['tabular-nums'],
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
    fontFamily: typography.families.extrabold,
  },
  originalPrice: {
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  discountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.status.error,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  listingTitle: {
    marginTop: spacing[1],
    fontSize: 17,
    fontFamily: typography.families.semibold,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing[2],
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.subtle,
    paddingHorizontal: spacing[2],
    paddingVertical: 4,
    borderRadius: radii.md,
    gap: 4,
  },
  tagText: {
    fontFamily: typography.families.semibold,
  },
  deliveryTag: {
    backgroundColor: colors.status.successLight,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
  },
  variantBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing[3],
    borderRadius: radii.xl,
    borderWidth: 1.5,
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[3],
    gap: spacing[2],
  },
  variantBannerLeft: {
    flex: 1,
    gap: 2,
  },
  variantTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  variantBannerBadge: {
    paddingHorizontal: spacing[3],
    paddingVertical: 6,
    borderRadius: radii.lg,
    flexShrink: 0,
  },
  sectionCard: {
    marginTop: spacing[3],
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing[3],
    gap: spacing[2],
  },
  overline: {
    paddingHorizontal: 2,
  },
  sectionOverline: {
    marginTop: spacing[4],
    marginBottom: spacing[1],
    paddingHorizontal: 2,
  },
  sectionSubtitle: {
    marginBottom: spacing[2],
  },
  readMoreBtn: {
    marginTop: spacing[2],
    alignSelf: 'flex-start',
  },
  ownerCard: {
    marginTop: spacing[3],
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.primary[100],
    padding: spacing[3],
    gap: spacing[2],
  },
  ownerButtons: {
    flexDirection: 'row',
    gap: spacing[2],
  },
  ownerBtn: {
    flex: 1,
    height: 40,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ownerBtnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
  },
  similarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 0,
    marginHorizontal: -5,
  },
  similarCell: {
    width: '50%',
    paddingHorizontal: 5,
  },
  bottomSpacer: {
    height: spacing[6],
  },
  unavailableBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: radii.xl,
    padding: spacing[3],
    gap: spacing[2],
    marginVertical: spacing[2],
  },
  unavailableBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  unavailablePill: {
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
    borderRadius: radii.sm,
  },
  bannerBrowseBtn: {
    height: 42,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing[1],
  },
});
