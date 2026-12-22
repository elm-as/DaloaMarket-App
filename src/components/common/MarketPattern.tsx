import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

/**
 * Motif de fond très léger (sac, moto, chemise, colis...), même dessin que
 * `public/motif-marche.svg` sur le site. À poser en premier enfant de l'écran :
 * il reste fixe derrière le contenu et ne capte aucun appui.
 */
export const MarketPattern: React.FC = React.memo(() => (
  <View pointerEvents="none" style={styles.fill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Image source={require('../../../assets/motif-marche.png')} resizeMode="repeat" style={styles.image} />
  </View>
));
MarketPattern.displayName = 'MarketPattern';

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
