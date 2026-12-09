import { useEffect, useRef, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

export type NetworkState = 'online' | 'offline' | 'reconnected';

/**
 * Suit la connexion du téléphone.
 * 'reconnected' dure quelques secondes après le retour du réseau, pour rassurer.
 * isInternetReachable vaut null tant que NetInfo n'a pas vérifié : on ne crie pas « hors ligne » trop tôt.
 */
export function useNetworkStatus(reconnectedMs = 2500): NetworkState {
  const [state, setState] = useState<NetworkState>('online');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((info) => {
      const offline = info.isConnected === false || info.isInternetReachable === false;
      setState((prev) => {
        if (offline) {
          clearTimeout(timer.current);
          return 'offline';
        }
        if (prev !== 'offline') return prev;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setState('online'), reconnectedMs);
        return 'reconnected';
      });
    });
    return () => {
      unsubscribe();
      clearTimeout(timer.current);
    };
  }, [reconnectedMs]);

  return state;
}
