import { useEffect, useRef } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { notificationsService } from '@daloa/api';
import { useAuth } from '../context/AuthContext';

// Affiche les notifications même app au premier plan (iOS / Android uniquement).
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () =>
      ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      } as any),
  });
}

/**
 * Enregistre l'appareil pour les notifications push (Expo) dès qu'un utilisateur
 * est connecté, et gère le tap sur une notification (ouverture de la commande liée).
 * Monté une fois via <PushRegistrar/> dans le layout racine.
 */
export function usePushNotifications() {
  const { user } = useAuth();
  const router = useRouter();
  const responseSub = useRef<Notifications.Subscription | null>(null);

  // 1. Enregistrement du token à la connexion (désactivé sur web pour éviter le warning VAPID).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!user?.id) return;

    (async () => {
      try {
        const existing = await Notifications.getPermissionsAsync();
        let granted = existing.granted || existing.status === 'granted';

        if (!granted) {
          const req = await Notifications.requestPermissionsAsync();
          granted = req.granted || req.status === 'granted';
        }
        if (!granted) return;

        if (Platform.OS === 'android') {
          // Canal messages : importance HIGH → bannière + son + vibration
          await Notifications.setNotificationChannelAsync('chat', {
            name: 'Messages',
            importance: Notifications.AndroidImportance.HIGH,
            sound: 'default',
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#FF8C00',
            showBadge: true,
            enableLights: true,
            enableVibrate: true,
          });
          // Canal commandes
          await Notifications.setNotificationChannelAsync('orders', {
            name: 'Commandes',
            importance: Notifications.AndroidImportance.HIGH,
            sound: 'default',
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#FF8C00',
            showBadge: true,
            enableLights: true,
            enableVibrate: true,
          });
          // Canal général (annonces, sondages, nouveautés)
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Actualités & Bons Plans',
            importance: Notifications.AndroidImportance.HIGH,
            sound: 'default',
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#FF8C00',
            showBadge: true,
            enableLights: true,
            enableVibrate: true,
          });
        }

        const projectId =
          (Constants.expoConfig?.extra as any)?.eas?.projectId ||
          (Constants as any)?.easConfig?.projectId ||
          '343876f7-071a-474b-bc8c-ac2df326911c';

        const tokenData = await Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined
        );

        if (tokenData?.data) {
          await notificationsService.registerPushToken(user.id, tokenData.data, 'market');
          console.log('[usePushNotifications] Token Expo enregistré:', tokenData.data);
        }
      } catch (err) {
        console.warn('[usePushNotifications] Échec obtention token push:', err);
      }
    })();
  }, [user?.id]);

  // Pastille rouge de l'icône : remise à zéro dès que l'application est ouverte.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const clear = () => void Notifications.setBadgeCountAsync(0).catch(() => {});
    clear();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') clear();
    });
    return () => sub.remove();
  }, []);

  // 2. Tap sur une notification → navigation contextuelle (iOS / Android uniquement).
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const handleNotificationData = (data: any) => {
      if (!data) return;

      // 1. Redirection commande
      if (data.orderId) {
        const cleanOrderId = String(data.orderId).split('/').filter(Boolean)[0];
        if (cleanOrderId) {
          router.push(`/order/${cleanOrderId}` as any);
          return;
        }
      }

      // 2. Redirection conversation chat (transmission de toutes les métadonnées pour un affichage parfait)
      if (data.chatPartnerId) {
        const parts = String(data.chatPartnerId).split('/').filter(Boolean);
        const partnerId = parts.length >= 2 ? parts[1] : parts[0];
        const listingId = data.listingId || (parts.length >= 2 ? parts[0] : undefined);
        if (partnerId) {
          router.push({
            pathname: '/chat/[id]',
            params: {
              id: partnerId,
              ...(listingId ? { listingId: String(listingId) } : {}),
              ...(data.partnerName ? { partnerName: String(data.partnerName) } : {}),
              ...(data.partnerAvatar ? { partnerAvatar: String(data.partnerAvatar) } : {}),
              ...(data.listingTitle ? { listingTitle: String(data.listingTitle) } : {}),
              ...(data.listingPhoto ? { listingPhoto: String(data.listingPhoto) } : {}),
              ...(data.listingPrice ? { listingPrice: String(data.listingPrice) } : {}),
            },
          } as any);
          return;
        }
      }

      // 3. Redirection fallback par URL
      if (typeof data.url === 'string') {
        if (data.url.includes('/messages/')) {
          const parts = data.url.split('/messages/')[1].split('/').filter(Boolean);
          const partnerId = parts.length >= 2 ? parts[1] : parts[0];
          const listingId = parts.length >= 2 ? parts[0] : undefined;
          if (partnerId) {
            router.push({
              pathname: '/chat/[id]',
              params: {
                id: partnerId,
                ...(listingId ? { listingId } : {}),
                ...(data.partnerName ? { partnerName: String(data.partnerName) } : {}),
                ...(data.partnerAvatar ? { partnerAvatar: String(data.partnerAvatar) } : {}),
                ...(data.listingTitle ? { listingTitle: String(data.listingTitle) } : {}),
                ...(data.listingPhoto ? { listingPhoto: String(data.listingPhoto) } : {}),
                ...(data.listingPrice ? { listingPrice: String(data.listingPrice) } : {}),
              },
            } as any);
            return;
          }
        } else if (data.url.includes('/suivi/')) {
          const ordId = data.url.split('/suivi/')[1].split('/').filter(Boolean)[0];
          if (ordId) router.push(`/order/${ordId}` as any);
          return;
        } else if (data.url.includes('/order/')) {
          const ordId = data.url.split('/order/')[1].split('/').filter(Boolean)[0];
          if (ordId) router.push(`/order/${ordId}` as any);
          return;
        }

        // 4. Tout autre lien (notifications envoyées depuis l'admin) : une page
        // DaloaMarket s'ouvre dans l'app, qui a les mêmes chemins que le site
        // (/create-listing, /c/mode, /devenir-pro, /search…) ; seul un lien
        // externe (chaîne WhatsApp…) sort de l'app.
        const path = data.url.replace(/^https?:\/\/(www\.)?daloamarket\.com/i, '') || '/';
        if (path.startsWith('/')) {
          router.push(path as any);
        } else if (/^https?:\/\//i.test(path)) {
          Linking.openURL(path).catch(() => {});
        }
      }
    };

    // A. Cold start : l'application était fermée quand l'utilisateur a cliqué sur la notification
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        // Laisser le temps à l'arbre de navigation Expo Router de se stabiliser
        setTimeout(() => {
          handleNotificationData(response.notification.request.content.data);
        }, 350);
      }
    });

    // B. App en arrière-plan ou ouverte
    responseSub.current = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationData(response.notification.request.content.data);
    });

    return () => {
      responseSub.current?.remove();
    };
  }, [router]);
}
