import { Linking } from 'react-native';
import { SUPPORT_WHATSAPP_NUMBER } from './support';

/** Le robot répond sur le même numéro que le service client. */
export function openWhatsAppBot(message = 'menu'): void {
  Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`).catch(() => undefined);
}
