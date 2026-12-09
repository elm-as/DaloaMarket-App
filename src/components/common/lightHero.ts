import { colors } from '@daloa/ui';

/**
 * Remplace les anciens bandeaux en dégradé orange : même mise en page,
 * mais fond clair et texte foncé (DA claire de la refonte).
 */
export const lightHero = {
  backgroundColor: colors.bg.DEFAULT,
  borderBottomLeftRadius: 0,
  borderBottomRightRadius: 0,
  shadowOpacity: 0,
  elevation: 0,
} as const;
