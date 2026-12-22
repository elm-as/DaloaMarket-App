import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ArrowLeft, Package } from 'lucide-react-native';
import { colors, spacing, typography, Avatar, AppText, AppPressable } from '@daloa/ui';
import { formatFCFA } from '@daloa/utils';
import { safeBack } from '../../utils/navigation';

interface ChatRoomHeaderProps {
  partnerName: string;
  partnerAvatar?: string | null;
  listingId?: string | null;
  listingTitle?: string | null;
  listingPhoto?: string | null;
  listingPrice?: string | null;
  accent: Record<string | number, string> & { DEFAULT: string };
  /** Menu de la personne (signaler, bloquer). */
  menu?: React.ReactNode;
}

/**
 * En-tête de conversation (maquette Conversation) : retour, la personne,
 * puis l'article épinglé avec son prix et « Commander ».
 */
export const ChatRoomHeader: React.FC<ChatRoomHeaderProps> = ({
  partnerName,
  partnerAvatar,
  listingId,
  listingTitle,
  listingPhoto,
  listingPrice,
  accent,
  menu,
}) => {
  const router = useRouter();
  const price = listingPrice ? parseFloat(listingPrice) : NaN;
  const openListing = () => listingId && router.push(`/listing/${listingId}` as any);

  return (
    <>
      <View style={styles.header}>
        <AppPressable onPress={() => safeBack(router, '/(tabs)/chat')} style={styles.backBtn} accessibilityLabel="Retour aux messages">
          <ArrowLeft size={22} color={colors.text.DEFAULT} />
        </AppPressable>
        <Avatar uri={partnerAvatar || undefined} name={partnerName || 'Correspondant'} size={40} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.name}>
            {partnerName || 'Discussion'}
          </AppText>
        </View>
        {menu}
      </View>

      {listingTitle ? (
        <View style={styles.pinned}>
          <AppPressable haptic="none" onPress={openListing} style={styles.pinnedMain} accessibilityLabel="Voir l'annonce">
            {listingPhoto ? (
              <Image source={{ uri: listingPhoto }} style={styles.thumb} contentFit="cover" transition={150} />
            ) : (
              <View style={[styles.thumb, styles.thumbEmpty]}>
                <Package size={18} color={colors.text.subtle} />
              </View>
            )}
            <View style={styles.flex}>
              <AppText variant="caption" color={colors.text.DEFAULT} numberOfLines={1} style={styles.itemTitle}>
                {listingTitle}
              </AppText>
              {Number.isFinite(price) ? (
                <AppText variant="bodyStrong" style={styles.price}>{formatFCFA(price)}</AppText>
              ) : null}
            </View>
          </AppPressable>
          {listingId ? (
            <AppPressable onPress={openListing} style={[styles.orderBtn, { backgroundColor: accent.DEFAULT }]} accessibilityLabel="Commander cet article">
              <AppText variant="label" color={colors.text.inverse}>Commander</AppText>
            </AppPressable>
          ) : null}
        </View>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing[3],
    paddingBottom: 10,
    backgroundColor: colors.bg.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg.subtle,
  },
  backBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontFamily: typography.families.bold },
  pinned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: spacing[3],
    marginTop: 10,
    padding: 10,
    borderRadius: 14,
    backgroundColor: colors.bg.surface,
  },
  pinnedMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 44, height: 44, borderRadius: 10, backgroundColor: colors.bg.subtle },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontSize: 13 },
  price: { fontSize: 14, fontFamily: typography.families.extrabold },
  orderBtn: { height: 36, paddingHorizontal: 12, borderRadius: 12, justifyContent: 'center' },
});
