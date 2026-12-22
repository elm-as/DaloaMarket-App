import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { authService } from '@daloa/api';
import { colors, radii, spacing, typography, Button, AppText, AppPressable, showAlert } from '@daloa/ui';
import { AlertTriangle, Trash2, ArrowLeft } from 'lucide-react-native';
import { Haptics } from '@daloa/utils';

import { lightHero } from '../../src/components/common/lightHero';
const CONFIRM_WORD = 'SUPPRIMER';

const CONSEQUENCES = [
  'Vos annonces sont retirées de la vitrine et votre boutique est effacée.',
  'Votre nom, téléphone, photo et coordonnées de paiement sont effacés.',
  'Votre accès est révoqué définitivement : vous ne pourrez plus vous reconnecter.',
  'Vos commandes et vos paiements sont conservés sans votre identité : la loi impose de garder ces écritures, et elles font foi en cas de litige.',
  'Cette action est irréversible.',
];

export default function DeleteAccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const canDelete = confirmText.trim().toUpperCase() === CONFIRM_WORD;

  const handleDelete = () => {
    if (!canDelete) return;

    const performDelete = async () => {
      try {
        setIsDeleting(true);
        const result = await authService.deleteAccount();
        Haptics.warning();
        showAlert(
          result === 'deleted' ? 'Compte supprimé' : 'Demande enregistrée',
          result === 'deleted'
            ? 'Vos données personnelles ont été effacées et votre accès révoqué.'
            : 'La suppression n’a pas pu se faire tout de suite. Notre équipe la termine sous 7 jours.',
          [{ text: 'OK', onPress: () => router.replace('/(tabs)' as any) }]
        );
      } catch {
        showAlert(
          'Compte non supprimé',
          'Vérifiez votre connexion et réessayez. Si ça continue, écrivez-nous depuis Aide et support.'
        );
      } finally {
        setIsDeleting(false);
      }
    };

    showAlert(
      'Supprimer définitivement ?',
      'Votre compte et toutes vos données seront supprimés. Cette action ne peut pas être annulée.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: performDelete,
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      {/* Hero danger */}
      <View style={[styles.hero, lightHero]}>
        <View style={styles.heroTop}>
          <AppPressable
            onPress={() => router.back()}
            rippleBorderless
            style={styles.backBtn}
            accessibilityLabel="Retour"
          >
            <ArrowLeft size={18} color={colors.text.DEFAULT} />
          </AppPressable>
          <View style={styles.heroTitles}>
            <AppText variant="overline" style={styles.overlineText}>
              Zone de danger
            </AppText>
            <AppText variant="title" style={styles.titleText}>
              Supprimer le compte
            </AppText>
          </View>
          <View style={styles.iconCircle}>
            <AlertTriangle size={18} color={colors.status.error} />
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.iconBox}>
            <AlertTriangle size={36} color={colors.status.error} />
          </View>

          <AppText variant="h2" center>
            Suppression du compte
          </AppText>
          <AppText variant="body" color={colors.text.muted} center style={styles.intro}>
            Avant de continuer, sachez ce que cela implique :
          </AppText>

          <View style={styles.consequencesCard}>
            {CONSEQUENCES.map((c) => (
              <View key={c} style={styles.consequenceRow}>
                <Trash2 size={14} color={colors.status.error} />
                <AppText variant="body" color={colors.text.body} style={styles.consequenceText}>
                  {c}
                </AppText>
              </View>
            ))}
          </View>

          <AppText variant="label" color={colors.text.body} style={styles.confirmLabel}>
            Pour confirmer, tapez « {CONFIRM_WORD} » ci-dessous
          </AppText>
          <TextInput
            value={confirmText}
            onChangeText={setConfirmText}
            placeholder={CONFIRM_WORD}
            placeholderTextColor={colors.text.subtle}
            autoCapitalize="characters"
            autoCorrect={false}
            style={[styles.input, canDelete && styles.inputReady]}
          />

          <Button
            title="Supprimer définitivement mon compte"
            variant="danger"
            size="lg"
            disabled={!canDelete || isDeleting}
            loading={isDeleting}
            onPress={handleDelete}
            fullWidth
            style={styles.deleteBtn}
          />
          <Button
            title="Annuler"
            variant="ghost"
            size="md"
            onPress={() => router.back()}
            fullWidth
          />

          <View style={{ height: insets.bottom + spacing[6] }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.DEFAULT,
  },
  flex1: {
    flex: 1,
  },
  hero: {
    paddingHorizontal: spacing[3],
    paddingTop: spacing[2],
    paddingBottom: spacing[5],
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroTop: {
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
  overlineText: {
    color: colors.status.errorDark,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  titleText: {
    color: '#FFFFFF',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: spacing[4],
    alignItems: 'center',
  },
  iconBox: {
    width: 72,
    height: 72,
    borderRadius: radii.full,
    backgroundColor: colors.status.errorLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing[4],
    borderWidth: 1,
    borderColor: colors.status.errorBorder,
  },
  intro: {
    marginTop: spacing[2],
    marginBottom: spacing[4],
  },
  consequencesCard: {
    width: '100%',
    padding: spacing[4],
    backgroundColor: colors.status.errorLight,
    borderWidth: 1,
    borderColor: colors.status.errorBorder,
    borderRadius: radii.xl,
    gap: spacing[2],
    marginBottom: spacing[4],
  },
  consequenceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
  },
  consequenceText: {
    flex: 1,
  },
  confirmLabel: {
    alignSelf: 'flex-start',
    marginBottom: spacing[2],
  },
  input: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: colors.border.strong,
    borderRadius: radii.lg,
    paddingHorizontal: spacing[3],
    height: 48,
    fontSize: typography.sizes.base,
    fontFamily: typography.families.bold,
    color: colors.text.DEFAULT,
    backgroundColor: colors.bg.surface,
    letterSpacing: 2,
  },
  inputReady: {
    borderColor: colors.status.error,
    backgroundColor: colors.status.errorLight,
  },
  deleteBtn: {
    marginTop: spacing[4],
    marginBottom: spacing[2],
    width: '100%',
  },
});
