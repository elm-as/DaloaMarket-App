import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { formatUserErrorMessage } from '@daloa/utils';
import { signInWithApple } from '../../lib/appleAuth';

interface AppleLoginButtonProps {
  beforeSignIn?: () => Promise<void>;
  onSuccess: () => void;
  onError: (message: string) => void;
}

/** Bouton officiel Apple, sur iPhone seulement. */
export const AppleLoginButton: React.FC<AppleLoginButtonProps> = ({ beforeSignIn, onSuccess, onError }) => {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync().then(setAvailable).catch(() => {});
  }, []);

  if (!available) return null;

  const handlePress = async () => {
    try {
      await beforeSignIn?.();
      if (await signInWithApple()) onSuccess();
    } catch (err) {
      onError(formatUserErrorMessage(err, 'Impossible de se connecter avec Apple.'));
    }
  };

  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={16}
      style={styles.button}
      onPress={handlePress}
    />
  );
};

const styles = StyleSheet.create({ button: { width: '100%', height: 50 } });
