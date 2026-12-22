import React from 'react';
import { View, ScrollView, StyleSheet, Switch } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, radii, spacing, Avatar, AppText, AppPressable, ProBadge, useAccent } from '@daloa/ui';
import {
  Store,
  CreditCard,
  Shield,
  ShieldCheck,
  ChevronRight,
  Trash2,
  ArrowLeft,
  Settings,
  MapPin,
  User,
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useNotificationPrefs, type NotificationPrefKey } from '../../src/hooks/useNotificationPrefs';

// Maquette Réglages, bloc « Être prévenu ». Mêmes textes que le site.
const NOTIF_ROWS: { key: NotificationPrefKey; label: string; sub: string }[] = [
  { key: 'order_updates', label: 'Ma commande avance', sub: 'Vendeur, livreur, livraison' },
  { key: 'price_drops', label: 'Baisses de prix', sub: 'Sur mes favoris' },
  { key: 'weekly_deals', label: 'Bons plans', sub: 'Promos et nouveautés de DaloaMarket' },
];

import { lightHero } from '../../src/components/common/lightHero';
import Constants from 'expo-constants';
import { MarketPattern } from '../../src/components/common/MarketPattern';
export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const accent = useAccent();
  const { user, profile, isAdmin } = useAuth();
  const { prefs, loaded: notifLoaded, toggle: toggleNotif } = useNotificationPrefs();

  const isPro = Boolean(profile?.pro_until && new Date(profile.pro_until) > new Date());
  const displayName = profile?.full_name || user?.email || 'Mon compte';
  const subtitle = profile?.phone || user?.email || '';

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      <MarketPattern />
      {/* Hero banner */}
      <View style={[styles.heroBanner, lightHero]}>
        <View style={styles.heroRow}>
          <AppPressable
            onPress={() => router.back()}
            rippleBorderless
            style={styles.backBtn}
            accessibilityLabel="Retour"
          >
            <ArrowLeft size={18} color={colors.text.DEFAULT} />
          </AppPressable>
          <View style={styles.heroTitles}>
            <AppText variant="h2" color={colors.text.DEFAULT}>
              Paramètres
            </AppText>
          </View>
          <View style={styles.iconCircle}>
            <Settings size={18} color={colors.primary[700]} />
          </View>
        </View>

        {/* Profile card inline in hero (Cliquable vers Informations personnelles) */}
        <AppPressable
          onPress={() => router.push('/settings/account' as any)}
          style={styles.profileCard}
          accessibilityLabel="Modifier mes informations personnelles"
        >
          <Avatar
            name={displayName}
            uri={profile?.avatar_url || undefined}
            size={52}
            isPro={isPro}
          />
          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <AppText variant="bodyStrong" color={colors.text.body} numberOfLines={1} style={styles.profileName}>
                {displayName}
              </AppText>
              {isPro && <ProBadge size="xs" />}
            </View>
            {subtitle ? (
              <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                {subtitle}
              </AppText>
            ) : null}
            {profile?.district ? (
              <View style={styles.districtRow}>
                <MapPin size={11} color={accent[600]} />
                <AppText variant="caption" color={accent[600]} numberOfLines={1}>
                  {profile.district}
                </AppText>
              </View>
            ) : null}
          </View>
          <ChevronRight size={16} color={colors.grey[400]} />
        </AppPressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <AppText variant="overline" color={colors.text.muted} style={styles.sectionLabel}>
          Être prévenu
        </AppText>
        <View style={styles.card}>
          {NOTIF_ROWS.map((r, i) => (
            <View key={r.key} style={[styles.row, i < NOTIF_ROWS.length - 1 && styles.rowBorder]}>
              <View style={styles.rowTitle}>
                <AppText variant="bodyStrong" color={colors.text.body}>{r.label}</AppText>
                <AppText variant="caption" color={colors.text.muted}>{r.sub}</AppText>
              </View>
              <Switch
                value={prefs[r.key]}
                disabled={!notifLoaded}
                onValueChange={() => toggleNotif(r.key)}
                trackColor={{ false: colors.grey[300], true: colors.primary.DEFAULT }}
                thumbColor="#FFFFFF"
                accessibilityLabel={r.label}
              />
            </View>
          ))}
        </View>

        {/* Section Mon compte */}
        <AppText variant="overline" color={colors.text.muted} style={styles.sectionLabel}>
          Mon compte
        </AppText>
        <View style={styles.card}>
          <SettingRow
            icon={<User size={18} color={accent.DEFAULT} />}
            iconBg={accent[50]}
            title="Informations personnelles"
            onPress={() => router.push('/settings/account' as any)}
            isLast
          />
        </View>

        {/* Section boutique */}
        <AppText variant="overline" color={colors.text.muted} style={styles.sectionLabel}>
          Ma boutique
        </AppText>
        <View style={styles.card}>
          <SettingRow
            icon={<Store size={18} color={accent.DEFAULT} />}
            iconBg={accent[50]}
            title="Paramètres de ma boutique"
            onPress={() => router.push('/settings/shop' as any)}
          />
          <SettingRow
            icon={<CreditCard size={18} color={colors.status.successDark} />}
            iconBg={colors.status.successLight}
            title="Compte de retrait Mobile Money"
            onPress={() => router.push('/settings/payout' as any)}
            isLast
          />
        </View>

        {/* Section sécurité */}
        <AppText variant="overline" color={colors.text.muted} style={styles.sectionLabel}>
          Sécurité
        </AppText>
        <View style={styles.card}>
          <SettingRow
            icon={<Shield size={18} color={colors.status.infoDark} />}
            iconBg={colors.status.infoLight}
            title="Sécurité & confidentialité"
            onPress={() => router.push('/legal/privacy' as any)}
            isLast
          />
        </View>

        {/* Section administration — masquée pour les non-admins.
            L'autorisation réelle est appliquée en base, pas par cet affichage. */}
        {isAdmin ? (
          <>
            <AppText variant="overline" color={colors.text.muted} style={styles.sectionLabel}>
              Administration
            </AppText>
            <View style={styles.card}>
              <SettingRow
                icon={<ShieldCheck size={18} color={colors.status.successDark} />}
                iconBg={colors.status.successLight}
                title="Configuration de phase"
                onPress={() => router.push('/admin' as any)}
                isLast
              />
            </View>
          </>
        ) : null}

        {/* Zone danger */}
        <AppText variant="overline" color={colors.status.error} style={styles.sectionLabel}>
          Zone de danger
        </AppText>
        <View style={styles.dangerCard}>
          <SettingRow
            icon={<Trash2 size={18} color={colors.status.error} />}
            iconBg={colors.status.errorLight}
            title="Supprimer mon compte"
            danger
            onPress={() => router.push('/settings/delete-account' as any)}
            isLast
          />
        </View>
        <AppText variant="caption" color={colors.text.subtle} center style={styles.version}>
          Version {Constants.expoConfig?.version ?? ''}
        </AppText>
      </ScrollView>
    </View>
  );
}

