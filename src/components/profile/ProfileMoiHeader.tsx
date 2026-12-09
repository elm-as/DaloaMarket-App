import React from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { Camera, Heart, Package, Settings, ShieldCheck, Star, Store } from 'lucide-react-native';
import { AppPressable, AppText, Avatar, ProBadge, WhatsAppIcon, colors, spacing, typography } from '@daloa/ui';
import { Haptics } from '@daloa/utils';
import { useScreenTop } from '../../hooks/useScreenTop';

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
}

const INVITE_MESSAGE =
  'Je commande sur DaloaMarket : des vendeurs de Daloa, livré chez toi, et tu peux payer en espèces à la livraison. https://daloamarket.com';

/**
 * Haut de l'onglet Moi (maquette Moi) : qui je suis, trois raccourcis et
 * l'invitation. Le reste des entrées vit dans ProfileMenuSections, avec le
 * même style de carte.
 */
export function ProfileMoiHeader(p: Props) {
  const screenTop = useScreenTop();
  const since = p.memberSince
    ? new Date(p.memberSince).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    : null;
  const meta = [p.district, since ? `membre depuis ${since}` : null].filter(Boolean).join(' · ');

  const tiles = [
    { label: 'Commandes', sub: p.activeOrders > 0 ? `${p.activeOrders} en cours` : 'Historique', icon: Package, onPress: p.onOpenOrders },
    { label: 'Favoris', sub: 'Gardés pour plus tard', icon: Heart, onPress: p.onOpenFavorites },
    {
      label: 'Ma boutique',
      sub: `${p.listingsCount} annonce${p.listingsCount > 1 ? 's' : ''}${p.soldCount > 0 ? ` · ${p.soldCount} vendu${p.soldCount > 1 ? 's' : ''}` : ''}`,
      icon: Store,
      onPress: p.onOpenShop,
    },
  ];

  const invite = () => {
    Haptics.selection();
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(INVITE_MESSAGE)}`).catch(() => {});
  };

  return (
    <View style={[styles.wrap, { paddingTop: screenTop }]}>
      <View style={styles.identity}>
        <AppPressable onPress={p.onEditAvatar} style={styles.avatarBox} accessibilityLabel="Changer la photo de profil">
          <Avatar uri={p.avatarUrl || undefined} name={p.displayName} size={56} isPro={p.isPro} />
          <View style={styles.camBadge}>
            {p.isUploadingAvatar ? (
              <ActivityIndicator size="small" color={colors.primary[700]} />
            ) : (
              <Camera size={12} color={colors.primary[700]} />
            )}
          </View>
        </AppPressable>
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <AppText variant="h2" numberOfLines={1} style={styles.name}>{p.displayName}</AppText>
            {p.isPro && <ProBadge size="sm" />}
          </View>
          <View style={styles.metaRow}>
            {p.rating && p.rating > 0 ? (
              <>
                <Star size={12} color={colors.primary.DEFAULT} fill={colors.primary.DEFAULT} />
                <AppText variant="caption" color={colors.text.body}>{p.rating.toFixed(1).replace('.', ',')}</AppText>
                {meta ? <AppText variant="caption" color={colors.text.muted}>·</AppText> : null}
              </>
            ) : null}
            {meta ? <AppText variant="caption" color={colors.text.muted} numberOfLines={1} style={styles.flex}>{meta}</AppText> : null}
          </View>
        </View>
        {p.onOpenAdmin && (
          <AppPressable onPress={p.onOpenAdmin} style={styles.iconBtn} accessibilityLabel="Administration">
            <ShieldCheck size={20} color={colors.text.DEFAULT} />
          </AppPressable>
        )}
        <AppPressable onPress={p.onOpenSettings} style={styles.iconBtn} accessibilityLabel="Paramètres">
          <Settings size={20} color={colors.text.DEFAULT} />
        </AppPressable>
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
        <View style={styles.flex}>
          <AppText variant="bodyStrong">Invitez vos proches</AppText>
          <AppText variant="caption" color={colors.text.body}>Un lien prêt à envoyer sur WhatsApp.</AppText>
        </View>
        <AppPressable onPress={invite} style={styles.inviteBtn} accessibilityLabel="Inviter sur WhatsApp">
          <WhatsAppIcon size={16} color={colors.text.inverse} />
          <AppText variant="label" color={colors.text.inverse}>Inviter</AppText>
        </AppPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing[4], gap: 14, paddingBottom: spacing[4] },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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
  name: { flexShrink: 1, fontSize: 20, fontFamily: typography.families.extrabold },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  iconBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, minWidth: 0, backgroundColor: colors.bg.surface, borderRadius: 18, padding: 14, gap: 4 },
  tileLabel: { fontSize: 14, marginTop: 4 },
  invite: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primary[50], borderRadius: 18, padding: 14 },
  inviteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.status.successDark,
  },
});
