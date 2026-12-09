import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

type InAppUpdatesModule = typeof import('expo-in-app-updates');

// Chargé à la demande : sur un ancien build sans le module natif, l'import planterait.
function loadModule(): InAppUpdatesModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-in-app-updates') as InAppUpdatesModule;
  } catch {
    return null;
  }
}

const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

/**
 * Mise à jour via Google Play (In-App Updates), Android seulement.
 * On ne lance PAS la mise à jour « flexible » automatiquement : une fois téléchargée,
 * elle redémarre l'app sans prévenir, même en plein paiement.
 * On affiche plutôt une pastille ; si l'utilisateur appuie, Google ouvre son écran
 * de mise à jour (mode immédiat) et redémarre l'app une fois installée.
 */
export function useStoreUpdate(): { available: boolean; start: () => Promise<void> } {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (__DEV__ || Platform.OS !== 'android') return;
    const mod = loadModule();
    if (!mod) return;

    let lastCheck = 0;
    const check = async () => {
      if (Date.now() - lastCheck < CHECK_EVERY_MS) return;
      lastCheck = Date.now();
      try {
        const info = await mod.checkForUpdate();
        if (info.updateInProgress) {
          // Mise à jour immédiate interrompue : Google demande de la reprendre.
          await mod.startUpdate(true);
          return;
        }
        setAvailable(info.updateAvailable && info.immediateAllowed !== false);
      } catch {
        // Play Store absent (APK installé à la main) ou réseau coupé : rien à afficher.
      }
    };

    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, []);

  const start = useCallback(async () => {
    const mod = loadModule();
    if (!mod) return;
    try {
      await mod.startUpdate(true);
    } catch {
      // L'utilisateur a fermé l'écran Google : on laisse la pastille en place.
    }
  }, []);

  return { available, start };
}
