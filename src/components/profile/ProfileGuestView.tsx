import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FileText, Heart, HelpCircle, Info, MessageCircleQuestion, Package, Shield, Tag } from 'lucide-react-native';
import { colors, spacing, AppText, Button } from '@daloa/ui';
import { useFavorites } from '../../context/FavoritesContext';
import { BOT_ROW, Group } from './ProfileMenuSections';
import { MarketPattern } from '../common/MarketPattern';

/** Onglet Moi sans compte : se connecter, puis les mêmes listes que le profil connecté. */
export const ProfileGuestView: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { favoriteIds } = useFavorites();
  const go = (path: string) => () => router.push(path as any);

  return (
    <View style={styles.container}>
    <MarketPattern />
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing[5] }]}
    >
      <View>
        <AppText variant="h2">Bienvenue</AppText>
        <AppText variant="body" color={colors.text.muted} style={styles.intro}>
          Connectez-vous pour suivre vos commandes, écrire aux vendeurs et vendre.
        </AppText>
      </View>
      <View style={styles.buttons}>
        <Button title="Se connecter" variant="market" size="lg" onPress={go('/auth/login')} />
        <Button title="Créer un compte" variant="soft" size="lg" onPress={go('/auth/register')} />
      </View>

      <Group
        rows={[
          { label: 'Mes favoris', value: favoriteIds.size > 0 ? String(favoriteIds.size) : undefined, icon: Heart, onPress: go('/favorites') },
          { label: 'Mes commandes', icon: Package, onPress: go('/auth/login') },
          { label: 'Vendre un article', icon: Tag, onPress: go('/auth/login') },
        ]}
      />
      <Group
        title="AIDE"
        rows={[
          BOT_ROW,
          { label: 'Aide et support', icon: HelpCircle, onPress: go('/legal/help') },
          { label: 'Questions fréquentes', icon: MessageCircleQuestion, onPress: go('/legal/faq') },
          { label: 'Paiement protégé et litiges', icon: Shield, onPress: go('/legal/how-it-works') },
          { label: 'À propos', icon: Info, onPress: go('/legal/about') },
          { label: "Conditions d'utilisation", icon: FileText, onPress: go('/legal/terms') },
        ]}
      />
    </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  content: { paddingHorizontal: spacing[4], paddingBottom: spacing[10], gap: spacing[4] },
  intro: { marginTop: spacing[1] },
  buttons: { gap: spacing[2] },
});

export default ProfileGuestView;
