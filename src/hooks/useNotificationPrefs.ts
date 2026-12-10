import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@daloa/api';
import { showAlert } from '@daloa/ui';
import { useAuth } from '../context/AuthContext';

export type NotificationPrefKey = 'order_updates' | 'price_drops' | 'weekly_deals';
export type NotificationPrefs = Record<NotificationPrefKey, boolean>;

// Sans ligne en base, tout est activé (même règle que le serveur et le site).
const DEFAULTS: NotificationPrefs = { order_updates: true, price_drops: true, weekly_deals: true };
const prefsTable = () => (supabase as any).from('notification_preferences');

/** Réglages « Être prévenu » (table notification_preferences). */
export function useNotificationPrefs() {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    prefsTable()
      .select('order_updates, price_drops, weekly_deals')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }: { data: Partial<NotificationPrefs> | null }) => {
        if (!alive) return;
        if (data) setPrefs({ ...DEFAULTS, ...data });
        setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [user?.id]);

  const toggle = useCallback(
    async (key: NotificationPrefKey) => {
      if (!user?.id) return;
      const before = prefs;
      const next = { ...prefs, [key]: !prefs[key] };
      setPrefs(next);
      const { error } = await prefsTable().upsert({ user_id: user.id, ...next }, { onConflict: 'user_id' });
      if (error) {
        setPrefs(before);
        showAlert('Réglage non enregistré', 'Réessayez dans un instant.');
      }
    },
    [user?.id, prefs]
  );

  return { prefs, loaded, toggle };
}
