import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Smartphone, Store, Tag, TrendingUp } from 'lucide-react-native';
import { AppPressable, AppText, BottomSheet, Button, colors, spacing } from '@daloa/ui';
import { getSupportWhatsAppUrl } from '@daloa/config';
import { formatDate } from '@daloa/utils';
import { useAuth } from '../../context/AuthContext';

/** Le paiement à la livraison est-il en pause sur ce compte ? */
export function useCodPaused(): { paused: boolean; until: string | null } {
  const { profile } = useAuth();
  const until = (profile as any)?.cod_blocked_until as string | null | undefined;
  const paused = !!until && new Date(until).getTime() > Date.now();
  return { paused, until: paused ? until! : null };
}

/** Maquette « Compte suspendu » : ce qui est en pause, et ce qu'on peut encore faire. */
export function CodPausedSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { until } = useCodPaused();
  const options = [
    { icon: Smartphone, text: 'Commander en payant par Mobile Money' },
    { icon: Store, text: 'Retirer en boutique' },
    { icon: Tag, text: 'Vendre normalement' },
  ];
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Commandes en espèces en pause">
      <View style={styles.body}>
        <AppText variant="body" color={colors.text.body}>
          Plusieurs colis ont été refusés à la porte. Pour protéger les vendeurs et les livreurs, le paiement à la livraison est en pause sur votre compte
          {until ? ` jusqu’au ${formatDate(until)}` : ''}.
        </AppText>

        <AppText variant="label" color={colors.text.muted}>CE QUE VOUS POUVEZ FAIRE</AppText>
        <View style={styles.card}>
          {options.map(({ icon: Icon, text }, i) => (
            <View key={text} style={[styles.row, i > 0 && styles.divider]}>
              <Icon size={20} color={colors.status.successDark} />
              <AppText variant="body" style={styles.flex}>{text}</AppText>
            </View>
          ))}
        </View>

        <View style={styles.tip}>
          <TrendingUp size={18} color={colors.primary[700]} />
          <AppText variant="caption" color={colors.text.body} style={styles.flex}>
            Votre fiabilité remonte à chaque commande réussie.
          </AppText>
        </View>

        <Button title="Continuer mes achats" variant="market" size="lg" onPress={onClose} fullWidth />
        <AppPressable
          onPress={() => Linking.openURL(getSupportWhatsAppUrl('Bonjour, je conteste la pause du paiement à la livraison sur mon compte.'))}
          style={styles.link}
          accessibilityLabel="Contester auprès du support"
        >
          <AppText variant="label" color={colors.text.muted}>Ce n’est pas juste ? </AppText>
          <AppText variant="label" color={colors.primary[700]}>Contester</AppText>
        </AppPressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing[3] },
  card: { borderRadius: 16, borderWidth: 1, borderColor: colors.border.subtle, backgroundColor: colors.bg.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 52 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  flex: { flex: 1, minWidth: 0 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, backgroundColor: colors.primary[50] },
  link: { flexDirection: 'row', justifyContent: 'center', paddingVertical: 10 },
});
