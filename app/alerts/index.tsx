import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, BellRing, Search, Trash2 } from 'lucide-react-native';
import { colors, spacing, AppText, AppPressable, EmptyState, Skeleton } from '@daloa/ui';
import { MARKET_CATEGORIES } from '@daloa/config';
import { useSearchAlerts, useSearchAlertMutations, SearchAlert } from '@daloa/api';
import { formatFCFA, Haptics } from '@daloa/utils';
import { useAuth } from '../../src/context/AuthContext';
import { useScreenTop } from '../../src/hooks/useScreenTop';
import { safeBack } from '../../src/utils/navigation';

function describe(a: SearchAlert): string {
  const cat = a.category ? MARKET_CATEGORIES.find((c) => c.id === a.category)?.name.split(' & ')[0] : null;
  return [cat, a.district, a.max_price ? `max ${formatFCFA(a.max_price)}` : null].filter(Boolean).join(' · ') || 'Tout Daloa';
}

export default function AlertsScreen() {
  const router = useRouter();
  const top = useScreenTop();
  const { user } = useAuth();
  const { data: alerts = [], isLoading } = useSearchAlerts(user?.id);
  const { remove } = useSearchAlertMutations(user?.id);

  return (
    <View style={[styles.root, { paddingTop: top }]}>
      <View style={styles.header}>
        <AppPressable onPress={() => safeBack(router, '/(tabs)/profile')} rippleBorderless style={styles.backBtn} accessibilityLabel="Retour">
          <ArrowLeft size={20} color={colors.text.DEFAULT} />
        </AppPressable>
        <AppText variant="h2" style={styles.title}>Alertes de recherche</AppText>
      </View>

      {!user ? (
        <EmptyState
          icon={<BellRing size={28} color={colors.primary[700]} />}
          title="Soyez prévenu en premier"
          description="Connectez-vous pour recevoir une notification dès qu'une annonce correspond à votre recherche."
          actionTitle="Se connecter"
          onActionPress={() => router.push({ pathname: '/auth/login', params: { returnTo: '/alerts' } } as any)}
        />
      ) : isLoading ? (
        <View style={styles.list}>
          {[0, 1].map((i) => <Skeleton key={i} height={64} borderRadius={16} style={{ marginBottom: 10 }} />)}
        </View>
      ) : alerts.length === 0 ? (
        <EmptyState
          icon={<BellRing size={28} color={colors.primary[700]} />}
          title="Aucune alerte"
          description="Cherchez un article dans Explorer, puis touchez « Me prévenir ». Vous recevrez une notification à chaque nouvelle annonce qui correspond."
          actionTitle="Chercher un article"
          onActionPress={() => router.push('/(tabs)/search' as any)}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <AppText variant="caption" color={colors.text.muted} style={styles.hint}>
            Une notification à chaque nouvelle annonce qui correspond. {alerts.length} sur 10.
          </AppText>
          <View style={styles.card}>
            {alerts.map((a, i) => (
              <View key={a.id} style={[styles.row, i > 0 && styles.rowBorder]}>
                <AppPressable
                  onPress={() => router.push({ pathname: '/(tabs)/search', params: { q: a.query } } as any)}
                  style={styles.rowMain}
                  accessibilityLabel={`Voir les annonces ${a.query}`}
                >
                  <View style={styles.icon}>
                    <Search size={18} color={colors.primary[700]} />
                  </View>
                  <View style={styles.rowText}>
                    <AppText variant="bodyStrong" numberOfLines={1}>« {a.query} »</AppText>
                    <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>{describe(a)}</AppText>
                  </View>
                </AppPressable>
                <AppPressable
                  onPress={() => {
                    Haptics.lightImpact();
                    remove.mutate(a.id);
                  }}
                  rippleBorderless
                  style={styles.delete}
                  accessibilityLabel={`Supprimer l'alerte ${a.query}`}
                >
                  <Trash2 size={18} color={colors.status.error} />
                </AppPressable>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing[4], paddingBottom: spacing[3] },
  backBtn: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bg.surface,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  title: { flex: 1, marginLeft: spacing[2] },
  list: { paddingHorizontal: spacing[4], paddingBottom: spacing[10], width: '100%', maxWidth: 720, alignSelf: 'center' },
  hint: { marginBottom: spacing[2], marginLeft: 4 },
  card: { backgroundColor: colors.bg.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border.subtle, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingVertical: 12, minHeight: 64 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary[50] },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  delete: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: 6 },
});
