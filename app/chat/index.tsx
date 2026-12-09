import React from 'react';
import { View, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useConversations } from '@daloa/api';
import { colors, radii, spacing, typography, Avatar, EmptyState, Skeleton, AppText, AppPressable, useAccent } from '@daloa/ui';
import { MessageSquare, ArrowLeft } from 'lucide-react-native';
import { formatRelativeTime } from '@daloa/utils';
import { AuthGuardView } from '../../src/components/common/AuthGuardView';

import { useScreenTop } from '../../src/hooks/useScreenTop';
/**
 * Messages (maquette Messages) : une liste simple sur fond blanc. Chaque
 * ligne montre la personne, l'article concerné en vignette, le dernier
 * message et un point orange tant qu'il n'est pas lu.
 */
export default function ChatListScreen({ isTab = false }: { isTab?: boolean }) {
  const router = useRouter();
  const accent = useAccent();
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const { user } = useAuth();
  const { data: conversations, isLoading, refetch, isRefetching } = useConversations(user?.id);

  if (!user) {
    return (
      <AuthGuardView
        title="Vos messages"
        description="Connectez-vous pour discuter avec les vendeurs, les acheteurs et votre livreur."
        fallbackRoute="/(tabs)"
      />
    );
  }

  const list = conversations || [];

  return (
    <View style={[styles.container, { paddingTop: screenTop }]}>
      <View style={styles.header}>
        {!isTab && (
          <AppPressable onPress={() => router.back()} style={styles.backBtn} accessibilityLabel="Retour">
            <ArrowLeft size={20} color={colors.text.DEFAULT} />
          </AppPressable>
        )}
        <AppText variant="h1" style={styles.title}>Messages</AppText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + spacing[10] }]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={accent.DEFAULT} />}
      >
        {isLoading ? (
          <View style={styles.skeletons}>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} height={64} borderRadius={radii.xl} />
            ))}
          </View>
        ) : list.length === 0 ? (
          <EmptyState
            icon={<MessageSquare size={32} color={accent.DEFAULT} />}
            title="Aucune discussion"
            description="Écrivez à un vendeur depuis une annonce pour poser une question ou demander une taille."
            actionTitle="Voir les annonces"
            onActionPress={() => router.push('/(tabs)' as any)}
            actionVariant="market"
          />
        ) : (
          list.map((conv) => {
            const unread = conv.unreadCount > 0;
            return (
              <AppPressable
                key={`${conv.partnerId}|${conv.listingId || 'support'}`}
                onPress={() => {
                  router.push({
                    pathname: `/chat/${conv.partnerId}` as any,
                    params: {
                      partnerName: conv.partnerName,
                      partnerAvatar: conv.partnerAvatar || '',
                      listingId: conv.listingId || '',
                      listingTitle: conv.listingTitle || '',
                      listingPhoto: conv.listingPhoto || '',
                      listingPrice: conv.listingPrice?.toString() || '',
                    },
                  } as any);
                }}
                style={styles.row}
                accessibilityLabel={`Discussion avec ${conv.partnerName}${unread ? ', non lu' : ''}`}
              >
                <View style={styles.avatarBox}>
                  <Avatar uri={conv.partnerAvatar} name={conv.partnerName} size={52} />
                  {conv.listingPhoto ? (
                    <Image source={{ uri: conv.listingPhoto }} style={styles.itemThumb} contentFit="cover" />
                  ) : null}
                </View>

                <View style={styles.info}>
                  <View style={styles.topLine}>
                    <AppText variant="body" numberOfLines={1} style={[styles.name, unread && styles.bold]}>
                      {conv.partnerName}
                    </AppText>
                    <AppText variant="caption" color={colors.text.muted}>
                      {formatRelativeTime(conv.lastMessageTime)}
                    </AppText>
                  </View>
                  {conv.listingTitle ? (
                    <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                      {conv.listingTitle}
                    </AppText>
                  ) : null}
                  <View style={styles.topLine}>
                    <AppText
                      variant="body"
                      numberOfLines={1}
                      color={unread ? colors.text.DEFAULT : colors.text.muted}
                      style={[styles.last, unread && styles.bold]}
                    >
                      {conv.lastMessage}
                    </AppText>
                    {unread && <View style={[styles.dot, { backgroundColor: accent.DEFAULT }]} />}
                  </View>
                </View>
              </AppPressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.surface },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing[4], paddingBottom: spacing[2] },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.subtle, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontFamily: typography.families.extrabold },
  scrollContent: { paddingHorizontal: spacing[4], maxWidth: 720, width: '100%', alignSelf: 'center' },
  skeletons: { gap: spacing[3], paddingTop: spacing[2] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg.subtle,
  },
  avatarBox: { width: 52, height: 52 },
  itemThumb: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.bg.surface,
    backgroundColor: colors.bg.subtle,
  },
  info: { flex: 1, minWidth: 0, gap: 2 },
  topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] },
  name: { flex: 1, fontSize: 15, fontFamily: typography.families.medium },
  last: { flex: 1, fontSize: 14 },
  bold: { fontFamily: typography.families.bold },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
