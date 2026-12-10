import React, { useEffect, useState } from 'react';
import { Share, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { X } from 'lucide-react-native';
import { AppPressable, AppText, colors, spacing, typography } from '@daloa/ui';
import { SecureStorageAdapter } from '@daloa/utils';
import { festiveKey, festivePhase, festiveYear } from '../../lib/season';

type Variant = 'market' | 'driver';
const SITES: Record<Variant, string> = {
  market: 'https://daloamarket.com',
  driver: 'https://delivery.daloamarket.com',
};
const CLOSED_KEY = 'festive_card_closed';

function Baubles() {
  return (
    <Svg width={96} height={88} viewBox="0 0 96 88">
      {[
        { x: 20, len: 30, r: 11, c: '#E53935' },
        { x: 50, len: 46, r: 13, c: '#43A047' },
        { x: 78, len: 22, r: 10, c: '#FFB300' },
      ].map((b) => (
        <React.Fragment key={b.x}>
          <Line x1={b.x} y1={0} x2={b.x} y2={b.len} stroke="#BDBDBD" strokeWidth={1} />
          <Rect x={b.x - 3} y={b.len - 1} width={6} height={4} rx={1} fill="#9E9E9E" />
          <Circle cx={b.x} cy={b.len + 3 + b.r} r={b.r} fill={b.c} />
          <Circle cx={b.x - b.r / 3} cy={b.len + 3 + b.r / 1.6} r={b.r / 4} fill="#FFFFFF" opacity={0.55} />
        </React.Fragment>
      ))}
    </Svg>
  );
}

function copyFor(variant: Variant, isNoel: boolean, year: number, name?: string) {
  const site = SITES[variant];
  const title = isNoel
    ? name ? `Joyeux Noël, ${name} !` : 'Joyeux Noël !'
    : name ? `Bonne année ${year}, ${name} !` : `Bonne année ${year} !`;
  if (variant === 'driver') {
    return {
      title,
      text: isNoel
        ? 'Merci pour chaque colis livré à Daloa cette année. Roulez prudemment pendant les fêtes.'
        : `Santé, sécurité sur la route et de belles courses en ${year}. Merci d’être là.`,
      share: `${isNoel ? 'Joyeux Noël ! 🎄' : `Bonne année ${year} ! 🎉`} Je livre à Daloa avec DaloaDelivery. Tu as une moto ou un vélo ? Inscris-toi : ${site}`,
    };
  }
  return {
    title,
    text: isNoel
      ? 'Toute l’équipe DaloaMarket vous souhaite de belles fêtes en famille. Merci de faire vivre le commerce de Daloa avec nous.'
      : `Santé, réussite et bonnes affaires pour ${year}. Merci d’avoir acheté et vendu à Daloa avec nous cette année.`,
    share: isNoel
      ? `Joyeux Noël ! 🎄 Je vous souhaite de belles fêtes en famille. À Daloa, on achète et on vend sur DaloaMarket : ${site}`
      : `Bonne année ${year} ! 🎉 Santé, réussite et bonnes affaires. À Daloa, on achète et on vend sur DaloaMarket : ${site}`,
  };
}

/**
 * Carte de vœux pendant les fêtes : « Joyeux Noël » jusqu'au 26 décembre, puis
 * « Bonne année 2027 ». Au prénom de la personne, à partager. Fermée, elle ne
 * revient qu'à la phase suivante. Mêmes textes que les sites.
 */
export function FestiveGreetingCard({
  variant,
  firstName,
  style,
}: {
  variant: Variant;
  firstName?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const phase = festivePhase();
  const key = festiveKey();
  const [closed, setClosed] = useState<boolean | null>(null);

  useEffect(() => {
    SecureStorageAdapter.getItem(CLOSED_KEY)
      .then((v) => setClosed(v === key))
      .catch(() => setClosed(false));
  }, [key]);

  if (!phase || closed !== false) return null;

  const year = festiveYear();
  const isNoel = phase === 'noel';
  const name = firstName?.trim().split(/\s+/)[0] || undefined;
  const c = copyFor(variant, isNoel, year, name);

  const close = () => {
    setClosed(true);
    void SecureStorageAdapter.setItem(CLOSED_KEY, key);
  };

  return (
    <View style={[styles.card, style]}>
      <AppPressable onPress={close} rippleBorderless style={styles.close} accessibilityLabel="Fermer la carte de vœux">
        <X size={16} color={colors.text.muted} />
      </AppPressable>
      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="caption" color={colors.primary[700]} style={styles.kicker}>
            {isNoel ? 'NOËL À DALOA' : `NOUVEL AN ${year}`}
          </AppText>
          <AppText variant="h2">{c.title}</AppText>
          <AppText variant="body" color={colors.text.body}>{c.text}</AppText>
          <AppPressable
            onPress={() => Share.share({ message: c.share }).catch(() => {})}
            style={styles.shareBtn}
            accessibilityLabel="Envoyer mes vœux"
          >
            <AppText variant="label">Envoyer mes vœux</AppText>
          </AppPressable>
        </View>
        {isNoel ? (
          <Baubles />
        ) : (
          <View style={styles.year}>
            <AppText style={styles.yearText}>{year}</AppText>
            <AppText style={[styles.spark, { left: 2, top: 10, color: '#FFB300' }]}>✦</AppText>
            <AppText style={[styles.spark, { right: 0, bottom: 14, color: '#E53935', fontSize: 13 }]}>✦</AppText>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FFE0B2',
    backgroundColor: '#FFF8EE',
    padding: spacing[4],
    marginHorizontal: spacing[4],
    marginBottom: spacing[3],
  },
  close: { position: 'absolute', right: 2, top: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingRight: spacing[4] },
  flex: { flex: 1, minWidth: 0, gap: 4 },
  kicker: { fontFamily: typography.families.bold, letterSpacing: 0.5 },
  shareBtn: {
    alignSelf: 'flex-start',
    marginTop: spacing[2],
    minHeight: 44,
    paddingHorizontal: spacing[4],
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: colors.bg.surface,
    justifyContent: 'center',
  },
  year: { width: 96, height: 88, alignItems: 'center', justifyContent: 'center' },
  yearText: { fontSize: 32, fontFamily: typography.families.black, color: '#FF9800' },
  spark: { position: 'absolute', fontSize: 18 },
});
