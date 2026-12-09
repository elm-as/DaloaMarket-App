import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { AppState, Platform } from 'react-native';
import { focusManager, onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { supabase } from '@daloa/api';
import { PhaseProvider } from '../src/context/PhaseContext';
import { AuthProvider } from '../src/context/AuthContext';
import { CartProvider } from '../src/context/CartContext';
import { FavoritesProvider } from '../src/context/FavoritesContext';
import { AppGate } from '../src/components/system/AppGate';
import { usePushNotifications } from '../src/hooks/usePushNotifications';
import { useReferralCapture } from '../src/hooks/useReferralCapture';
import { ThemeProvider, colors, AlertHost } from '@daloa/ui';
import type { ErrorBoundaryProps } from 'expo-router';
import { CrashScreen } from '../src/components/system/CrashScreen';
import { StatusPill } from '../src/components/system/StatusPill';

/** Si un écran plante, Expo Router affiche ceci au lieu d'un écran blanc. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  console.error('[ErrorBoundary]', error);
  return <CrashScreen onRetry={retry} />;
}

function onAppStateChange(status: any) {
  if (Platform.OS !== 'web') {
    focusManager.setFocused(status === 'active');
  }
  if (status === 'active') {
    supabase.auth.startAutoRefresh();
    // Au réveil de veille prolongée, vérifier si la session a expiré pour la rafraîchir
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.expires_at && session.expires_at * 1000 < Date.now() + 60000) {
        supabase.auth.refreshSession().catch(() => undefined);
      }
    }).catch(() => undefined);
  } else {
    supabase.auth.stopAutoRefresh();
  }
}

/** Enregistre les push et gère les taps ; monté dans l'arbre Auth. */
function PushRegistrar() {
  usePushNotifications();
  return null;
}

/** Capture le code ambassadeur porté par le lien d'ouverture, avant toute navigation. */
function ReferralCatcher() {
  useReferralCapture();
  return null;
}
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Inter_900Black,
  useFonts,
} from '@expo-google-fonts/inter';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

// React Query suit le vrai réseau : requêtes en pause hors ligne, relancées au retour de la connexion.
if (Platform.OS !== 'web') {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    }),
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      networkMode: 'offlineFirst',
      staleTime: 1000 * 60 * 3,
    },
  },
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Inter_900Black,
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', onAppStateChange);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => undefined);
    }, 3000);
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => undefined);
      clearTimeout(timer);
    }
    return () => clearTimeout(timer);
  }, [fontsLoaded, fontError]);

  // Sur web, ne jamais bloquer le premier rendu en attente des 6 polices Google Fonts (fontfaceobserver peut prendre plusieurs secondes).
  if (Platform.OS !== 'web' && !fontsLoaded && !fontError) return null;

  const webInitialMetrics = initialWindowMetrics ?? {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top: 0, left: 0, right: 0, bottom: 0 },
  };

  return (
    <SafeAreaProvider initialMetrics={Platform.OS === 'web' ? webInitialMetrics : initialWindowMetrics}>
      <ThemeProvider app="market">
        <QueryClientProvider client={queryClient}>
          <PhaseProvider>
            <AuthProvider>
              <FavoritesProvider>
              <CartProvider>
              <PushRegistrar />
              <ReferralCatcher />
              {/* Hote des messages sur le web : sans lui, showAlert y est muet. */}
              <AlertHost />
              <StatusBar style="dark" backgroundColor={colors.bg.surface} />
              <AppGate>
              <Stack
                initialRouteName="(tabs)"
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.bg.surface },
                  animation: 'slide_from_right',
                }}
              >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="listing/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="listing/create" options={{ presentation: 'modal', headerShown: false }} />
                <Stack.Screen name="seller/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="checkout/index" options={{ headerShown: false }} />
                <Stack.Screen name="order/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="chat/index" options={{ headerShown: false }} />
                <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="pro/become-pro" options={{ headerShown: false }} />
                <Stack.Screen name="pro/packs" options={{ headerShown: false }} />
                <Stack.Screen name="pro/revenue" options={{ headerShown: false }} />
                <Stack.Screen name="pro/stats" options={{ headerShown: false }} />
                <Stack.Screen name="auth/login" options={{ presentation: 'modal', headerShown: false }} />
                <Stack.Screen name="auth/register" options={{ presentation: 'modal', headerShown: false }} />
                <Stack.Screen name="auth/reset-password" options={{ presentation: 'modal', headerShown: false }} />
                <Stack.Screen name="auth/callback" options={{ headerShown: false, animation: 'fade' }} />
                <Stack.Screen name="settings/index" options={{ headerShown: false }} />
                <Stack.Screen name="settings/shop" options={{ headerShown: false }} />
                <Stack.Screen name="settings/payout" options={{ headerShown: false }} />
                <Stack.Screen name="settings/delete-account" options={{ headerShown: false }} />
                <Stack.Screen name="admin/index" options={{ headerShown: false }} />
                <Stack.Screen name="affiliations/index" options={{ headerShown: false }} />
                <Stack.Screen name="favorites/index" options={{ headerShown: false }} />
                <Stack.Screen name="banned" options={{ headerShown: false }} />
                <Stack.Screen name="legal/how-it-works" options={{ headerShown: false }} />
                <Stack.Screen name="legal/about" options={{ headerShown: false }} />
                <Stack.Screen name="legal/faq" options={{ headerShown: false }} />
                <Stack.Screen name="legal/terms" options={{ headerShown: false }} />
                <Stack.Screen name="legal/privacy" options={{ headerShown: false }} />
                <Stack.Screen name="legal/help" options={{ headerShown: false }} />
              </Stack>
              </AppGate>
              {/* Pastille réseau / nouvelle version, au-dessus de tous les écrans */}
              <StatusPill />
              </CartProvider>
              </FavoritesProvider>
            </AuthProvider>
          </PhaseProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
