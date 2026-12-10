import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { View, StyleSheet, RefreshControl, ActivityIndicator, ScrollView } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, ShoppingCart, Package, Sparkles, Flame, MapPin, Bell } from 'lucide-react-native';
import {
  colors,
  radii,
  spacing,
  AppText,
  AppPressable,
  ListingCard,
  CategoryGrid,
  Skeleton,
  useResponsive,
  CurrencyText,
  useAccent,
  typography,
} from '@daloa/ui';
import { Image as ExpoImage } from 'expo-image';
import {
  useInfiniteListings,
  useFavoriteListings,
  useActiveOrdersCount,
  interleaveSellerListings,
  useUnreadNotificationsCount,
} from '@daloa/api';
import { useAuth } from '../../src/context/AuthContext';
import { useCart } from '../../src/context/CartContext';
import { useFavorites } from '../../src/context/FavoritesContext';
import { HomeBannerCarousel } from '../../src/components/home/HomeBannerCarousel';
import { HomeFlashDeals } from '../../src/components/home/HomeFlashDeals';
import { HomeDeliveryBanner } from '../../src/components/home/HomeDeliveryBanner';
import { HomeForYouSection } from '../../src/components/home/HomeForYouSection';
import { HomeActiveOrderCard } from '../../src/components/home/HomeActiveOrderCard';
import { FestiveGarland } from '../../src/components/festive/FestiveGarland';
import { FestiveGreetingCard } from '../../src/components/festive/FestiveGreetingCard';
import { GiftsTeaser } from '../../src/components/fetes/GiftsTeaser';
import { VariantPickerSheet } from '../../src/components/listing-detail/VariantPickerSheet';
import { OwnerActionSheet } from '../../src/components/listing-detail/OwnerActionSheet';
import { getRecommendationsForUser, getTrendingRecommendations } from '../../src/lib/recommendationEngine';
import { userBehaviorService } from '../../src/services/userBehaviorService';

