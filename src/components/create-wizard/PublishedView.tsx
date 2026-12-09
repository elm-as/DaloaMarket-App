import React from 'react';
import { Linking, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { CheckCircle2, Package, Plus, Share2, Store, Zap } from 'lucide-react-native';
import { AppPressable, AppText, WhatsAppIcon, colors, spacing, typography } from '@daloa/ui';
import { formatFCFA } from '@daloa/utils';
import { useScreenTop } from '../../hooks/useScreenTop';

interface Props {
  listingId: string;
  title: string;
  price: number;
  photoUri?: string | null;
  onBoost: () => void;
  onPublishAnother: () => void;
  onOpenShop: () => void;
  onViewListing: () => void;
}

/**
 * Annonce en ligne (maquette Publiée) : on célèbre, puis on pousse au
 * partage WhatsApp, premier canal de vente à Daloa.
 */
export function PublishedView(p: Props) {
  const screenTop = useScreenTop();
  const url = `https://daloamarket.com/listing/${p.listingId}`;
  const message = `Regarde mon article sur DaloaMarket : ${p.title.trim()} à ${formatFCFA(p.price)} ${url}`;

  const shareWhatsApp = () => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`).catch(() => {});
  const shareOther = () => Share.share({ message, title: p.title }).catch(() => {});

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.scroll, { paddingTop: screenTop + spacing[4] }]}>
      <View style={styles.badge}>
        <CheckCircle2 size={36} color={colors.status.successDark} />
      </View>
      <AppText variant="h1" center style={styles.title}>Votre annonce est en ligne</AppText>
      <AppText variant="body" color={colors.text.body} center>
        Maintenant, faites-la voir. Vos contacts WhatsApp sont vos premiers clients.
      </AppText>

      <AppPressable onPress={p.onViewListing} style={styles.card} accessibilityLabel="Voir l'annonce">
        {p.photoUri ? (
          <Image source={{ uri: p.photoUri }} style={styles.thumb} contentFit="cover" />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]}>
            <Package size={22} color={colors.text.subtle} />
          </View>
        )}
        <View style={styles.flex}>
          <AppText variant="bodyStrong" numberOfLines={1}>{p.title}</AppText>
          <AppText variant="bodyStrong" style={styles.price}>{formatFCFA(p.price)}</AppText>
          <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>{url.replace('https://', '')}</AppText>
        </View>
      </AppPressable>

      <AppPressable onPress={shareWhatsApp} style={styles.whatsBtn} accessibilityLabel="Partager sur WhatsApp">
        <WhatsAppIcon size={20} color={colors.text.inverse} />
        <AppText variant="bodyStrong" color={colors.text.inverse}>Partager sur WhatsApp</AppText>
      </AppPressable>

      <View style={styles.row}>
        <AppPressable onPress={shareOther} style={styles.outlineBtn} accessibilityLabel="Autre partage">
          <Share2 size={18} color={colors.text.DEFAULT} />
          <AppText variant="label">Autre partage</AppText>
        </AppPressable>
        <AppPressable onPress={p.onBoost} style={styles.outlineBtn} accessibilityLabel="Booster l'annonce">
          <Zap size={18} color={colors.primary[700]} />
          <AppText variant="label">Booster</AppText>
        </AppPressable>
      </View>

      <View style={styles.links}>
        <AppPressable onPress={p.onPublishAnother} style={styles.link} accessibilityLabel="Publier un autre article">
          <Plus size={18} color={colors.primary[700]} />
          <AppText variant="label" color={colors.primary[700]}>Publier un autre article</AppText>
        </AppPressable>
        <AppPressable onPress={p.onOpenShop} style={styles.link} accessibilityLabel="Voir ma boutique">
          <Store size={18} color={colors.text.body} />
          <AppText variant="label" color={colors.text.body}>Voir ma boutique</AppText>
        </AppPressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  scroll: { paddingHorizontal: spacing[4], paddingBottom: spacing[8], gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  badge: { alignSelf: 'center', width: 72, height: 72, borderRadius: 36, backgroundColor: colors.status.successLight, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, lineHeight: 32, fontFamily: typography.families.extrabold },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.bg.surface, borderRadius: 18, padding: 12, marginTop: spacing[2] },
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: colors.bg.subtle },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  price: { fontSize: 16, fontFamily: typography.families.extrabold },
  whatsBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 54, borderRadius: 16, backgroundColor: colors.status.successDark },
  row: { flexDirection: 'row', gap: 10 },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    backgroundColor: colors.bg.surface,
  },
  links: { gap: 4, marginTop: spacing[2] },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44 },
});
