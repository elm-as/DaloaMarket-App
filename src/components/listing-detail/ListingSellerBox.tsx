import React from 'react';
import { View, StyleSheet, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar, AppText, AppPressable, Button, colors, radii, spacing, ProBadge, useAccent, WhatsAppIcon } from '@daloa/ui';
import { MessageCircle, Store, Star } from 'lucide-react-native';
import { formatDate, formatListingWhatsAppOrderMessage, buildWhatsAppLink, Haptics } from '@daloa/utils';
import { useAuth } from '../../context/AuthContext';
import { userBehaviorService } from '../../services/userBehaviorService';

interface ListingSellerBoxProps {
  seller: any;
  isPro: boolean;
  listing?: {
    id: string;
    title: string;
    price?: number;
    photos?: string[];
    district?: string | null;
  } | null;
}

export const ListingSellerBox: React.FC<ListingSellerBoxProps> = ({ seller, isPro, listing }) => {
  const router = useRouter();
  const accent = useAccent();
  const { user, isAuthenticated } = useAuth();

  const shopName = seller?.shop_name || seller?.full_name || 'Boutique Partenaire';
  const memberSince = seller?.created_at ? formatDate(seller.created_at) : null;
  const rating = seller?.rating != null ? Number(seller.rating) : null;
  const reviewCount = seller?.review_count ?? 0;

  const trackContact = (channel: 'whatsapp' | 'message') =>
    userBehaviorService.trackInteraction(
      {
        type: 'contact',
        listingId: listing?.id,
        price: listing?.price,
        district: listing?.district ?? undefined,
        channel,
        source: listing ? 'listing' : 'shop',
      },
      user?.id
    );

  const goToShop = () => seller?.id && router.push(`/seller/${seller.id}` as any);

  const handleMessage = () => {
    if (!seller?.id) return;
    if (!isAuthenticated) {
      Haptics.warning();
      router.push('/auth/login' as any);
      return;
    }
    trackContact('message');
    router.push({
      pathname: `/chat/${seller.id}` as any,
      params: {
        partnerName: shopName,
        partnerAvatar: seller?.avatar_url || '',
        listingId: listing?.id || '',
        listingTitle: listing?.title || '',
        listingPhoto: listing?.photos?.[0] || '',
        listingPrice: listing?.price != null ? String(listing.price) : '',
      },
    } as any);
  };

  const handleWhatsApp = () => {
    Haptics.lightImpact();
    if (!seller?.phone) return;
    const message = listing
      ? formatListingWhatsAppOrderMessage({
          listingTitle: listing.title,
          price: listing.price ?? 0,
          listingId: listing.id,
          district: listing.district || seller?.district,
          sellerName: shopName,
        })
      : `Bonjour ${shopName}, je suis intéressé(e) par vos articles sur DaloaMarket.`;

    const link = buildWhatsAppLink(seller.phone, message);
    if (link) {
      trackContact('whatsapp');
      Linking.openURL(link);
    }
  };

  return (
    <View style={styles.card}>
      {/* Ligne vendeur → cliquable pour aller à la vitrine */}
      <AppPressable
        onPress={goToShop}
        style={styles.sellerRow}
        accessibilityRole="button"
        accessibilityLabel="Voir la boutique du vendeur"
      >
        <View style={styles.avatarWrap}>
          <Avatar
            uri={seller?.shop_logo_url || seller?.avatar_url}
            name={shopName}
            size={52}
            isPro={isPro}
          />
        </View>

        <View style={styles.sellerInfo}>
          <View style={styles.nameRow}>
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.sellerName}>
              {shopName}
            </AppText>
            {isPro && <ProBadge size="xs" />}
          </View>

          <View style={styles.ratingRow}>
            {reviewCount > 0 && rating != null ? (
              <>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    size={11}
                    color="#F59E0B"
                    fill={s <= Math.round(rating) ? '#F59E0B' : 'transparent'}
                  />
                ))}
                <AppText variant="caption" color={colors.text.body}>
                  {rating.toFixed(1)}
                </AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  ({reviewCount} avis)
                </AppText>
              </>
            ) : (
              <>
                <Star size={11} color={colors.text.muted} />
                <AppText variant="caption" color={colors.text.muted}>
                  Nouveau vendeur (0 avis)
                </AppText>
              </>
            )}
          </View>

          {memberSince && (
            <AppText variant="caption" color={colors.text.muted}>
              Membre depuis {memberSince}
            </AppText>
          )}
        </View>
      </AppPressable>

      {/* 3 CTAs : Message | WhatsApp | Vitrine */}
      <View style={styles.ctaRow}>
        <Button
          title="Message"
          variant="outline"
          size="sm"
          leftIcon={<MessageCircle size={14} color={colors.text.DEFAULT} />}
          onPress={handleMessage}
          style={styles.ctaFlex}
        />
        <Button
          title="WhatsApp"
          variant="whatsapp"
          size="sm"
          leftIcon={<WhatsAppIcon size={16} color={colors.text.inverse} />}
          onPress={handleWhatsApp}
          style={styles.ctaFlex}
        />
        <Button
          title="Vitrine"
          variant="outline"
          size="sm"
          leftIcon={<Store size={14} color={accent[700]} />}
          onPress={goToShop}
          style={[styles.ctaFlex, { borderColor: accent[200] }]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    padding: spacing[3],
    gap: spacing[3],
    overflow: 'hidden',
  },
  sellerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  avatarWrap: {
    position: 'relative',
  },
  sellerInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sellerName: {
    flexShrink: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ctaRow: {
    flexDirection: 'row',
    gap: spacing[2],
  },
  ctaFlex: {
    flex: 1,
  },
});
