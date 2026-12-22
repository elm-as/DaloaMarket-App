import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Share, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Gift } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { AppPressable, AppText, colors, spacing, typography } from '@daloa/ui';
import { formatFCFA, Haptics } from '@daloa/utils';
import { GIFT_HINTS, GIFT_PAPERS, giftShareText, type DailyGift } from '../../lib/gifts';

function Bow({ color }: { color: string }) {
  return (
    <Svg width={64} height={32} viewBox="0 0 80 40" style={styles.bow}>
      <Path d="M40 30 C24 6 4 8 8 22 C11 32 28 32 40 30 Z" fill={color} stroke="rgba(0,0,0,0.12)" />
      <Path d="M40 30 C56 6 76 8 72 22 C69 32 52 32 40 30 Z" fill={color} stroke="rgba(0,0,0,0.12)" />
      <Circle cx={40} cy={30} r={6} fill={color} stroke="rgba(0,0,0,0.15)" />
    </Svg>
  );
}

/** Pois du papier cadeau, dessinés une fois par paquet. */
function Dots({ color }: { color: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: 48 }, (_, i) => (
        <Circle key={i} cx={`${((i % 6) + 0.5) * (100 / 6)}%`} cy={`${(Math.floor(i / 6) + 0.5) * 12.5}%`} r={3} fill={color} />
      ))}
    </Svg>
  );
}

/**
 * Un cadeau du jour : emballé, il montre seulement un indice. Un tap le déballe
 * (le couvercle s'envole, le papier s'efface) et montre l'article et son prix.
 */
