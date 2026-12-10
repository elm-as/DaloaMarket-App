import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { colors } from '@daloa/ui';

/**
 * Route d'alias deep link web : /checkout/[id] -> /checkout?listingId=[id]
 */
export default function DeepLinkCheckoutListing() {
  const { id, cadeau, variant } = useLocalSearchParams<{ id: string; cadeau?: string; variant?: string }>();
  const router = useRouter();

  useEffect(() => {
    if (id === 'cart') {
      router.replace({ pathname: '/checkout', params: { cart: 'true' } } as any);
    } else if (id) {
      // Lien web « Offrir » (/checkout/:id?cadeau=1) : on garde le mode cadeau et l'option.
      router.replace({
        pathname: '/checkout',
        params: { listingId: id, ...(cadeau ? { cadeau } : {}), ...(variant ? { variantId: variant } : {}) },
      } as any);
    } else {
      router.replace('/checkout' as any);
    }
  }, [id, cadeau, variant, router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg.DEFAULT }}>
      <ActivityIndicator color={colors.primary.DEFAULT} />
    </View>
  );
}
