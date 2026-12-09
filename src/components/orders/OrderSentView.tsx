import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BellRing, Check, Store } from 'lucide-react-native';
import { AppPressable, AppText, Button, colors, spacing, typography } from '@daloa/ui';
import { formatFCFA, Haptics, isPickupMode } from '@daloa/utils';
import { isFestiveSeason, festiveGreeting } from '../../lib/season';
import { useScreenTop } from '../../hooks/useScreenTop';

interface Props {
  order: any;
  /** Toutes les commandes de la même livraison groupée (plusieurs boutiques). */
  groupOrders?: any[] | null;
  onTrack: () => void;
  onContinue: () => void;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] || 'Le vendeur';
  return `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
}

/** Maquette « Commande envoyée » : affichée une fois, juste après la commande. */
export function OrderSentView({ order, groupOrders, onTrack, onContinue }: Props) {
  const insets = useSafeAreaInsets();
  const top = useScreenTop();
  const orders = groupOrders && groupOrders.length > 1 ? groupOrders : [order];
  const names = Array.from(
    new Set(orders.map((o) => o.seller?.shop_name || o.seller?.full_name?.split(' ')[0]).filter(Boolean))
  ) as string[];
  const total = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const isPickup = isPickupMode(order.delivery_mode);
  const cash = order.payment_method === 'cod' || order.payment_method === 'cash_at_shop';
  const plural = names.length > 1;

  // Proposer les notifications seulement sur téléphone, et seulement si elles sont coupées.
  const [canAskNotif, setCanAskNotif] = useState(false);
  const [notifOn, setNotifOn] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let alive = true;
    import('expo-notifications')
      .then((N) => N.getPermissionsAsync())
      .then((p) => alive && setCanAskNotif(!p.granted))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const askNotif = async () => {
    try {
      const N = await import('expo-notifications');
      const res = await N.requestPermissionsAsync();
      if (res.granted) {
        Haptics.success();
        setNotifOn(true);
      }
    } catch {
      // permission refusée ou indisponible : rien à faire
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: top + spacing[6], paddingBottom: Math.max(insets.bottom, spacing[6]) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.okCircle}>
            <Check size={40} color={colors.text.inverse} strokeWidth={3} />
          </View>
          <AppText variant="h1" style={styles.title}>{isPickup ? 'Réservation envoyée' : 'Commande envoyée'}</AppText>
          <AppText variant="body" color={colors.text.body} center>
            {joinNames(names)} {plural ? 'confirment' : 'confirme'} que tout est dispo, en général en moins de 15 min. On vous prévient.
          </AppText>
          {isFestiveSeason() && (
            <AppText variant="caption" color={colors.primary[700]} center>
              {festiveGreeting()} de toute l’équipe DaloaMarket
            </AppText>
          )}
        </View>

        <View style={styles.card}>
          <AppText variant="caption" color={colors.text.muted}>
            {cash
              ? isPickup ? 'À payer sur place, au retrait' : 'À payer en espèces à la livraison'
              : 'Payé par Mobile Money, bloqué jusqu’à la remise'}
          </AppText>
          <AppText variant="h2" style={styles.amount}>{formatFCFA(total)}</AppText>
          {plural && (
            <View style={styles.shopsRow}>
              <Store size={16} color={colors.text.muted} />
              <AppText variant="caption" color={colors.text.muted} style={styles.flex}>
                {names.length} boutiques, une seule livraison
              </AppText>
            </View>
          )}
        </View>

        {canAskNotif && (
          <View style={styles.notif}>
            <BellRing size={20} color={colors.primary[700]} />
            <AppText variant="body" color={colors.text.body} style={styles.flex}>
              {notifOn ? 'Notifications activées. On vous prévient à chaque étape.' : 'Activez les notifications pour savoir quand le livreur part.'}
            </AppText>
            {!notifOn && (
              <AppPressable onPress={askNotif} style={styles.notifBtn} accessibilityLabel="Activer les notifications">
                <AppText variant="label" color={colors.text.inverse}>Activer</AppText>
              </AppPressable>
            )}
          </View>
        )}

        <View style={styles.actions}>
          <Button title="Suivre ma commande" variant="market" size="lg" onPress={onTrack} fullWidth />
          <Button title="Continuer mes achats" variant="outline" size="lg" onPress={onContinue} fullWidth />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  content: { paddingHorizontal: spacing[4], gap: spacing[4], width: '100%', maxWidth: 560, alignSelf: 'center' },
  hero: { alignItems: 'center', gap: 8 },
  okCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: colors.status.successDark,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  title: { fontSize: 26, lineHeight: 32, fontFamily: typography.families.extrabold },
  card: {
    gap: 4, padding: 16, borderRadius: 18, backgroundColor: colors.bg.surface,
    borderWidth: 1, borderColor: colors.border.subtle,
  },
  amount: { fontSize: 26, fontFamily: typography.families.extrabold },
  shopsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  flex: { flex: 1, minWidth: 0 },
  notif: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16,
    backgroundColor: colors.primary[50],
  },
  notifBtn: { paddingHorizontal: 14, height: 40, borderRadius: 12, justifyContent: 'center', backgroundColor: colors.primary.DEFAULT },
  actions: { gap: spacing[2], marginTop: spacing[2] },
});