export function GiftBox({
  gift,
  index,
  opened,
  onOpen,
}: {
  gift: DailyGift;
  index: number;
  opened: boolean;
  onOpen: (id: string) => void;
}) {
  const router = useRouter();
  const p = GIFT_PAPERS[index % GIFT_PAPERS.length];
  const hint = (gift.category && GIFT_HINTS[gift.category]) || 'Pour quelqu’un de bien';
  const price = formatFCFA(gift.price);
  const lid = useRef(new Animated.Value(0)).current;
  const box = useRef(new Animated.Value(1)).current;
  const reveal = useRef(new Animated.Value(opened ? 1 : 0)).current;
  const [busy, setBusy] = useState(false);
  // Vrai pendant notre propre déballage : l'apparition est alors animée ici.
  const animating = useRef(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);

  // Ouvert ailleurs (« Tout déballer » ou paquet déjà ouvert ce matin) : visible tout de suite.
  useEffect(() => {
    if (opened && !animating.current) reveal.setValue(1);
  }, [opened, reveal]);

  const unwrap = () => {
    if (busy || opened) return;
    Haptics.success();
    if (still) {
      onOpen(gift.id);
      return;
    }
    setBusy(true);
    animating.current = true;
    Animated.sequence([
      Animated.parallel([
        Animated.timing(lid, { toValue: 1, duration: 450, useNativeDriver: true }),
        Animated.timing(box, { toValue: 0, duration: 450, delay: 200, useNativeDriver: true }),
      ]),
    ]).start(() => {
      reveal.setValue(0);
      onOpen(gift.id);
      Animated.spring(reveal, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start(() => {
        animating.current = false;
      });
    });
  };

  if (opened) {
    return (
      <Animated.View
        style={[
          styles.cell,
          styles.card,
          { opacity: reveal, transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] },
        ]}
      >
        <AppPressable onPress={() => router.push(`/listing/${gift.id}` as any)} style={styles.photoWrap} accessibilityLabel={`Voir ${gift.title}`}>
          {/* Dessous tant que la photo n'est pas arrivée : jamais un carré vide. */}
          <View style={styles.photoWait}>
            <Gift size={36} color={colors.primary.DEFAULT} />
          </View>
          {gift.photo ? <Image source={{ uri: gift.photo }} style={styles.photo} contentFit="cover" transition={200} /> : null}
          <View style={styles.hintPill}>
            <AppText variant="caption" color={colors.primary[700]} style={styles.bold}>🎁 {hint}</AppText>
          </View>
        </AppPressable>
        <View style={styles.cardBody}>
          <AppText variant="caption" numberOfLines={2} style={styles.bold}>{gift.title}</AppText>
          <AppText variant="bodyStrong">{price}</AppText>
          <View style={styles.actions}>
            {/* « Offrir » : on l'achète et on le fait livrer à quelqu'un. « Partager » envoie juste l'idée. */}
            <AppPressable
              onPress={() => router.push({ pathname: '/checkout', params: { listingId: gift.id, cadeau: '1' } } as any)}
              style={[styles.btn, styles.btnMain]}
              accessibilityLabel={`Offrir ${gift.title} à quelqu'un`}
            >
              <AppText variant="label" color={colors.text.inverse}>Offrir</AppText>
            </AppPressable>
            <AppPressable
              onPress={() => Share.share({ message: giftShareText(gift, price) }).catch(() => {})}
              style={[styles.btn, styles.btnGhost]}
              accessibilityLabel={`Partager ${gift.title}`}
            >
              <AppText variant="label">Partager</AppText>
            </AppPressable>
          </View>
        </View>
      </Animated.View>
    );
  }

  return (
    <AppPressable onPress={unwrap} style={styles.cell} accessibilityLabel={`Déballer le cadeau ${index + 1} : ${hint}`}>
      <Animated.View
        style={[
          styles.lid,
          { backgroundColor: p.lid },
          {
            opacity: lid.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [
              { translateY: lid.interpolate({ inputRange: [0, 1], outputRange: [0, -120] }) },
              { rotate: lid.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-28deg'] }) },
            ],
          },
        ]}
      >
        <View style={[styles.ribbonV, { backgroundColor: p.ribbon }]} />
        <Bow color={p.ribbon} />
      </Animated.View>
      <Animated.View
        style={[
          styles.box,
          { backgroundColor: p.paper, borderWidth: p.paper === '#FFFFFF' ? 1 : 0, borderColor: '#E5E7EB' },
          { opacity: box, transform: [{ scale: box.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] },
        ]}
      >
        <Dots color={p.dot} />
        <View style={[styles.ribbonV, { backgroundColor: p.ribbon }]} />
        <View style={[styles.ribbonH, { backgroundColor: p.ribbon }]} />
        <View style={styles.tag}>
          <AppText variant="caption" numberOfLines={1} style={styles.bold}>{hint}</AppText>
          <AppText variant="caption" color={colors.primary[700]}>Touchez pour ouvrir</AppText>
        </View>
      </Animated.View>
    </AppPressable>
  );
}

const styles = StyleSheet.create({
  cell: { width: '100%', aspectRatio: 0.8 },
  lid: { position: 'absolute', left: 0, right: 0, top: 28, height: '15%', borderRadius: 8, zIndex: 2, alignItems: 'center' },
  bow: { position: 'absolute', top: -26 },
  box: { position: 'absolute', left: '5%', right: '5%', top: '22%', bottom: 0, borderRadius: 12, overflow: 'hidden' },
  ribbonV: { position: 'absolute', top: 0, bottom: 0, left: '43.5%', width: '13%' },
  ribbonH: { position: 'absolute', left: 0, right: 0, top: '36%', height: '11%' },
  tag: {
    position: 'absolute',
    bottom: 10,
    left: '9%',
    right: '9%',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
    transform: [{ rotate: '-3deg' }],
  },
  bold: { fontFamily: typography.families.bold },
  card: { borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: colors.bg.surface, overflow: 'hidden' },
  photoWrap: { flex: 1, backgroundColor: colors.primary[50] },
  photoWait: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%' },
  hintPill: { position: 'absolute', left: 8, top: 8, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  cardBody: { padding: spacing[2], gap: 4 },
  actions: { flexDirection: 'row', gap: 6 },
  btn: { flex: 1, minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnMain: { backgroundColor: colors.primary.DEFAULT },
  btnGhost: { borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: colors.bg.surface },
});
