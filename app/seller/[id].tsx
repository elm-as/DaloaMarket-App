import React, { useEffect, useMemo, useState } from 'react';
import { View, ScrollView, StyleSheet, Share, Linking, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase, useListings, PUBLIC_USER_COLUMNS, attachContactPhones, useShopFollow, useSellerPublicStats } from '@daloa/api';
import { SellerInfo } from '@daloa/types';
import {
  colors, spacing, typography, Avatar, Button,
  EmptyState, AppText, AppPressable, useAccent, WhatsAppIcon,
} from '@daloa/ui';
import { ArrowLeft, Share2, Store, AlertCircle, BellPlus, BellRing, MessageCircle } from 'lucide-react-native';
import { MARKET_CATEGORIES } from '@daloa/config';
import { ListingCard } from '../../src/components/ListingCard';
import { useAuth } from '../../src/context/AuthContext';
import { userBehaviorService } from '../../src/services/userBehaviorService';
import { formatWhatsAppPhone, formatShopWhatsAppShareMessage, buildWhatsAppLink, Haptics } from '@daloa/utils';

import { PersonMenu } from '../../src/components/common/PersonMenu';
import { useUserBlock } from '../../src/hooks/useUserBlock';
import { useScreenTop } from '../../src/hooks/useScreenTop';
import { MarketPattern } from '../../src/components/common/MarketPattern';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function SellerShopScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const accent = useAccent();
  const { user } = useAuth();

  const [seller, setSeller] = useState<SellerInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reviewCount, setReviewCount] = useState<number>(0);
  const [avgRating, setAvgRating] = useState<number | null>(null);

  // Requête des annonces liée au vrai UUID du vendeur
  const { data: listingsData } = useListings(seller?.id ? { sellerId: seller.id } : undefined);
  const follow = useShopFollow(user?.id, seller?.id);
  const { data: publicStats } = useSellerPublicStats(seller?.id);
  const isOwnShop = !!user?.id && user.id === seller?.id;
  const { isBlocked, setBlocked } = useUserBlock(user?.id, seller?.id);
  const listings = listingsData?.data || [];
  const [category, setCategory] = useState<string | null>(null);
  const shopCategories = useMemo(
    () => MARKET_CATEGORIES.filter((c) => listings.some((l) => l.category === c.id)),
    [listings]
  );
  const shown = category ? listings.filter((l) => l.category === category) : listings;

  useEffect(() => {
    let active = true;

    async function fetchSeller() {
      if (!id) return;
      setIsLoading(true);
      try {
        let sellerRecord: any = null;

        // 1. Si c'est un UUID valide (ex: 8856277b-...)
        if (UUID_REGEX.test(id)) {
          const { data } = await supabase.from('users').select(PUBLIC_USER_COLUMNS).eq('id', id).maybeSingle();
          sellerRecord = data;
        } else {
          // 2. Recherche par shop_slug (ex: "elmas-tresor")
          const { data: bySlug } = await supabase.from('users').select(PUBLIC_USER_COLUMNS).eq('shop_slug', id).maybeSingle();
          if (bySlug) {
            sellerRecord = bySlug;
          } else {
            // 3. Recherche par préfixe UUID court (ex: /b/8856277b)
            const cleanHex = id.toLowerCase().replace(/[^a-f0-9]/g, '');
            if (cleanHex.length >= 4 && cleanHex.length < 32) {
              const minRaw = cleanHex.padEnd(32, '0');
              const maxRaw = cleanHex.padEnd(32, 'f');
              const minUuid = `${minRaw.slice(0, 8)}-${minRaw.slice(8, 12)}-${minRaw.slice(12, 16)}-${minRaw.slice(16, 20)}-${minRaw.slice(20, 32)}`;
              const maxUuid = `${maxRaw.slice(0, 8)}-${maxRaw.slice(8, 12)}-${maxRaw.slice(12, 16)}-${maxRaw.slice(16, 20)}-${maxRaw.slice(20, 32)}`;
              const { data: byPrefix } = await supabase.from('users').select(PUBLIC_USER_COLUMNS).gte('id', minUuid).lte('id', maxUuid).limit(1).maybeSingle();
              if (byPrefix) sellerRecord = byPrefix;
            }

            // 4. Recherche par nom de boutique
            if (!sellerRecord) {
              const { data: byName } = await supabase.from('users').select(PUBLIC_USER_COLUMNS).ilike('shop_name', id).maybeSingle();
              sellerRecord = byName;
            }
          }
        }

        if (!active) return;

        if (sellerRecord) {
          // Téléphone du bouton WhatsApp : via get_contact_phones (vendeur en ligne).
          await attachContactPhones([sellerRecord as any]);
          if (!active) return;
          setSeller(sellerRecord as any);
          if (sellerRecord.rating) setAvgRating(Number(sellerRecord.rating));

          // Vrais avis de la boutique avec le vrai UUID
          const { data: revs, count } = await supabase
            .from('reviews')
            .select('rating', { count: 'exact' })
            .eq('reviewed_id', sellerRecord.id);

          if (active) {
            const realCount = count ?? 0;
            setReviewCount(realCount);
            if (realCount > 0 && revs && revs.length > 0) {
              const sum = revs.reduce((acc: number, curr: any) => acc + (curr.rating || 0), 0);
              setAvgRating(sum / revs.length);
            }
          }
        } else {
          setSeller(null);
        }
      } catch {
        if (active) setSeller(null);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    fetchSeller();
    return () => { active = false; };
  }, [id]);

  const isPro = Boolean(seller?.pro_until && new Date(seller.pro_until) > new Date());
  const themeColor = (seller as any)?.shop_theme_color || accent.DEFAULT;

  const handleShareShop = async () => {
    Haptics.success();
    const shopName = seller?.shop_name || seller?.full_name || 'Boutique DaloaMarket';
    const slug = seller?.shop_slug || id?.slice(0, 8) || '';
    const shareMessage = formatShopWhatsAppShareMessage({
      shopName,
      shopSlug: slug,
      district: seller?.district,
      rating: avgRating,
      listingCount: listings.length,
    });
    await Share.share({
      message: shareMessage,
      title: shopName,
    });
  };

  const handleFollow = () => {
    if (!seller?.id) return;
    if (!user) {
      router.push({ pathname: '/auth/login', params: { returnTo: `/seller/${seller.id}` } } as any);
      return;
    }
    Haptics.lightImpact();
    follow.toggle.mutate(!follow.isFollowing);
  };

  // Comme sur le site : la conversation est rattachée au premier article de la boutique.
  const handleMessage = () => {
    const item = listings[0];
    if (!seller?.id || !item) return;
    if (!user) {
      router.push({ pathname: '/auth/login', params: { returnTo: `/seller/${seller.id}` } } as any);
      return;
    }
    userBehaviorService.trackInteraction({ type: 'contact', channel: 'message', source: 'shop' }, user.id);
    router.push({
      pathname: '/chat/[id]',
      params: {
        id: seller.id,
        partnerName: seller.shop_name || seller.full_name || '',
        listingId: item.id,
        listingTitle: item.title,
        listingPhoto: item.photos?.[0] || '',
        listingPrice: String(item.price),
      },
    } as any);
  };

  const handleWhatsApp = () => {
    Haptics.lightImpact();
    const link = buildWhatsAppLink(
      seller?.phone,
      `Bonjour ${seller?.shop_name || seller?.full_name}, je visite votre boutique sur DaloaMarket.`
    );
    if (link) {
      userBehaviorService.trackInteraction({ type: 'contact', channel: 'whatsapp', source: 'shop' }, user?.id);
      Linking.openURL(link);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={accent.DEFAULT} />
        <AppText variant="caption" color={colors.text.muted} style={styles.topSpace}>
          Chargement de la boutique...
        </AppText>
      </View>
    );
  }

  if (!seller) {
    return (
      <View style={styles.centerContainer}>
        <AlertCircle size={48} color={colors.status.errorDark} />
        <AppText variant="title" style={styles.topSpace}>Boutique introuvable</AppText>
        <AppText variant="caption" color={colors.text.muted} center style={styles.subText}>
          Ce commerçant n'existe pas ou le lien partagé est expiré.
        </AppText>
        <Button
          title="Retour à l'accueil"
          variant="primary"
          size="md"
          onPress={() => router.replace('/(tabs)' as any)}
          style={styles.topSpace}
        />
      </View>
    );
  }

  const name = seller.shop_name || seller.full_name || 'Boutique';
  const responseMin = publicStats?.responseMinutes;
  const stats = [
    { value: avgRating != null && reviewCount > 0 ? avgRating.toFixed(1).replace('.', ',') : 'Nouveau', label: reviewCount > 0 ? `sur 5 · ${reviewCount} avis` : 'vendeur' },
    publicStats?.sales
      ? { value: String(publicStats.sales), label: publicStats.sales > 1 ? 'ventes' : 'vente' }
      : { value: String(listings.length), label: listings.length > 1 ? 'articles' : 'article' },
    responseMin != null
      ? { value: responseMin < 60 ? `${Math.max(5, Math.round(responseMin / 5) * 5)} min` : responseMin < 360 ? `${Math.round(responseMin / 60)} h` : '1 jour', label: 'pour répondre' }
      : { value: String(reviewCount), label: 'avis' },
  ];

  return (
    <View style={styles.container}>
      <MarketPattern />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={[styles.banner, { backgroundColor: colors.primary[100] }]}>
          {seller.shop_banner_url ? (
            <Image source={{ uri: seller.shop_banner_url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
          ) : null}
          <View style={[styles.bannerControls, { paddingTop: screenTop }]}>
            <AppPressable onPress={() => router.back()} style={styles.controlBtn} accessibilityLabel="Retour">
              <ArrowLeft size={20} color={colors.text.DEFAULT} />
            </AppPressable>
            <AppPressable onPress={handleShareShop} style={[styles.controlBtn, styles.pushRight]} accessibilityLabel="Partager la boutique">
              <Share2 size={18} color={colors.text.DEFAULT} />
            </AppPressable>
            {!isOwnShop && (
              <PersonMenu
                userId={user?.id}
                personId={seller.id}
                personName={name}
                returnTo={`/seller/${seller.id}`}
                isBlocked={isBlocked}
                setBlocked={setBlocked}
                style={styles.controlBtn}
              />
            )}
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.avatarRing}>
            <Avatar uri={seller.shop_logo_url || seller.avatar_url} name={name} size={72} isPro={isPro} />
          </View>

          <View style={styles.identity}>
            <View style={styles.nameRow}>
              <AppText variant="h1" numberOfLines={1} style={styles.name}>{name}</AppText>
              {isPro && (
                <View style={styles.proPill}>
                  <AppText variant="caption" color={colors.secondary.DEFAULT} style={styles.bold}>Pro vérifié</AppText>
                </View>
              )}
            </View>
            <AppText variant="caption" color={colors.text.body} numberOfLines={3}>
              {[
                seller.shop_description,
                seller.district || 'Daloa',
                follow.followers > 0 ? `${follow.followers} abonné${follow.followers > 1 ? 's' : ''}` : null,
              ].filter(Boolean).join(' · ')}
            </AppText>
          </View>

          <View style={styles.stats}>
            {stats.map((st) => (
              <View key={st.label} style={styles.stat}>
                <AppText variant="bodyStrong" style={styles.statValue}>{st.value}</AppText>
                <AppText variant="caption" color={colors.text.muted}>{st.label}</AppText>
              </View>
            ))}
          </View>

          <View style={styles.ctaRow}>
            {isOwnShop ? (
              <Button
                title="Partager ma boutique"
                variant="market"
                size="lg"
                leftIcon={<Share2 size={16} color={colors.text.inverse} />}
                onPress={handleShareShop}
                style={styles.flex1}
              />
            ) : (
              <Button
                title={follow.isFollowing ? 'Boutique suivie' : 'Suivre la boutique'}
                variant={follow.isFollowing ? 'outline' : 'market'}
                size="lg"
                leftIcon={follow.isFollowing
                  ? <BellRing size={18} color={colors.primary[700]} />
                  : <BellPlus size={18} color={colors.text.inverse} />}
                onPress={handleFollow}
                style={styles.flex1}
              />
            )}
          </View>
          {!isOwnShop && (listings.length > 0 || seller.phone) ? (
            <View style={styles.ctaRow}>
              {listings.length > 0 ? (
                <Button
                  title="Message"
                  variant="outline"
                  size="md"
                  leftIcon={<MessageCircle size={16} color={colors.text.DEFAULT} />}
                  onPress={handleMessage}
                  style={styles.flex1}
                />
              ) : null}
              {seller.phone ? (
                <Button
                  title="WhatsApp"
                  variant="outline"
                  size="md"
                  leftIcon={<WhatsAppIcon size={18} color="#128C4B" />}
                  onPress={handleWhatsApp}
                  style={styles.flex1}
                />
              ) : null}
            </View>
          ) : null}
          {!isOwnShop && (
            <AppText variant="caption" color={colors.text.muted} style={styles.followHint}>
              {follow.isFollowing
                ? 'Vous serez prévenu des nouveautés de cette boutique. Touchez à nouveau pour arrêter.'
                : 'Suivre = être prévenu des nouveautés et des promos de cette boutique.'}
            </AppText>
          )}

          {listings.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {[{ id: null as string | null, label: `Tout (${listings.length})` }, ...shopCategories.map((c) => ({ id: c.id as string | null, label: c.name.split(' & ')[0] }))].map((t) => {
                const active = category === t.id;
                return (
                  <AppPressable
                    key={t.id ?? 'all'}
                    haptic="selection"
                    onPress={() => setCategory(t.id)}
                    style={[styles.tab, active && styles.tabOn]}
                    accessibilityState={{ selected: active }}
                  >
                    <AppText variant="label" color={active ? colors.primary[700] : colors.text.body}>{t.label}</AppText>
                  </AppPressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        {listings.length === 0 ? (
          <EmptyState
            icon={<Store size={32} color={accent.DEFAULT} />}
            title="Aucun article disponible"
            description="Ce vendeur n'a pas encore publié d'article."
          />
        ) : (
          <View style={styles.grid}>
            {shown.map((item) => (
              <View key={item.id} style={styles.gridItem}>
                <ListingCard listing={item} onPress={() => router.push(`/listing/${item.id}` as any)} />
              </View>
            ))}
          </View>
        )}

        <View style={{ height: insets.bottom + spacing[8] }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.surface },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg.DEFAULT, padding: spacing[6] },
  topSpace: { marginTop: spacing[3] },
  subText: { marginTop: spacing[1], maxWidth: 280 },
  banner: { height: 150, overflow: 'hidden' },
  bannerControls: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing[4] },
  pushRight: { marginLeft: 'auto' },
  controlBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: spacing[4], marginTop: -36, gap: 14 },
  avatarRing: { alignSelf: 'flex-start', borderWidth: 4, borderColor: colors.bg.surface, borderRadius: 40, backgroundColor: colors.bg.surface },
  identity: { gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  name: { flexShrink: 1, fontSize: 22, fontFamily: typography.families.extrabold },
  proPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: colors.secondary[50] },
  bold: { fontFamily: typography.families.bold },
  stats: { flexDirection: 'row', gap: spacing[2] },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: colors.bg.DEFAULT },
  statValue: { fontSize: 16, fontFamily: typography.families.extrabold },
  ctaRow: { flexDirection: 'row', gap: spacing[2] },
  flex1: { flex: 1 },
  followHint: { marginTop: -6 },
  tabs: { gap: spacing[2], paddingBottom: spacing[1] },
  tab: { height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', backgroundColor: colors.bg.surface, borderWidth: 1, borderColor: colors.border.DEFAULT },
  tabOn: { backgroundColor: colors.primary[50], borderColor: colors.primary.DEFAULT },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing[3], paddingTop: spacing[3], gap: spacing[2] },
  gridItem: { width: '48%' },
});
