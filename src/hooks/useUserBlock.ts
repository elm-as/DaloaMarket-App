import { useCallback, useEffect, useState } from 'react';
import { userBlocksService } from '@daloa/api';

/** Blocage d'une personne par l'utilisateur connecté. */
export function useUserBlock(userId?: string, otherId?: string) {
  const [isBlocked, setIsBlocked] = useState(false);

  useEffect(() => {
    let active = true;
    setIsBlocked(false);
    if (!userId || !otherId || userId === otherId) return;
    userBlocksService
      .isBlocked(userId, otherId)
      .then((v) => {
        if (active) setIsBlocked(v);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, otherId]);

  const setBlocked = useCallback(
    async (next: boolean) => {
      if (!userId || !otherId) return;
      await userBlocksService.setBlocked(userId, otherId, next);
      setIsBlocked(next);
    },
    [userId, otherId]
  );

  return { isBlocked, setBlocked };
}
