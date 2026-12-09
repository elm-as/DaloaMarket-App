import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@daloa/ui';

/**
 * Marge du haut d'un écran sans en-tête natif. Sur téléphone, la barre
 * d'état donne déjà de l'air ; dans un navigateur elle vaut 0 et le titre
 * se retrouvait collé au bord : on garde alors une vraie marge.
 */
export function useScreenTop(): number {
  const { top } = useSafeAreaInsets();
  return top > 0 ? top + spacing[2] : 20;
}
