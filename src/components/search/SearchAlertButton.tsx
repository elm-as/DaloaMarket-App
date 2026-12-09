import React from 'react';
import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { BellPlus, BellRing, ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';
import { colors, spacing, radii, AppText, AppPressable, Button, showAlert } from '@daloa/ui';
import { useSearchAlerts, useSearchAlertMutations } from '@daloa/api';
import { Haptics } from '@daloa/utils';

interface Props {
  userId?: string | null;
  query: string;
  category?: string | null;
  district?: string | null;
  maxPrice?: number | null;
  /** « card » : carte de fin de liste de la maquette Explorer. */
  variant?: 'row' | 'card';
}

/** « Me prévenir » sous la recherche : crée une alerte sur les nouvelles annonces. */
export const SearchAlertButton: React.FC<Props> = ({ userId, query, category, district, maxPrice, variant = 'row' }) => {
  const router = useRouter();
  const { data: alerts = [] } = useSearchAlerts(userId);
  const { create } = useSearchAlertMutations(userId);
  const q = query.trim();
  if (q.length < 2) return null;

  const existing = alerts.find((a) => a.query.trim().toLowerCase() === q.toLowerCase());

  const onPress = () => {
    if (!userId) {
      router.push({ pathname: '/auth/login', params: { returnTo: '/(tabs)/search' } } as any);
      return;
    }
    if (existing) {
      router.push('/alerts' as any);
      return;
    }
    Haptics.success();
    create.mutate(
      { query: q, category, district, maxPrice },
      {
        onError: (e: any) =>
          showAlert('Alerte non créée', e?.message?.includes('10 alertes') ? e.message : 'Réessayez dans un instant.'),
      }
    );
  };

  if (variant === 'card') {
    return (
      <View style={styles.card}>
        {existing ? <BellRing size={22} color={colors.status.successDark} /> : <BellPlus size={22} color={colors.primary[700]} />}
        <AppText variant="bodyStrong" style={styles.center}>
          {existing ? `Alerte active pour « ${q} »` : 'Pas trouvé ce qu’il vous faut ?'}
        </AppText>
        <AppText variant="caption" color={colors.text.muted} style={styles.center}>
          {existing
            ? 'Vous serez prévenu dès qu’une nouvelle annonce arrive.'
            : `On vous prévient dès qu’une nouvelle annonce « ${q} » arrive.`}
        </AppText>
        <Button
          title={existing ? 'Gérer mes alertes' : 'Créer l’alerte'}
          variant={existing ? 'secondary' : 'market'}
          onPress={onPress}
          loading={create.isPending}
          style={styles.cardBtn}
        />
      </View>
    );
  }

  return (
    <AppPressable
      onPress={onPress}
      disabled={create.isPending}
      style={[styles.row, existing && styles.rowOn]}
      accessibilityLabel={existing ? `Alerte active pour ${q}, gérer mes alertes` : `Me prévenir des nouvelles annonces ${q}`}
    >
      {existing ? <BellRing size={18} color={colors.status.successDark} /> : <BellPlus size={18} color={colors.primary[700]} />}
      <AppText variant="label" color={existing ? colors.status.successDark : colors.primary[700]} style={styles.text} numberOfLines={1}>
        {existing ? `Alerte active pour « ${q} »` : `Me prévenir des nouvelles annonces « ${q} »`}
      </AppText>
      <ChevronRight size={16} color={existing ? colors.status.successDark : colors.primary[700]} />
    </AppPressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: spacing[4],
    marginBottom: spacing[2],
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: colors.primary[50],
  },
  rowOn: { backgroundColor: colors.status.successLight },
  text: { flex: 1 },
  card: {
    alignItems: 'center',
    gap: spacing[1],
    marginHorizontal: spacing[1],
    marginTop: spacing[3],
    marginBottom: spacing[4],
    padding: spacing[4],
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.primary[100],
    backgroundColor: colors.primary[50],
  },
  center: { textAlign: 'center' },
  cardBtn: { marginTop: spacing[2], alignSelf: 'stretch' },
});
