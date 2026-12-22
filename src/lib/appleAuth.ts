import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '@daloa/api';

/**
 * Connexion Apple (iPhone seulement). Renvoie false si la personne a fermé la fenêtre.
 * Demande que le fournisseur Apple soit activé dans Supabase avec com.daloamarket.app.
 */
export async function signInWithApple(): Promise<boolean> {
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (err: any) {
    if (err?.code === 'ERR_REQUEST_CANCELED') return false;
    throw err;
  }

  if (!credential.identityToken) throw new Error('Réponse Apple incomplète.');

  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
  });
  if (error) throw error;

  // Apple ne donne le nom qu'à la toute première connexion.
  const fullName = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
  if (fullName) {
    await supabase.auth.updateUser({ data: { full_name: fullName } }).catch(() => {});
  }
  return true;
}
