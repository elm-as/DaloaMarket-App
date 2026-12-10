import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';
import { isFestiveSeason } from '../../lib/season';

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const COLORS = ['#E53935', '#FFB300', '#43A047', '#1E88E5'];
const STEP = 32;
const H = 20;

/**
 * Guirlande lumineuse pendant les fêtes (1er décembre au 10 janvier).
 * Décor seulement ; ne clignote pas si le téléphone demande moins d'animations.
 */
export function FestiveGarland() {
  const [width, setWidth] = useState(0);
  const [still, setStill] = useState(false);
  const glow = useRef(COLORS.map(() => new Animated.Value(1))).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
  }, []);

  useEffect(() => {
    if (still || !isFestiveSeason()) return;
    const loops = glow.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 300),
          Animated.timing(v, { toValue: 0.35, duration: 1200, useNativeDriver: false }),
          Animated.timing(v, { toValue: 1, duration: 1200, useNativeDriver: false }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [still, glow]);

  const count = Math.ceil(width / STEP);
  const wire = useMemo(() => {
    let d = 'M0 1';
    for (let i = 0; i < count; i++) d += ` Q${i * STEP + STEP / 2} 9 ${(i + 1) * STEP} 1`;
    return d;
  }, [count]);

  if (!isFestiveSeason()) return null;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.wrap}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <Svg width={width} height={H}>
          <Path d={wire} fill="none" stroke="#6D4C41" strokeWidth={1.2} />
          {Array.from({ length: count }, (_, i) => {
            const x = i * STEP + STEP / 2;
            const c = i % COLORS.length;
            return (
              <React.Fragment key={i}>
                <Rect x={x - 2} y={4} width={4} height={3} rx={1} fill="#9E9E9E" />
                <AnimatedEllipse cx={x} cy={11.5} rx={3.6} ry={5} fill={COLORS[c]} opacity={glow[c] as any} />
                <Ellipse cx={x - 1.2} cy={9.5} rx={1} ry={1.6} fill="#FFFFFF" opacity={0.7} />
              </React.Fragment>
            );
          })}
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: H, alignSelf: 'stretch' },
});
