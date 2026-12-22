import React from 'react';
import { View, StyleSheet } from 'react-native';
import {
  Bell,
  BellRing,
  Bike,
  ChevronRight,
  CreditCard,
  FileText,
  HelpCircle,
  Info,
  LogOut,
  MapPin,
  MessageCircleQuestion,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Truck,
  UserPlus,
  Wallet,
  Zap,
} from 'lucide-react-native';
import { colors, spacing, typography, AppText, AppPressable, WhatsAppIcon } from '@daloa/ui';
import { openWhatsAppBot } from '../../lib/whatsappBot';

export type Row = {
  label: string;
  value?: string;
  icon: React.ComponentType<any>;
  onPress: () => void;
  danger?: boolean;
};

/** Le robot : même entrée pour les visiteurs et les comptes connectés. */
export const BOT_ROW: Row = {
  label: 'Acheter et vendre sur WhatsApp',
  icon: ({ size }) => <WhatsAppIcon size={size} color="#128C4B" />,
  onPress: () => openWhatsAppBot(),
};

interface ProfileMenuSectionsProps {
  district?: string | null;
  payoutLabel?: string | null;
  isPro?: boolean;
  showBoosts?: boolean;
  onOpenRevenue: () => void;
  onOpenPayoutSettings: () => void;
  onOpenDeliverers: () => void;
  onShareShop: () => void;
  onOpenPacks?: () => void;
  onOpenProCarousel?: () => void;
  onOpenExpress: () => void;
  onOpenNotifications: () => void;
  onOpenAlerts: () => void;
  unreadNotifications?: number;
  onOpenAddress: () => void;
  onOpenAccountSettings: () => void;
  onJoinDelivery: () => void;
  onOpenHelp: () => void;
  onOpenFaq: () => void;
  onOpenDisputes: () => void;
  onOpenAbout: () => void;
  onOpenTerms: () => void;
  onLogout: () => void;
}

/**
 * Bas de l'onglet Moi : toutes les entrées dans le même style de liste que
 * la maquette (icône simple, libellé, valeur à droite, chevron), rangées
 * en quatre groupes courts.
 */
export const ProfileMenuSections: React.FC<ProfileMenuSectionsProps> = (p) => {
  const sell: Row[] = [
    { label: 'Revenus et retraits', icon: Wallet, onPress: p.onOpenRevenue },
    { label: 'Compte de retrait', value: p.payoutLabel || 'À ajouter', icon: CreditCard, onPress: p.onOpenPayoutSettings },
    { label: 'Mes livreurs', icon: Truck, onPress: p.onOpenDeliverers },
    { label: 'Partager ma boutique', icon: Share2, onPress: p.onShareShop },
  ];
  if (p.showBoosts && p.onOpenPacks) sell.push({ label: 'Crédits de boost', icon: Zap, onPress: p.onOpenPacks });
  if (p.isPro && p.onOpenProCarousel) sell.push({ label: "Affiche sur l'accueil", icon: Sparkles, onPress: p.onOpenProCarousel });

  const everyday: Row[] = [
    {
      label: 'Notifications',
      value: p.unreadNotifications ? `${p.unreadNotifications} non lue${p.unreadNotifications > 1 ? 's' : ''}` : undefined,
      icon: Bell,
      onPress: p.onOpenNotifications,
    },
    { label: 'Alertes de recherche', icon: BellRing, onPress: p.onOpenAlerts },
    { label: 'Envoyer un colis', value: 'Express', icon: Bike, onPress: p.onOpenExpress },
    { label: 'Mon quartier', value: p.district || 'À choisir', icon: MapPin, onPress: p.onOpenAddress },
    { label: 'Paramètres', icon: Settings, onPress: p.onOpenAccountSettings },
    { label: 'Devenir livreur', value: 'DaloaDelivery', icon: UserPlus, onPress: p.onJoinDelivery },
  ];

  const help: Row[] = [
    BOT_ROW,
    { label: 'Aide et support', icon: HelpCircle, onPress: p.onOpenHelp },
    { label: 'Questions fréquentes', icon: MessageCircleQuestion, onPress: p.onOpenFaq },
    { label: 'Paiement protégé et litiges', icon: Shield, onPress: p.onOpenDisputes },
    { label: 'À propos', icon: Info, onPress: p.onOpenAbout },
    { label: "Conditions d'utilisation", icon: FileText, onPress: p.onOpenTerms },
  ];

  return (
    <View style={styles.container}>
      <Group title="VENDRE" rows={sell} />
      <Group title="AU QUOTIDIEN" rows={everyday} />
      <Group title="AIDE" rows={help} />
      <Group rows={[{ label: 'Se déconnecter', icon: LogOut, onPress: p.onLogout, danger: true }]} />
    </View>
  );
};

export function Group({ title, rows }: { title?: string; rows: Row[] }) {
  return (
    <View style={styles.group}>
      {title ? (
        <AppText variant="label" color={colors.text.muted} style={styles.title}>{title}</AppText>
      ) : null}
      <View style={styles.card}>
        {rows.map(({ label, value, icon: Icon, onPress, danger }, i) => (
          <AppPressable key={label} onPress={onPress} style={[styles.row, i > 0 && styles.rowBorder]} accessibilityLabel={label}>
            <Icon size={20} color={danger ? colors.status.error : colors.text.body} />
            <AppText variant="body" color={danger ? colors.status.error : colors.text.DEFAULT} style={styles.label} numberOfLines={1}>
              {label}
            </AppText>
            {value ? (
              <AppText variant="caption" color={colors.text.muted} numberOfLines={1} style={styles.value}>{value}</AppText>
            ) : null}
            {!danger && <ChevronRight size={18} color={colors.text.subtle} />}
          </AppPressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing[4], gap: spacing[4], marginBottom: spacing[6] },
  group: { gap: spacing[2] },
  title: { fontSize: 13, fontFamily: typography.families.bold },
  card: { backgroundColor: colors.bg.surface, borderRadius: 18, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  label: { flex: 1, minWidth: 0, fontSize: 15 },
  value: { maxWidth: '40%' },
});
