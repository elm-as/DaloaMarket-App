import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ChevronRight, Plus, Search, Tag } from 'lucide-react-native';
import { colors, radii, spacing, AppText, AppPressable, useAccent, ConfirmDialog, EmptyState, Skeleton, typography, showAlert } from '@daloa/ui';
import { Haptics, formatFCFA } from '@daloa/utils';
import { supabase, listingsService, payoutService, useActiveOrdersCount } from '@daloa/api';
import { useAuth } from '../../src/context/AuthContext';
import { safeBack } from '../../src/utils/navigation';
import { SellerListingCard } from '../../src/components/seller/SellerListingCard';
import { RestockSheet } from '../../src/components/seller/RestockSheet';
import { BoostSheet } from '../../src/components/seller/BoostSheet';
import { useScreenTop } from '../../src/hooks/useScreenTop';

function buildOrphanListing(id: string, embedded: any, price: number, createdAt: string) {
  if (embedded) return { ...embedded, status: embedded.status || 'deleted' };
  return {
    id,
    title: 'Article vendu (annonce supprimée)',
    price,
    photos: [],
    status: 'deleted',
    district: 'Daloa',
    view_count: 0,
    created_at: createdAt,
    isSyntheticOrphan: true,
  };
}

export default function MyListingsScreen() {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const accent = useAccent();
  const { user, profile } = useAuth();
  const screenTop = useScreenTop();
  const { data: orderCounts } = useActiveOrdersCount(user?.id);
  const [available, setAvailable] = useState<number | null>(null);
  useEffect(() => {
    if (!user?.id) return;
    payoutService
      .getSellerBalance(user.id)
      .then((b) => setAvailable(b.available))
      .catch(() => setAvailable(null));
  }, [user?.id]);

  const [activeTab, setActiveTab] = useState<'active' | 'sold'>(tab === 'sold' ? 'sold' : 'active');
  const [searchFilter, setSearchFilter] = useState('');
  const [listings, setListings] = useState<any[]>([]);
  const [salesByListing, setSalesByListing] = useState<Record<string, number>>({});
  const [orphanSoldListings, setOrphanSoldListings] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [targetListing, setTargetListing] = useState<any | null>(null);
  const [confirmAction, setConfirmAction] = useState<'sell' | 'reactivate' | 'delete' | 'boost' | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  useEffect(() => {
    if (tab === 'sold' || tab === 'active') setActiveTab(tab);
  }, [tab]);

  const fetchMyListingsAndSales = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [listingsRes, ordersRes, meRes] = await Promise.all([
        supabase.from('listings').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase
          .from('orders')
          .select('id, listing_id, quantity, product_amount, total_amount, created_at, listings:listing_id(*), order_items(listing_id, quantity, unit_price, product_amount, listings:listing_id(*))')
          .eq('seller_id', user.id)
          .in('status', ['delivered', 'completed'])
          .order('created_at', { ascending: false }),
        supabase.from('users_private').select('listing_credits').eq('id', user.id).maybeSingle(),
      ]);

      const fetchedListings = listingsRes.data || [];
      setListings(fetchedListings);
      setCredits(meRes.data?.listing_credits ?? 0);

      const knownIds = new Set(fetchedListings.map((l: any) => l.id));
      const map: Record<string, number> = {};
      const orphansById = new Map<string, any>();

      for (const o of (ordersRes.data || []) as any[]) {
        const items = Array.isArray(o.order_items) && o.order_items.length > 0 ? o.order_items : null;
        if (items) {
          for (const it of items) {
            const lid = it.listing_id || `order_${o.id}`;
            map[lid] = (map[lid] || 0) + (it.quantity || 1);
            if (!knownIds.has(lid) && !orphansById.has(lid)) {
              const fallbackPrice = it.unit_price || it.product_amount || o.product_amount || o.total_amount || 0;
              orphansById.set(lid, buildOrphanListing(lid, it.listings, fallbackPrice, o.created_at));
            }
          }
        } else {
          const lid = o.listing_id || `order_${o.id}`;
          map[lid] = (map[lid] || 0) + (o.quantity || 1);
          if (!knownIds.has(lid) && !orphansById.has(lid)) {
            const fallbackPrice = o.product_amount || o.total_amount || 0;
            orphansById.set(lid, buildOrphanListing(lid, o.listings, fallbackPrice, o.created_at));
          }
        }
      }

      setSalesByListing(map);
      setOrphanSoldListings(Array.from(orphansById.values()));
    } catch (err) {
      console.warn('Erreur chargement de mes annonces:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchMyListingsAndSales();
  }, [fetchMyListingsAndSales]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchMyListingsAndSales();
  };

  const activeCount = useMemo(() => listings.filter((l) => l.status === 'active').length, [listings]);
  const soldListings = useMemo(() => {
    const fromListings = listings.filter((l) => l.status === 'sold' || (salesByListing[l.id] || 0) > 0);
    return [...fromListings, ...orphanSoldListings];
  }, [listings, salesByListing, orphanSoldListings]);

  const totalSalesUnits = useMemo(
    () => Object.values(salesByListing).reduce((sum, count) => sum + count, 0),
    [salesByListing]
  );
  const totalViews = useMemo(
    () => listings.filter((l) => l.status === 'active').reduce((sum, l) => sum + (l.view_count || 0), 0),
    [listings]
  );
  const toHandle = orderCounts?.selling ?? 0;
  const rating = Number(profile?.rating) || 0;

  const soldTabCount = Math.max(soldListings.length, totalSalesUnits);

  const displayedListings = useMemo(() => {
    let list = activeTab === 'active' ? listings.filter((l) => l.status === 'active') : soldListings;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase().trim();
      list = list.filter((l) => l.title.toLowerCase().includes(q) || (l.district && l.district.toLowerCase().includes(q)));
    }
    return list;
  }, [listings, soldListings, activeTab, searchFilter]);

  const handleExecuteAction = async () => {
    if (!targetListing || !confirmAction) return;
    try {
      setIsActionLoading(true);
      if (confirmAction === 'sell') await listingsService.markListingAsSold(targetListing.id);
      else if (confirmAction === 'delete') await listingsService.deleteListing(targetListing.id);
      Haptics.success();
      setConfirmAction(null);
      setTargetListing(null);
      await fetchMyListingsAndSales();
    } catch (err) {
      console.warn('Erreur exécution action annonce:', err);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleRestock = async (stock: number, variantStocks?: Record<string, number>) => {
    if (!targetListing) return;
    try {
      setIsActionLoading(true);
      await listingsService.markListingAsActive(targetListing.id, stock, variantStocks);
      Haptics.success();
      setConfirmAction(null);
      setTargetListing(null);
      await fetchMyListingsAndSales();
    } catch (err) {
      console.warn('Erreur remise en vente:', err);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleBoost = async (days: 1 | 2 | 7) => {
    if (!targetListing) return;
    try {
      setIsActionLoading(true);
      const { newBalance } = await listingsService.boostWithCredits(targetListing.id, days);
      Haptics.success();
      setCredits(newBalance);
      setConfirmAction(null);
      setTargetListing(null);
      await fetchMyListingsAndSales();
    } catch (err: any) {
      showAlert('Boost impossible', err.message || 'Réessayez dans un instant.');
    } finally {
      setIsActionLoading(false);
    }
  };

  const renderItem = ({ item }: { item: any }) => (
    <SellerListingCard
      item={item}
      salesCount={salesByListing[item.id] || 0}
      onPress={() => router.push((item.isSyntheticOrphan ? '/(tabs)/orders' : `/listing/${item.id}`) as any)}
      onEdit={() => router.push((item.isSyntheticOrphan ? '/listing/create' : `/listing/create?id=${item.id}`) as any)}
      onToggleStatus={() => {
        if (item.isSyntheticOrphan) {
          router.push('/listing/create' as any);
          return;
        }
        setTargetListing(item);
        setConfirmAction(item.status === 'sold' || item.status === 'deleted' ? 'reactivate' : 'sell');
      }}
      onBoost={() => {
        setTargetListing(item);
        setConfirmAction('boost');
      }}
      onDelete={() => {
        setTargetListing(item);
        setConfirmAction('delete');
      }}
    />
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: screenTop }]}>
        <AppPressable haptic="selection" onPress={() => safeBack(router, '/(tabs)/profile')} style={styles.backBtn} accessibilityLabel="Retour au profil">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="h2" style={styles.headerTitle}>Ma boutique</AppText>
        <AppPressable haptic="selection" onPress={() => router.push('/listing/create' as any)} style={[styles.createBtn, { backgroundColor: accent.DEFAULT }]} accessibilityLabel="Créer une nouvelle annonce">
          <Plus size={15} color={colors.text.inverse} strokeWidth={2.5} />
          <AppText variant="caption" color={colors.text.inverse} style={styles.createBtnText}>Vendre</AppText>
        </AppPressable>
      </View>

      <View style={styles.dashboard}>
        {toHandle > 0 && (
          <AppPressable onPress={() => router.push('/(tabs)/orders' as any)} style={styles.alertCard} accessibilityLabel={`${toHandle} ventes en cours`}>
            <View style={styles.flex1}>
              <AppText variant="bodyStrong" color={colors.text.inverse} style={styles.alertTitle}>
                {toHandle} vente{toHandle > 1 ? 's' : ''} en cours
              </AppText>
              <AppText variant="caption" color={colors.text.inverse}>Confirmez vite, l'acheteur attend</AppText>
            </View>
            <ChevronRight size={20} color={colors.text.inverse} />
          </AppPressable>
        )}
        <View style={styles.statsRow}>
          <AppPressable onPress={() => router.push('/pro/revenue' as any)} style={styles.statTile} accessibilityLabel="Revenus et retraits">
            <AppText variant="bodyStrong" style={styles.statValue} numberOfLines={1}>{available == null ? '…' : formatFCFA(available)}</AppText>
            <AppText variant="caption" color={colors.text.muted}>à retirer</AppText>
          </AppPressable>
          <View style={styles.statTile}>
            <AppText variant="bodyStrong" style={styles.statValue}>{totalViews}</AppText>
            <AppText variant="caption" color={colors.text.muted}>vues</AppText>
          </View>
          <View style={styles.statTile}>
            <AppText variant="bodyStrong" style={styles.statValue}>{rating > 0 ? rating.toFixed(1).replace('.', ',') : '-'}</AppText>
            <AppText variant="caption" color={colors.text.muted}>note</AppText>
          </View>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Search size={15} color={colors.text.subtle} />
        <TextInput value={searchFilter} onChangeText={setSearchFilter} placeholder="Rechercher parmi mes annonces..." placeholderTextColor={colors.text.subtle} style={styles.searchInput} />
      </View>

      <View style={styles.tabsRow}>
        {([
          { key: 'active', label: `En vente · ${activeCount}` },
          { key: 'sold', label: `Vendues · ${soldTabCount}` },
        ] as const).map((t) => {
          const selected = activeTab === t.key;
          return (
            <AppPressable key={t.key} haptic="selection" onPress={() => setActiveTab(t.key)} style={[styles.tab, selected && { backgroundColor: accent.DEFAULT }]} accessibilityState={{ selected }}>
              <AppText variant="label" color={selected ? colors.text.inverse : colors.text.muted}>{t.label}</AppText>
            </AppPressable>
          );
        })}
      </View>

      {isLoading ? (
        <View style={styles.loadingList}>
          <Skeleton width="100%" height={110} borderRadius={radii.xl} />
          <Skeleton width="100%" height={110} borderRadius={radii.xl} />
          <Skeleton width="100%" height={110} borderRadius={radii.xl} />
        </View>
      ) : displayedListings.length === 0 ? (
        <EmptyState
          icon={<Tag size={36} color={colors.text.subtle} />}
          title={activeTab === 'active' ? 'Aucune annonce en vente' : 'Aucune annonce vendue'}
          description={activeTab === 'active' ? 'Publiez votre premier article pour commencer à vendre à Daloa.' : 'Vos articles marqués comme vendus ou ayant fait l’objet d’une vente apparaîtront ici.'}
          actionTitle={activeTab === 'active' ? 'Créer une annonce' : undefined}
          onActionPress={activeTab === 'active' ? () => router.push('/listing/create' as any) : undefined}
        />
      ) : (
        <FlatList
          data={displayedListings}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={accent.DEFAULT} />}
        />
      )}

      <ConfirmDialog
        visible={confirmAction === 'sell'}
        type="warning"
        title="Marquer comme vendu"
        message={`Voulez-vous retirer "${targetListing?.title}" du catalogue actif ? L'annonce sera conservée dans vos articles vendus.`}
        confirmText="Marquer vendu"
        cancelText="Annuler"
        isLoading={isActionLoading}
        onConfirm={handleExecuteAction}
        onCancel={() => { setConfirmAction(null); setTargetListing(null); }}
      />

      <BoostSheet
        visible={confirmAction === 'boost'}
        listingTitle={targetListing?.title}
        credits={credits}
        isLoading={isActionLoading}
        onConfirm={handleBoost}
        onBuyCredits={() => {
          setConfirmAction(null);
          setTargetListing(null);
          router.push('/pro/packs' as any);
        }}
        onCancel={() => { setConfirmAction(null); setTargetListing(null); }}
      />

      <RestockSheet
        visible={confirmAction === 'reactivate'}
        listingTitle={targetListing?.title}
        variants={targetListing?.variants}
        isLoading={isActionLoading}
        onConfirm={handleRestock}
        onCancel={() => { setConfirmAction(null); setTargetListing(null); }}
      />

      <ConfirmDialog
        visible={confirmAction === 'delete'}
        type="danger"
        title="Supprimer l'annonce"
        message={`Voulez-vous vraiment supprimer définitivement "${targetListing?.title}" ? Cette action est irréversible.`}
        confirmText="Supprimer"
        cancelText="Annuler"
        isLoading={isActionLoading}
        onConfirm={handleExecuteAction}
        onCancel={() => { setConfirmAction(null); setTargetListing(null); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  flex1: { flex: 1, minWidth: 0 },
  dashboard: { paddingHorizontal: spacing[4], paddingTop: spacing[3], gap: spacing[3] },
  alertCard: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: 16, borderRadius: 18, backgroundColor: colors.primary.DEFAULT },
  alertTitle: { fontSize: 16, fontFamily: typography.families.extrabold },
  statsRow: { flexDirection: 'row', gap: spacing[2] },
  statTile: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 12, borderRadius: 14, backgroundColor: colors.bg.surface, gap: 2 },
  statValue: { fontSize: 16, fontFamily: typography.families.extrabold, fontVariant: ['tabular-nums'] },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing[4], paddingTop: spacing[6], paddingBottom: spacing[3],
    backgroundColor: colors.bg.surface, borderBottomWidth: 1, borderBottomColor: colors.border.subtle,
  },
  backBtn: { padding: spacing[1] },
  headerTitle: { flex: 1, marginLeft: spacing[2], fontSize: 20, fontFamily: typography.families.extrabold },
  createBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radii.full },
  createBtnText: { fontFamily: typography.families.bold },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: spacing[2],
    marginHorizontal: spacing[4], marginTop: spacing[3], paddingHorizontal: spacing[3],
    height: 42, borderRadius: radii.xl, backgroundColor: colors.bg.surface, borderWidth: 1, borderColor: colors.border.DEFAULT,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.text.DEFAULT },
  tabsRow: {
    flexDirection: 'row', marginHorizontal: spacing[4], marginTop: spacing[3], padding: 4, gap: 4,
    borderRadius: radii.full, backgroundColor: colors.bg.surface, borderWidth: 1, borderColor: colors.border.DEFAULT,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 38, borderRadius: radii.full },
  loadingList: { padding: spacing[4], gap: spacing[3] },
  listContent: { padding: spacing[4], gap: spacing[3] },
});