import { useScreenTop } from '../../src/hooks/useScreenTop';
import { WelcomeSheet, usePreferredDistrict } from '../../src/components/system/WelcomeSheet';
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const router = useRouter();
  const { user, profile } = useAuth();
  const storedDistrict = usePreferredDistrict();
  const { data: unreadNotifs = 0 } = useUnreadNotificationsCount(user?.id);
  const [pickedDistrict, setPickedDistrict] = useState<string | null>(null);
  const guestDistrict = pickedDistrict || storedDistrict;
  const district: string = (profile as any)?.district
    ? `${(profile as any).district}, Daloa`
    : guestDistrict
    ? `${guestDistrict}, Daloa`
    : 'Daloa';
  const { itemCount, addToCart, updateQuantity, setListingVariants, items } = useCart();
  const { isFavorited, toggleFavorite } = useFavorites();
  /* Achats en cours + ventes à traiter : l'icône « Mes commandes » n'indiquait
     rien, une vente pouvait arriver sans aucun signal dans l'application. */
  const { data: activeOrders } = useActiveOrdersCount(user?.id);
  const activeOrdersCount = activeOrders?.total ?? 0;
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeVariantListing, setActiveVariantListing] = useState<any | null>(null);
  const [managingListing, setManagingListing] = useState<any | null>(null);
  const { gridColumns } = useResponsive();
  const accent = useAccent();

  const activeListingInitialQuantities = useMemo(() => {
    if (!activeVariantListing) return undefined;
    const map: Record<string, number> = {};
    items
      .filter((i) => i.listing.id === activeVariantListing.id && i.variant?.id)
      .forEach((i) => {
        if (i.variant?.id) map[i.variant.id] = i.quantity;
      });
    return map;
  }, [items, activeVariantListing]);

  const filters = useMemo(
    () => (selectedCategory ? { category: selectedCategory } : {}),
    [selectedCategory]
  );

  const {
    data,
    isLoading,
    isError,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteListings(filters);

  const { data: favoriteListings } = useFavoriteListings(user?.id);

  // Hydratation du profil ML local avec les favoris Supabase
  useEffect(() => {
    if (favoriteListings && favoriteListings.length > 0) {
      userBehaviorService.hydrateFavorites(favoriteListings as any);
    }
  }, [favoriteListings]);

  const listingsList = data?.pages.flatMap((p) => p.data) || [];

  // 1. Curation Anti-Monopole vendeurs sur le fil principal
  const curatedListings = useMemo(() => {
    return interleaveSellerListings(listingsList, 2);
  }, [listingsList]);

  /* 2. Une seule section de recommandations.
     « Populaire à Daloa » et « Pour vous » puisaient dans la même page de
     résultats que le fil juste en dessous : le même article pouvait apparaître
     trois fois sur un écran. Le personnalisé passe devant, la tendance complète
     les places restantes, et les articles déjà visibles en tête de fil sont
     écartés. */
  const forYouRecommendations = useMemo(() => {
    if (!listingsList.length || selectedCategory) return [];

    const visibleFeedIds = new Set(curatedListings.slice(0, 8).map((l: any) => l.id));

    const onDevice = userBehaviorService.getPersonalizedListings(listingsList, { limit: 8 });
    const favs = favoriteListings || [];
    const personalized =
      onDevice.length > 0
        ? onDevice
        : favs.length > 0
        ? getRecommendationsForUser(listingsList, favs as any, { limit: 8 })
        : [];

    const kept = personalized.filter((r: any) => !visibleFeedIds.has(r.item.id));
    const excludeIds = [...visibleFeedIds, ...kept.map((r: any) => r.item.id)];

    if (kept.length >= 8) return kept.slice(0, 8);

    const fill = getTrendingRecommendations(listingsList, {
      limit: 8 - kept.length,
      excludeIds,
    });

    return [...kept, ...fill].slice(0, 8);
  }, [listingsList, curatedListings, favoriteListings, selectedCategory]);

  const getCartQty = useCallback(
    (listingId: string) => {
      return items
        .filter((i) => i.listing.id === listingId)
        .reduce((sum, i) => sum + i.quantity, 0);
    },
    [items]
  );

  const handleAddToCart = useCallback(
    (listingId: string) => {
      const listing = listingsList.find((l) => l.id === listingId);
      if (!listing) return;
      if (listing.variants && listing.variants.length > 0) {
        setActiveVariantListing(listing);
        return;
      }
      addToCart(listing, null, 1);
    },
    [listingsList, addToCart]
  );

  const handleUpdateCartQty = useCallback(
    (listingId: string, qty: number) => {
      const item = items.find((i) => i.listing.id === listingId);
      if (item) updateQuantity(item.id, qty);
    },
    [items, updateQuantity]
  );

  const renderItem = useCallback(
    ({ item }: { item: any }) => {
      const isOwner = Boolean(user?.id && item.user_id === user.id);
      return (
        <View style={styles.cell}>
          <ListingCard
            listing={{
              id: item.id,
              title: item.title,
              price: item.price,
              originalPrice: item.original_price,
              photos: item.photos || [],
              district: item.district,
              createdAt: item.created_at,
              stock: item.stock,
              boostedUntil: item.boosted_until,
              cartQty: getCartQty(item.id),
              isFavorite: isFavorited(item.id),
              variants: item.variants || [],
              hasVariants: Boolean(item.variants && item.variants.length > 0),
              isOwner,
            }}
            onPress={() => router.push(`/listing/${item.id}` as any)}
            onAddToCart={() => handleAddToCart(item.id)}
            onUpdateCartQty={handleUpdateCartQty}
            onToggleFavorite={() => toggleFavorite(item.id)}
            isOwner={isOwner}
            onManage={() => setManagingListing(item)}
          />
        </View>
      );
    },
    [user?.id, getCartQty, isFavorited, handleAddToCart, handleUpdateCartQty, toggleFavorite, router]
  );

  const isFetchingNextRef = useRef(false);

  const handleEndReached = useCallback(() => {
    if (!hasNextPage || isFetchingNextPage || isFetchingNextRef.current) return;
    isFetchingNextRef.current = true;
    fetchNextPage()
      .catch((err) => {
        console.warn('Erreur chargement page suivante:', err);
      })
      .finally(() => {
        setTimeout(() => {
          isFetchingNextRef.current = false;
        }, 500);
      });
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const ListHeader = (
    <View>
      <View style={styles.headerSpacer} />
      <FestiveGreetingCard variant="market" firstName={profile?.full_name} />
      <GiftsTeaser />
      <HomeActiveOrderCard userId={user?.id} sellingCount={activeOrders?.selling ?? 0} />

      <CategoryGrid selectedCategory={selectedCategory} onSelectCategory={setSelectedCategory} showAllOption />

      {!selectedCategory && (
        <>
          <HomeBannerCarousel />
          <HomeDeliveryBanner />
          <HomeFlashDeals />

          {/* Recommandations : personnalisé d'abord, tendance en complément */}
          <HomeForYouSection
            recommendations={forYouRecommendations}
            onPressItem={(item) => router.push(`/listing/${item.id}` as any)}
            onAddToCart={(item) => handleAddToCart(item.id)}
            onToggleFavorite={(id) => toggleFavorite(id)}
            isFavorited={(id) => isFavorited(id)}
            getCartQty={getCartQty}
          />
        </>
      )}

      <View style={[styles.sectionHeader, styles.sectionHeaderSpaced]}>
        <View style={styles.sectionTitleRow}>
          <Sparkles size={16} color={colors.primary.DEFAULT} />
          <AppText variant="title" style={styles.feedTitle}>
            {selectedCategory ? 'Dans cette catégorie' : 'Les dernières annonces'}
          </AppText>
        </View>
        <View style={styles.countBadge}>
          <AppText variant="caption" color={colors.text.muted}>
            {listingsList.length}
          </AppText>
        </View>
      </View>
    </View>
  );

  return (
    <View style={[styles.rootContainer, { paddingTop: insets.top }]}>
      <WelcomeSheet enabled={!user} onDistrict={setPickedDistrict} />
      {/* En-tête (maquette Accueil) : où l'on est livré, commandes, panier, puis la recherche */}
      <View style={[styles.appBar, { paddingTop: screenTop - insets.top }]}>
        <FestiveGarland />
        <View style={styles.topRow}>
          <AppPressable
            haptic="none"
            disabled={!user}
            onPress={() => router.push('/settings/account' as any)}
            style={styles.locationBtn}
            accessibilityLabel={`Livré à ${district}${user ? ', changer de quartier' : ''}`}
          >
            <MapPin size={18} color={colors.primary[700]} />
            <View style={styles.searchFlex}>
              <AppText variant="caption" color={colors.text.muted} style={styles.locationLabel}>Livré à</AppText>
              <AppText variant="bodyStrong" numberOfLines={1} style={styles.locationValue}>{district}</AppText>
            </View>
          </AppPressable>
          <AppPressable
            rippleBorderless
            onPress={() => router.push('/notifications' as any)}
            style={styles.iconBtn}
            accessibilityLabel={unreadNotifs > 0 ? `Notifications, ${unreadNotifs} non lues` : 'Notifications'}
          >
            <Bell size={20} color={colors.text.DEFAULT} />
            {unreadNotifs > 0 && (
              <View style={styles.ordersBadge}>
                <AppText variant="caption" color={colors.text.inverse} style={styles.cartBadgeText}>
                  {unreadNotifs > 9 ? '9+' : unreadNotifs}
                </AppText>
              </View>
            )}
          </AppPressable>
          <AppPressable
            rippleBorderless
            onPress={() => router.push('/(tabs)/orders' as any)}
            style={styles.iconBtn}
            accessibilityLabel={activeOrdersCount > 0 ? `Mes commandes, ${activeOrdersCount} en cours` : 'Mes commandes'}
          >
            <Package size={20} color={colors.text.DEFAULT} />
            {activeOrdersCount > 0 && (
              <View style={styles.ordersBadge}>
                <AppText variant="caption" color={colors.text.inverse} style={styles.cartBadgeText}>
                  {activeOrdersCount > 9 ? '9+' : activeOrdersCount}
                </AppText>
              </View>
            )}
          </AppPressable>
          <AppPressable
            rippleBorderless
            onPress={() => router.push('/(tabs)/cart' as any)}
            style={styles.iconBtn}
            accessibilityLabel={`Panier, ${itemCount} article${itemCount > 1 ? 's' : ''}`}
          >
            <ShoppingCart size={20} color={colors.text.DEFAULT} />
            {itemCount > 0 && (
              <View style={styles.cartBadge}>
                <AppText variant="caption" color={colors.text.inverse} style={styles.cartBadgeText}>
                  {itemCount > 9 ? '9+' : itemCount}
                </AppText>
              </View>
            )}
          </AppPressable>
        </View>

        <AppPressable
          haptic="none"
          onPress={() => router.push('/(tabs)/search' as any)}
          style={styles.searchTrigger}
          accessibilityRole="search"
          accessibilityLabel="Chercher un article ou une boutique"
        >
          <Search size={20} color={colors.text.muted} />
          <AppText variant="body" color={colors.text.muted} style={styles.searchFlex} numberOfLines={1}>
            Chercher un article, une boutique
          </AppText>
        </AppPressable>
      </View>

      {/* Contenu */}
      {isLoading ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary.DEFAULT}
              colors={[colors.primary.DEFAULT]}
            />
          }
        >
          {ListHeader}
          <View style={styles.gridPad}>
            {[1, 2, 3, 4].map((n) => (
              <View key={n} style={styles.skeletonCell}>
                <Skeleton height={210} borderRadius={radii['2xl']} />
              </View>
            ))}
          </View>
        </ScrollView>
      ) : (
        <FlashList
          data={curatedListings}
          numColumns={gridColumns}
          keyExtractor={(item: any) => item.id}
          ListHeaderComponent={ListHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary.DEFAULT} colors={[colors.primary.DEFAULT]} />
          }
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.2}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <AppText variant="bodyStrong" center>
                Aucune annonce disponible
              </AppText>
              <AppText variant="caption" center color={colors.text.subtle} style={styles.emptySub}>
                Soyez le premier à publier dans cette catégorie à Daloa !
              </AppText>
            </View>
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <View style={styles.footer}>
                <ActivityIndicator color={colors.primary.DEFAULT} />
                <AppText variant="caption" color={colors.text.subtle} style={styles.footerText}>
                  Chargement de la suite...
                </AppText>
              </View>
            ) : isError ? (
              <View style={styles.footer}>
                <AppPressable onPress={handleEndReached} style={styles.retryBtn}>
                  <AppText variant="caption" color={colors.primary.DEFAULT}>
                    Échec de chargement · Toucher pour réessayer
                  </AppText>
                </AppPressable>
              </View>
            ) : null
          }
          renderItem={renderItem}
        />
      )}

      {/* Sheet de sélection multi-options / multi-quantités */}
      {activeVariantListing && (
        <VariantPickerSheet
          visible={Boolean(activeVariantListing)}
          onClose={() => setActiveVariantListing(null)}
          variants={activeVariantListing.variants || []}
          listingTitle={activeVariantListing.title}
          listingPhoto={activeVariantListing.photos?.[0]}
          basePrice={activeVariantListing.price}
          initialQuantities={activeListingInitialQuantities}
          onConfirmQuantities={(selections) => {
            setListingVariants(activeVariantListing, selections);
            setActiveVariantListing(null);
          }}
        />
      )}

      <OwnerActionSheet
        visible={Boolean(managingListing)}
        onClose={() => setManagingListing(null)}
        listing={managingListing}
        onListingUpdated={() => refetch()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: colors.bg.DEFAULT,
  },
  appBar: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
    paddingBottom: spacing[3],
    backgroundColor: colors.bg.surface,
    gap: spacing[3],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  locationBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
  },
  locationLabel: { fontSize: 11, lineHeight: 14 },
  locationValue: { fontSize: 15, fontFamily: typography.families.bold },
  searchTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.subtle,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
  },
  headerSpacer: { height: spacing[3] },
  feedTitle: { fontSize: 18, fontFamily: typography.families.extrabold },
  searchFlex: {
    flex: 1,
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg.subtle,
  },
  cartBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: colors.primary.DEFAULT,
    minWidth: 16,
    height: 16,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  cartBadgeText: {
    fontSize: 9.5,
  },
  /* Rouge (et non orange comme le panier) : le panier est une intention, une
     commande en cours demande une action. */
  ordersBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: colors.status.error,
    minWidth: 16,
    height: 16,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  listContent: {
    paddingHorizontal: spacing[2],
    paddingBottom: spacing[16],
  },
  cell: {
    flex: 1,
    paddingHorizontal: 5,
  },
  gridPad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[3],
  },
  skeletonCell: {
    width: '48%',
    marginBottom: spacing[3],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[3],
    marginVertical: spacing[2],
  },
  sectionHeaderSpaced: {
    marginTop: spacing[3],
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    backgroundColor: colors.bg.subtle,
    paddingHorizontal: spacing[2],
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing[10],
    paddingHorizontal: spacing[4],
  },
  emptySub: {
    marginTop: 4,
  },
  footer: {
    paddingVertical: spacing[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerText: {
    marginTop: spacing[1],
  },
  retryBtn: {
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderRadius: radii.full,
    backgroundColor: colors.bg.subtle,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
});
