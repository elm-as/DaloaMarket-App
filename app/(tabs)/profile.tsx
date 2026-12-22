import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet, Share, RefreshControl, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../src/context/AuthContext';
import { usePhase } from '../../src/context/PhaseContext';
import { openDeliveryApp } from '../../src/lib/openDeliveryApp';
import { supabase, authService, useActiveOrdersCount, useUnreadNotificationsCount } from '@daloa/api';
import { colors, useAccent, ConfirmDialog, showAlert } from '@daloa/ui';
import { Haptics } from '@daloa/utils';
import { ProfileGuestView } from '../../src/components/profile/ProfileGuestView';
import { ProfileMoiHeader } from '../../src/components/profile/ProfileMoiHeader';
import { ProfileAlertsBanner } from '../../src/components/profile/ProfileAlertsBanner';
import { ProfileProBanner } from '../../src/components/profile/ProfileProBanner';
import { ProfileMenuSections } from '../../src/components/profile/ProfileMenuSections';
import { CodPausedSheet, useCodPaused } from '../../src/components/system/CodPausedSheet';
import { CodPausedBanner } from '../../src/components/profile/CodPausedBanner';
import { MarketPattern } from '../../src/components/common/MarketPattern';

export default function ProfileScreen() {
  const router = useRouter();
  const accent = useAccent();
  const { user, profile, logout, isAuthenticated, isLoading, refreshProfile, isAdmin } = useAuth();
  const { enableBoost } = usePhase();
  const { data: activeOrders } = useActiveOrdersCount(user?.id);
  const { data: unreadNotifications = 0 } = useUnreadNotificationsCount(user?.id);
  const codPause = useCodPaused();
  const [showCodPause, setShowCodPause] = useState(false);

  const [stats, setStats] = useState({
    activeCount: 0,
    soldCount: 0,
    reviewCount: 0,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isPro = Boolean(profile?.pro_until && new Date(profile.pro_until) > new Date());
  const hasShopGps = Boolean(
    (profile as any)?.shop_latitude != null && (profile as any)?.shop_longitude != null
  );
  const hasPayoutAccount = Boolean(
    (profile as any)?.payout_number != null && (profile as any)?.payout_network != null
  );

  const fetchMerchantStats = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [activeRes, soldRes, reviewRes] = await Promise.all([
        supabase
          .from('listings')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .neq('status', 'deleted')
          .neq('status', 'sold'),
        supabase
          .from('orders')
          .select('*', { count: 'exact', head: true })
          .eq('seller_id', user.id)
          .in('status', ['delivered', 'completed']),
        supabase
          .from('reviews')
          .select('*', { count: 'exact', head: true })
          .eq('reviewed_id', user.id),
      ]);

      setStats({
        activeCount: activeRes.count || 0,
        soldCount: soldRes.count || 0,
        reviewCount: reviewRes.count || 0,
      });
    } catch (err) {
      console.warn('Erreur chargement statistiques profil marchand:', err);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchMerchantStats();
  }, [fetchMerchantStats]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchMerchantStats();
    setIsRefreshing(false);
  };

  const handlePickAvatar = async () => {
    if (!user?.id) return;
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showAlert(
          'Autorisation requise',
          'Veuillez autoriser l’accès à votre galerie de photos pour changer votre photo de profil.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        base64: true,
      });

      if (result.canceled || !result.assets || !result.assets[0]) {
        return;
      }

      const asset = result.assets[0];
      setIsUploadingAvatar(true);

      await authService.uploadAvatar(user.id, {
        base64: asset.base64,
        uri: asset.uri,
        mimeType: asset.mimeType || 'image/jpeg',
      });

      await refreshProfile();
      Haptics.success();
    } catch (err: any) {
      console.error('Erreur changement photo de profil:', err);
      showAlert('Erreur', err?.message || 'Impossible de mettre à jour votre photo de profil.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleShareShopWhatsApp = async () => {
    Haptics.success();
    const slug = (profile as any)?.shop_slug || user?.id?.slice(0, 8) || '';
    const shareUrl = `https://daloamarket.com/shop/${slug}`;
    const message = `Découvrez tous mes articles sur ma boutique DaloaMarket !\n${shareUrl}\nPaiement sécurisé par séquestre et livraison partout à Daloa.`;
    await Share.share({
      message,
      title: profile?.shop_name || 'Ma boutique DaloaMarket',
    }).catch(() => {});
  };

  const handleLogout = () => {
    setShowLogoutDialog(true);
  };

  const handleConfirmLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      Haptics.lightImpact();
      setShowLogoutDialog(false);
      router.replace('/(tabs)' as any);
    } catch (err) {
      console.warn('Erreur lors de la déconnexion:', err);
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.loadingCenter]}>
        <ActivityIndicator size="large" color={accent.DEFAULT} />
      </View>
    );
  }

  if (!isAuthenticated || !user) {
    return <ProfileGuestView />;
  }

  const displayName =
    profile?.shop_name ||
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    (user?.email && !user.email.includes('@daloamarket.ci') ? user.email.split('@')[0] : '') ||
    'Commerçant Daloa';
  const displayAvatar = profile?.avatar_url || user?.user_metadata?.avatar_url;

  return (
    <View style={styles.container}>
      <MarketPattern />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={accent.DEFAULT} />
        }
      >
        <ProfileMoiHeader
          displayName={displayName}
          avatarUrl={displayAvatar}
          district={profile?.district}
          memberSince={(profile as any)?.created_at || user.created_at}
          rating={profile?.rating}
          isPro={isPro}
          isUploadingAvatar={isUploadingAvatar}
          activeOrders={activeOrders?.total ?? 0}
          listingsCount={stats.activeCount}
          soldCount={stats.soldCount}
          onEditAvatar={handlePickAvatar}
          onOpenSettings={() => router.push('/settings' as any)}
          onOpenAdmin={isAdmin ? () => router.push('/admin' as any) : undefined}
          onOpenOrders={() => router.push('/(tabs)/orders' as any)}
          onOpenFavorites={() => router.push('/favorites' as any)}
          onOpenShop={() => router.push('/seller/my-listings' as any)}
        />

        {codPause.paused && <CodPausedBanner onPress={() => setShowCodPause(true)} />}
        <CodPausedSheet visible={showCodPause} onClose={() => setShowCodPause(false)} />

        {/* 3. Alertes proactives (GPS ou Payout manquant) */}
        <ProfileAlertsBanner
          hasListings={stats.activeCount > 0}
          hasShopGps={hasShopGps}
          hasPayoutAccount={hasPayoutAccount}
          isSeller={isPro || Boolean(profile?.shop_name) || Boolean((profile as any)?.payout_network)}
          onDefineGps={() => router.push('/settings/shop' as any)}
          onSetupPayout={() => router.push('/settings/payout' as any)}
        />

        {/* Offre Pro avant les menus : la déconnexion reste la dernière ligne */}
        <ProfileProBanner
          isPro={isPro}
          onBecomePro={() => router.push('/pro/become-pro' as any)}
        />

        <ProfileMenuSections
          district={profile?.district}
          payoutLabel={hasPayoutAccount ? String((profile as any)?.payout_network).toUpperCase() : null}
          isPro={isPro}
          showBoosts={enableBoost}
          onOpenNotifications={() => router.push('/notifications' as any)}
          onOpenAlerts={() => router.push('/alerts' as any)}
          unreadNotifications={unreadNotifications}
          onOpenRevenue={() => router.push('/pro/revenue' as any)}
          onOpenPayoutSettings={() => router.push('/settings/payout' as any)}
          onOpenDeliverers={() => router.push('/affiliations' as any)}
          onShareShop={handleShareShopWhatsApp}
          onOpenPacks={() => router.push('/pro/packs' as any)}
          onOpenProCarousel={() => router.push('/pro/carousel' as any)}
          onOpenExpress={() => router.push('/express' as any)}
          onOpenAddress={() => router.push('/settings/account' as any)}
          onOpenAccountSettings={() => router.push('/settings' as any)}
          onJoinDelivery={() => openDeliveryApp('devenir-livreur')}
          onOpenHelp={() => router.push('/legal/help' as any)}
          onOpenFaq={() => router.push('/legal/faq' as any)}
          onOpenDisputes={() => router.push('/legal/how-it-works' as any)}
          onOpenAbout={() => router.push('/legal/about' as any)}
          onOpenTerms={() => router.push('/legal/terms' as any)}
          onLogout={handleLogout}
        />
      </ScrollView>

      {/* Dialogue de confirmation de déconnexion stylisé */}
      <ConfirmDialog
        visible={showLogoutDialog}
        type="danger"
        title="Déconnexion"
        message="Voulez-vous vraiment vous déconnecter de votre compte DaloaMarket ?"
        confirmText="Déconnexion"
        cancelText="Annuler"
        isLoading={isLoggingOut}
        onCancel={() => setShowLogoutDialog(false)}
        onConfirm={handleConfirmLogout}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.DEFAULT,
  },
  loadingCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
});