function SettingRow({
  icon,
  iconBg,
  title,
  onPress,
  isLast = false,
  danger = false,
}: {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  onPress: () => void;
  isLast?: boolean;
  danger?: boolean;
}) {
  return (
    <AppPressable onPress={onPress} style={[styles.row, !isLast && styles.rowBorder]} accessibilityLabel={title}>
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>{icon}</View>
      <AppText variant="bodyStrong" color={danger ? colors.status.error : colors.text.body} style={styles.rowTitle}>
        {title}
      </AppText>
      <ChevronRight size={18} color={colors.text.subtle} />
    </AppPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.DEFAULT,
  },
  heroBanner: {
    paddingHorizontal: spacing[3],
    paddingTop: spacing[2],
    paddingBottom: spacing[5],
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroTitles: {
    flex: 1,
    marginLeft: spacing[2],
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    padding: spacing[3],
    marginTop: spacing[3],
    gap: spacing[3],
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  profileName: {
    flexShrink: 1,
  },
  scrollContent: {
    padding: spacing[4],
    paddingBottom: spacing[8],
  },
  sectionLabel: {
    marginBottom: spacing[2],
    marginTop: spacing[2],
    paddingHorizontal: 2,
  },
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: spacing[2],
  },
  dangerCard: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.status.errorBorder,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[3] + 2,
    paddingHorizontal: spacing[4],
    gap: spacing[3],
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    flex: 1,
  },
  version: { marginTop: spacing[4] },
  districtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
