import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { usePayoutSettings, usePayoutHistory, payoutService, supabase } from '@daloa/api';
import { useQuery } from '@tanstack/react-query';
import { colors, spacing, StatusPill, EmptyState, AppText, AppPressable, useAccent, typography } from '@daloa/ui';
import { ArrowLeft, ShoppingBag, Wallet } from 'lucide-react-native';
import { safeBack } from '../../src/utils/navigation';
import { useScreenTop } from '../../src/hooks/useScreenTop';
import { formatDate, formatFCFA } from '@daloa/utils';

interface Balance {
  available: number;
  escrow: number;
}

/** Ventes conclues sur les commandes passées ce mois-ci et le mois d'avant (net de commission). */
async function fetchMonthSummary(userId: string) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const { data, error } = await supabase
    .from('orders')
    .select('product_amount, platform_commission, payment_method, created_at')
    .eq('seller_id', userId)
    .in('status', ['delivered', 'completed'])
    .gte('created_at', prevStart.toISOString());
  if (error) throw error;
  const net = (o: any) => Math.max(0, Number(o.product_amount || 0) - Number(o.platform_commission || 0));
  const cur = (data || []).filter((o: any) => new Date(o.created_at) >= start);
  const prev = (data || []).filter((o: any) => new Date(o.created_at) < start);
  return {
    earned: cur.reduce((sum, o) => sum + net(o), 0),
    previous: prev.reduce((sum, o) => sum + net(o), 0),
    sales: cur.length,
    cash: cur.filter((o: any) => o.payment_method === 'cod' || o.payment_method === 'cash_at_shop').length,
    prevMonth: prevStart.toLocaleDateString('fr-FR', { month: 'long' }),
  };
}

