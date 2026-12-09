import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { ListingFull, ListingVariant } from '@daloa/types';
import { analyticsService, listingsService } from '@daloa/api';
import { Haptics, SecureStorageAdapter } from '@daloa/utils';

/**
 * Le panier survit à la fermeture de l'app, avec ou sans compte.
 * On ne garde que les identifiants et quantités (le stockage sécurisé est
 * limité en taille) ; les annonces sont rechargées au démarrage, ce qui écarte
 * d'office un article vendu ou supprimé entre-temps.
 */
const CART_KEY = 'daloamarket_cart_v1';
type SavedLine = { l: string; v: string | null; q: number };

async function restoreCart(): Promise<CartItem[]> {
  const raw = await SecureStorageAdapter.getItem(CART_KEY);
  if (!raw) return [];
  let lines: SavedLine[] = [];
  try {
    lines = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(lines)) return [];
  const restored = await Promise.all(
    lines.map(async (line) => {
      try {
        const listing = await listingsService.getListingById(line.l);
        if (!listing || (listing.status && listing.status !== 'active')) return null;
        const variant = line.v ? listing.variants?.find((x) => x.id === line.v) ?? null : null;
        if (line.v && !variant) return null;
        return { id: `${listing.id}_${line.v || 'base'}`, listing, variant, quantity: Math.max(1, line.q) } as CartItem;
      } catch {
        return null;
      }
    })
  );
  return restored.filter((x): x is CartItem => x !== null);
}

export interface CartItem {
  id: string; // composite key: listingId + (variantId || '')
  listing: ListingFull;
  variant?: ListingVariant | null;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  itemCount: number;
  totalAmount: number;
  addToCart: (listing: ListingFull, variant?: ListingVariant | null, quantity?: number) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  setListingVariants: (listing: ListingFull, selections: { variant: ListingVariant; quantity: number }[]) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const restored = useRef(false);

  useEffect(() => {
    let alive = true;
    void restoreCart().then((saved) => {
      if (!alive) return;
      // Un article ajouté pendant le chargement passe devant la sauvegarde.
      setItems((current) => {
        const ids = new Set(current.map((i) => i.id));
        return [...current, ...saved.filter((i) => !ids.has(i.id))];
      });
      restored.current = true;
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!restored.current) return;
    const lines: SavedLine[] = items.map((i) => ({ l: i.listing.id, v: i.variant?.id ?? null, q: i.quantity }));
    void SecureStorageAdapter.setItem(CART_KEY, JSON.stringify(lines));
  }, [items]);

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const totalAmount = items.reduce((sum, item) => {
    const unitPrice = item.variant?.price ?? item.listing.price;
    return sum + unitPrice * item.quantity;
  }, 0);

  const addToCart = (listing: ListingFull, variant?: ListingVariant | null, quantity = 1) => {
    Haptics.success();
    analyticsService.logEvent({
      eventName: 'add_to_cart',
      listingId: listing.id,
      props: { category: listing.category, price: variant?.price ?? listing.price, quantity },
    });
    const itemId = `${listing.id}_${variant?.id || 'base'}`;

    setItems((prev) => {
      const existing = prev.find((i) => i.id === itemId);
      if (existing) {
        return prev.map((i) =>
          i.id === itemId ? { ...i, quantity: i.quantity + quantity } : i
        );
      }
      return [...prev, { id: itemId, listing, variant: variant || null, quantity }];
    });
  };

  const setListingVariants = (
    listing: ListingFull,
    selections: { variant: ListingVariant; quantity: number }[]
  ) => {
    Haptics.success();
    analyticsService.logEvent({
      eventName: 'add_to_cart',
      listingId: listing.id,
      props: { action: 'update_cart_variants', category: listing.category, count: selections.length },
    });

    setItems((prev) => {
      // Retirer les variantes existantes de cette annonce
      const withoutThisListing = prev.filter((i) => i.listing.id !== listing.id);

      // Ajouter les variantes sélectionnées ayant quantity > 0
      const newItems: CartItem[] = selections
        .filter((s) => s.quantity > 0)
        .map(({ variant, quantity }) => ({
          id: `${listing.id}_${variant.id}`,
          listing,
          variant,
          quantity,
        }));

      return [...withoutThisListing, ...newItems];
    });
  };

  const removeFromCart = (itemId: string) => {
    Haptics.lightImpact();
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(itemId);
      return;
    }
    Haptics.selection();
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, quantity } : i))
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        totalAmount,
        addToCart,
        removeFromCart,
        updateQuantity,
        setListingVariants,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart doit être utilisé au sein d’un CartProvider');
  }
  return context;
};
