import React, { useState } from 'react';
import { StyleSheet, View, ViewStyle, StyleProp } from 'react-native';
import { useRouter } from 'expo-router';
import { MoreVertical } from 'lucide-react-native';
import { AppPressable, AppText, BottomSheet, Button, colors, radii, spacing } from '@daloa/ui';
import { REPORT_REASONS, userBlocksService } from '@daloa/api';

interface PersonMenuProps {
  userId?: string;
  personId: string;
  personName: string;
  returnTo: string;
  isBlocked: boolean;
  setBlocked: (next: boolean) => Promise<void>;
  style?: StyleProp<ViewStyle>;
}

type Step = 'menu' | 'report' | 'block' | 'done';

/** Bouton « … » d'une personne : la signaler ou la bloquer. */
export const PersonMenu: React.FC<PersonMenuProps> = ({
  userId,
  personId,
  personName,
  returnTo,
  isBlocked,
  setBlocked,
  style,
}) => {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState<Step>('menu');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const open = () => {
    if (!userId) {
      router.push({ pathname: '/auth/login', params: { returnTo } } as any);
      return;
    }
    setStep('menu');
    setVisible(true);
  };

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await action();
      setMessage(done);
    } catch {
      setMessage('Ça n’a pas marché. Vérifiez votre connexion et réessayez.');
    } finally {
      setStep('done');
      setBusy(false);
    }
  };

  const row = (label: string, onPress: () => void, danger = false) => (
    <AppPressable key={label} onPress={onPress} disabled={busy} style={styles.row} accessibilityRole="button">
      <AppText variant="body" color={danger ? colors.status.errorDark : colors.text.DEFAULT}>{label}</AppText>
    </AppPressable>
  );

  const title = step === 'report' ? `Signaler ${personName}` : step === 'block' ? `Bloquer ${personName} ?` : personName;

  return (
    <>
      <AppPressable onPress={open} style={[styles.button, style]} accessibilityRole="button" accessibilityLabel={`Signaler ou bloquer ${personName}`}>
        <MoreVertical size={20} color={colors.text.DEFAULT} />
      </AppPressable>

      <BottomSheet visible={visible} onClose={() => setVisible(false)} title={title}>
        {step === 'menu' && (
          <View>
            {row('Signaler à l’équipe DaloaMarket', () => setStep('report'))}
            {isBlocked
              ? row('Débloquer', () => run(() => setBlocked(false), 'Personne débloquée.'))
              : row('Bloquer', () => setStep('block'), true)}
          </View>
        )}

        {step === 'report' && (
          <View>
            <AppText variant="body" color={colors.text.muted}>
              Que se passe-t-il ? La personne ne saura pas que c’est vous.
            </AppText>
            {REPORT_REASONS.map((reason) =>
              row(reason, () =>
                run(() => userBlocksService.reportUser(userId!, personId, reason), 'Signalement envoyé. Merci.')
              )
            )}
          </View>
        )}

        {step === 'block' && (
          <View style={styles.block}>
            <AppText variant="body" color={colors.text.muted}>
              Vous ne pourrez plus vous écrire sur DaloaMarket. Vos commandes en cours continuent. Vous pourrez débloquer
              cette personne quand vous voulez.
            </AppText>
            <Button
              title="Bloquer"
              variant="danger"
              size="lg"
              loading={busy}
              onPress={() => run(() => setBlocked(true), 'Personne bloquée.')}
              fullWidth
            />
            <Button title="Annuler" variant="ghost" size="md" onPress={() => setVisible(false)} fullWidth />
          </View>
        )}

        {step === 'done' && (
          <View style={styles.block}>
            <AppText variant="body">{message}</AppText>
            <Button title="Fermer" variant="outline" size="lg" onPress={() => setVisible(false)} fullWidth />
          </View>
        )}
      </BottomSheet>
    </>
  );
};

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: radii.lg, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 52, justifyContent: 'center' },
  block: { gap: spacing[3] },
});