export default function RevenueScreen() {
  const router = useRouter();
  const accent = useAccent();
  const insets = useSafeAreaInsets();
  const screenTop = useScreenTop();
  const { user, profile } = useAuth();

  const { data: payoutSettings } = usePayoutSettings(user?.id);
  const { data: payouts, refetch: refetchPayouts } = usePayoutHistory(user?.id);

  const payoutPhone = (profile as any)?.payout_number || payoutSettings?.phone || '';
  const payoutNetwork = (profile as any)?.payout_network || payoutSettings?.network || '';
  const hasPayoutAccount = Boolean(payoutPhone && payoutNetwork);

  const { data: month, refetch: refetchMonth } = useQuery({
    queryKey: ['seller-month-summary', user?.id],
    enabled: Boolean(user?.id),
    queryFn: () => fetchMonthSummary(user!.id),
  });
  const trend =
    month && month.previous > 0 ? Math.round(((month.earned - month.previous) / month.previous) * 100) : null;

  const [balance, setBalance] = useState<Balance>({ available: 0, escrow: 0 });
  const [isLoadingBalance, setIsLoadingBalance] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadBalance = useCallback(async () => {
    if (!user?.id) return;
    try {
      setBalance(await payoutService.getSellerBalance(user.id));
    } catch {
      // conserver dernière valeur
    } finally {
      setIsLoadingBalance(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadBalance();
  }, [loadBalance]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadBalance(), refetchPayouts(), refetchMonth()]);
    setRefreshing(false);
  };

  return (
    <View style={[styles.container, { paddingTop: screenTop }]}>
      <View style={styles.header}>
        <AppPressable onPress={() => safeBack(router, '/seller/my-listings')} style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="h2" style={styles.title}>Revenus</AppText>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + spacing[8] }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={accent.DEFAULT} />}
      >
        <View style={styles.balanceCard}>
          <AppText variant="body" color={colors.text.body}>Disponible à retirer</AppText>
          <AppText style={styles.balance}>{isLoadingBalance ? '…' : formatFCFA(balance.available)}</AppText>
          {balance.escrow > 0 && (
            <AppText variant="caption" color={colors.text.body}>
              + {formatFCFA(balance.escrow)} sous séquestre, libérés 24 h après la livraison
            </AppText>
          )}
          <View style={styles.accountRow}>
            <Wallet size={18} color={colors.primary[700]} />
            <AppText variant="body" style={styles.flex1} numberOfLines={1}>
              {hasPayoutAccount ? `Versé sur ${String(payoutNetwork).toUpperCase()} · ${payoutPhone}` : 'Aucun compte pour recevoir vos gains'}
            </AppText>
            <AppPressable onPress={() => router.push('/settings/payout' as any)} style={styles.linkBtn} accessibilityLabel="Modifier le compte de réception">
              <AppText variant="label" color={colors.primary[700]}>{hasPayoutAccount ? 'Modifier' : 'Ajouter'}</AppText>
            </AppPressable>
          </View>
          <AppText variant="caption" color={colors.text.muted}>
            Versement automatique dès que l'acheteur a reçu sa commande.
          </AppText>
        </View>

        <View style={styles.tiles}>
          <View style={styles.tile}>
            <AppText variant="caption" color={colors.text.muted}>Ce mois</AppText>
            <AppText style={styles.tileValue}>{month ? formatFCFA(month.earned) : '…'}</AppText>
            {trend != null && (
              <AppText variant="caption" color={trend >= 0 ? colors.status.successDark : colors.text.muted}>
                {trend >= 0 ? '+' : ''}{trend} % vs {month!.prevMonth}
              </AppText>
            )}
          </View>
          <View style={styles.tile}>
            <AppText variant="caption" color={colors.text.muted}>Ventes</AppText>
            <AppText style={styles.tileValue}>{month ? month.sales : '…'}</AppText>
            {month && month.cash > 0 && (
              <AppText variant="caption" color={colors.text.muted}>dont {month.cash} en espèces</AppText>
            )}
          </View>
        </View>

        <AppText variant="label" color={colors.text.muted} style={styles.section}>HISTORIQUE</AppText>
        {!payouts || payouts.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag size={28} color={colors.text.subtle} />}
            title="Aucun versement pour l'instant"
            description="Vos versements Mobile Money apparaîtront ici après vos premières ventes livrées."
          />
        ) : (
          <View style={styles.list}>
            {payouts.map((p: any, i: number) => {
              const operator = String(p.withdraw_mode || p.network || 'Mobile Money').toUpperCase();
              const amount = p.amount ?? p.net_amount ?? 0;
              return (
                <View key={p.id} style={[styles.row, i > 0 && styles.rowBorder]}>
                  <View style={styles.rowIcon}>
                    <Wallet size={18} color={colors.status.successDark} />
                  </View>
                  <View style={styles.flex1}>
                    <AppText variant="body" numberOfLines={1}>Versement {operator}</AppText>
                    <AppText variant="caption" color={colors.text.muted}>{formatDate(p.created_at, true)}</AppText>
                  </View>
                  <View style={styles.rowRight}>
                    <AppText variant="bodyStrong" color={colors.status.successDark} style={styles.tnum}>{formatFCFA(amount)}</AppText>
                    <StatusPill status={p.status} size="sm" />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing[4], paddingBottom: spacing[3] },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontFamily: typography.families.extrabold },
  scrollContent: { paddingHorizontal: spacing[4], gap: spacing[3], maxWidth: 720, width: '100%', alignSelf: 'center' },
  balanceCard: { backgroundColor: colors.primary[50], borderRadius: 20, padding: 18, gap: 6 },
  balance: { fontSize: 34, lineHeight: 40, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, fontVariant: ['tabular-nums'] },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, padding: 12, borderRadius: 14, backgroundColor: colors.bg.surface },
  linkBtn: { minHeight: 36, justifyContent: 'center' },
  flex1: { flex: 1, minWidth: 0 },
  section: { fontSize: 13, fontFamily: typography.families.bold, marginTop: spacing[2] },
  list: { backgroundColor: colors.bg.surface, borderRadius: 18, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  rowIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.status.successLight, alignItems: 'center', justifyContent: 'center' },
  rowRight: { alignItems: 'flex-end', gap: 4 },
  tnum: { fontVariant: ['tabular-nums'] },
  tiles: { flexDirection: 'row', gap: spacing[3] },
  tile: { flex: 1, backgroundColor: colors.bg.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border.DEFAULT, padding: 14, gap: 2 },
  tileValue: { fontSize: 22, lineHeight: 28, fontFamily: typography.families.extrabold, color: colors.text.DEFAULT, fontVariant: ['tabular-nums'] },
});
