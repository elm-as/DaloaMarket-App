import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { GIFT_PAPERS } from '../../lib/gifts';

/** Chargement des cadeaux : la forme d'un paquet, en couleurs pâles, qui respire. Jamais un écran vide. */
export function GiftBoxLoading({ index }: { index: number }) {
  const p = GIFT_PAPERS[index % 5];
  const pulse = useRef(new Animated.Value(0)).current;
  const [still, setStill] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);

  useEffect(() => {
    if (still) return;
    const step = (toValue: number) =>
      Animated.timing(pulse, { toValue, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    const timer = setTimeout(() => loop.start(), index * 120);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [index, pulse, still]);

  return (
    <Animated.View
      style={[styles.cell, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.6] }) }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <View style={[styles.box, { backgroundColor: p.paper }]}>
        <View style={[styles.ribbonV, { backgroundColor: p.ribbon }]} />
        <View style={[styles.ribbonH, { backgroundColor: p.ribbon }]} />
      </View>
      <View style={[styles.lid, { backgroundColor: p.lid }]}>
        <View style={[styles.ribbonV, { backgroundColor: p.ribbon }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cell: { width: '100%', aspectRatio: 0.8 },
  lid: { position: 'absolute', left: 0, right: 0, top: 28, height: '15%', borderRadius: 8, overflow: 'hidden' },
  box: { position: 'absolute', left: '5%', right: '5%', top: '22%', bottom: 0, borderRadius: 12, overflow: 'hidden' },
  ribbonV: { position: 'absolute', top: 0, bottom: 0, left: '43.5%', width: '13%' },
  ribbonH: { position: 'absolute', left: 0, right: 0, top: '36%', height: '11%' },
});
