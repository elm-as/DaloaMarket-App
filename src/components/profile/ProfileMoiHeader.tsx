import React from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bike,
  Camera,
  ChevronRight,
  Heart,
  MapPin,
  Package,
  Settings,
  Share2,
  ShieldCheck,
  Star,
  Store,
  Truck,
  Users,
} from 'lucide-react-native';
import { AppPressable, AppText, Avatar, ProBadge, colors, spacing, typography } from '@daloa/ui';
import { Haptics } from '@daloa/utils';

import { useScreenTop } from '../../hooks/useScreenTop';
type Row = { label: string; value?: string; icon: React.ComponentType<any>; onPress: () => void };

interface Props {
  displayName: string;
  avatarUrl?: string | null;
  district?: string | null;
  memberSince?: string | null;
  rating?: number | null;
  isPro: boolean;
  isUploadingAvatar: boolean;
  activeOrders: number;
  listingsCount: number;
  soldCount: number;
  onEditAvatar: () => void;
  onOpenSettings: () => void;
  onOpenAdmin?: () => void;
  onOpenOrders: () => void;
  onOpenFavorites: () => void;
  onOpenShop: () => void;
  onOpenExpress: () => void;
  onOpenAddress: () => void;
  onOpenDeliverers: () => void;
  onShareShop: () => void;
}

const INVITE_MESSAGE =
  "Je commande sur DaloaMarket : des vendeurs de Daloa, livré chez toi, et tu paies en espèces à la livraison si tu veux. https://daloamarket.com";

/**
 * Haut de l'onglet Moi (maquette Moi) : identité, trois raccourcis,
 * l'invitation WhatsApp et les réglages utiles au quotidien.
 */
export function ProfileMoiHeader(p: Props) {
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const since = p.memberSince
    ? new Date(p.memberSince).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    : null;
  const meta = [p.district, since ? `membre depuis ${since}` : null].filter(Boolean).join(' · ');

  const tiles = [
    { label: 'Commandes', sub: p.activeOrders > 0 ? `${p.activeOrders} en cours` : 'Historique', icon: Package, onPress: p.onOpenOrders },
    { label: 'Favoris', sub: 'Articles gardés', icon: Heart, onPress: p.onOpenFavorites },
    {
      label: 'Ma boutique',
      sub: `${p.listingsCount} annonce${p.listingsCount > 1 ? 's' : ''}${p.soldCount > 0 ? ` · ${p.soldCount} vendu${p.soldCount > 1 ? 's' : ''}` : ''}`,
      icon: Store,
      onPress: p.onOpenShop,
    },
  ];

  const rows: Row[] = [
    { label: 'Envoyer un colis', value: 'Express', icon: Bike, onPress: p.onOpenExpress },
    { label: 'Mon quartier', value: p.district || 'À choisir', icon: MapPin, onPress: p.onOpenAddress },
    { label: 'Mes livreurs', icon: Truck, onPress: p.onOpenDeliverers },
    { label: 'Partager ma boutique', icon: Share2, onPress: p.onShareShop },
  ];

  const invite = () => {
    Haptics.selection();
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(INVITE_MESSAGE)}`).catch(() => {});
  };

  return (
    <View style={[styles.wrap, { paddingTop: screenTop }]}>
      <View style={styles.topRow}>
        <AppText variant="h2" style={styles.title}>Moi</AppText>
        {p.onOpenAdmin && (
          <AppPressable onPress={p.onOpenAdmin} style={styles.iconBtn} accessibilityLabel="Administration">
            <ShieldCheck size={20} color={colors.text.DEFAULT} />
          </AppPressable>
        )}
        <AppPressable onPress={p.onOpenSettings} style={styles.iconBtn} accessibilityLabel="Paramètres">
          <Settings size={20} color={colors.text.DEFAULT} />
        </AppPressable>
      </View>

      <View style={styles.identity}>
        <AppPressable onPress={p.onEditAvatar} style={styles.avatarBox} accessibilityLabel="Changer la photo de profil">
          <Avatar uri={p.avatarUrl || undefined} name={p.displayName} size={60} isPro={p.isPro} />
          <View style={styles.camBadge}>
            {p.isUploadingAvatar ? <ActivityIndicator size="small" color={colors.primary[700]} /> : <Camera size={12} color={colors.primary[700]} />}
          </View>
        </AppPressable>
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <AppText variant="h2" numberOfLines={1} style={styles.name}>{p.displayName}</AppText>
            {p.isPro && <ProBadge size="sm" />}
          </View>
          {meta ? <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>{meta}</AppText> : null}
          {p.rating && p.rating > 0 ? (
            <View style={styles.ratingRow}>
              <Star size={12} color={colors.primary.DEFAULT} fill={colors.primary.DEFAULT} />
              <AppText variant="caption" color={colors.text.body}>{p.rating.toFixed(1).replace('.', ',')}</AppText>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.tiles}>
        {tiles.map(({ label, sub, icon: Icon, onPress }) => (
          <AppPressable key={label} onPress={onPress} style={styles.tile} accessibilityLabel={`${label}, ${sub}`}>
            <Icon size={22} color={colors.primary[700]} />
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.tileLabel}>{label}</AppText>
            <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>{sub}</AppText>
          </AppPressable>
        ))}
      </View>

      <View style={styles.invite}>
        <View style={styles.inviteHead}>
          <Users size={20} color={colors.primary[700]} />
          <AppText variant="bodyStrong" style={styles.flex}>Invitez vos proches sur DaloaMarket</AppText>
        </View>
        <AppText variant="caption" color={colors.text.body}>Un lien à partager sur WhatsApp, en un geste.</AppText>
        <AppPressable onPress={invite} style={styles.inviteBtn} accessibilityLabel="Inviter sur WhatsApp">
          <AppText variant="label" color={colors.text.inverse}>Inviter sur WhatsApp</AppText>
        </AppPressable>
      </View>

      <View style={styles.list}>
        {rows.map(({ label, value, icon: Icon, onPress }, i) => (
          <AppPressable key={label} onPress={onPress} style={[styles.row, i > 0 && styles.rowBorder]} accessibilityLabel={label}>
            <Icon size={20} color={colors.text.body} />
            <AppText variant="body" style={styles.flex}>{label}</AppText>
            {value ? <AppText variant="caption" color={colors.text.muted}>{value}</AppText> : null}
            <ChevronRight size={18} color={colors.text.subtle} />
          </AppPressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing[4], gap: 14, paddingBottom: spacing[3] },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  title: { flex: 1, fontSize: 24, fontFamily: typography.families.extrabold },
  iconBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarBox: { position: 'relative' },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary[50],
    borderWidth: 2,
    borderColor: colors.bg.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, fontSize: 19, fontFamily: typography.families.extrabold },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, minWidth: 0, backgroundColor: colors.bg.surface, borderRadius: 18, padding: 14, gap: 4 },
  tileLabel: { fontSize: 14, marginTop: 4 },
  invite: { backgroundColor: colors.primary[50], borderRadius: 18, padding: 16, gap: 8 },
  inviteHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  inviteBtn: {
    alignSelf: 'flex-start',
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: colors.status.successDark,
    justifyContent: 'center',
    marginTop: 4,
  },
  list: { backgroundColor: colors.bg.surface, borderRadius: 18, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
});
