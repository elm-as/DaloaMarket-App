import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, radii, spacing, AppText, AppPressable, useAccent } from '@daloa/ui';
import { Shield, ArrowLeft, CheckCircle2 } from 'lucide-react-native';
import { PRIVACY_SECTIONS, PRIVACY_LAST_UPDATE } from '../../src/legal/privacy-data';

import { lightHero } from '../../src/components/common/lightHero';
export default function PrivacyScreen() {
  const router = useRouter();
  const accent = useAccent();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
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
            <AppText variant="overline" color={colors.text.muted}>
              Vos données & Vie Privée
            </AppText>
            <AppText variant="title" color={colors.text.DEFAULT}>
              Politique de Confidentialité
            </AppText>
          </View>
          <View style={styles.iconCircle}>
            <Shield size={18} color={colors.text.muted} />
          </View>
        </View>

        <View style={styles.metaBadge}>
          <AppText variant="caption" color={colors.text.DEFAULT} style={styles.metaText}>
            Dernière mise à jour : {PRIVACY_LAST_UPDATE} • Daloa, Côte d'Ivoire
          </AppText>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          {PRIVACY_SECTIONS.map((section, idx) => {
            const isLast = idx === PRIVACY_SECTIONS.length - 1;

            return (
              <View key={section.id} style={[styles.section, !isLast && styles.sectionDivider]}>
                <View style={styles.sectionHeader}>
                  <View style={styles.numberBadge}>
                    <AppText variant="bodyStrong" color={accent[700]}>
                      {section.number}
                    </AppText>
                  </View>
                  <View style={styles.headerTextWrap}>
                    <AppText variant="bodyStrong" color={colors.text.DEFAULT}>
                      {section.title}
                    </AppText>
                    <AppText variant="caption" color={colors.text.muted}>
                      {section.summary}
                    </AppText>
                  </View>
                </View>

                <View style={styles.sectionBody}>
                  {section.paragraphs.map((p, pIdx) => (
                    <AppText key={pIdx} variant="caption" color={colors.text.DEFAULT} style={styles.paragraph}>
                      {p}
                    </AppText>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <View style={styles.bulletsWrap}>
                      {section.bullets.map((b, bIdx) => (
                        <View key={bIdx} style={styles.bulletRow}>
                          <CheckCircle2 size={13} color={accent[600]} style={styles.bulletIcon} />
                          <AppText variant="caption" color={colors.text.DEFAULT} style={styles.bulletText}>
                            {b}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
        <View style={{ height: insets.bottom + spacing[6] }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.DEFAULT,
  },
  hero: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
    paddingBottom: spacing[4],
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.lg,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitles: {
    flex: 1,
    marginHorizontal: spacing[3],
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: radii.lg,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaBadge: {
    marginTop: spacing[3],
    backgroundColor: 'rgba(0,0,0,0.15)',
    paddingVertical: spacing[1],
    paddingHorizontal: spacing[3],
    borderRadius: radii.full,
    alignSelf: 'flex-start',
  },
  metaText: {
    fontSize: 11,
  },
  scrollContent: {
    padding: spacing[4],
  },
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.xl,
    padding: spacing[3],
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
  section: {
    paddingVertical: spacing[3],
  },
  sectionDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing[2],
  },
  numberBadge: {
    width: 26,
    height: 26,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 127, 0, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing[3],
  },
  headerTextWrap: {
    flex: 1,
  },
  sectionBody: {
    paddingLeft: spacing[8],
    gap: spacing[2],
  },
  paragraph: {
    lineHeight: 18,
    color: '#374151',
  },
  bulletsWrap: {
    marginTop: spacing[1],
    gap: spacing[1],
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bulletIcon: {
    marginTop: 2,
    marginRight: spacing[2],
  },
  bulletText: {
    flex: 1,
    lineHeight: 17,
    color: '#4B5563',
  },
});
