import { useEffect, useState } from 'react';
import { deliveryTrackingService, calculateTrackingFreshness } from '@daloa/api';
import type { Coordinates, RunTrackingFreshness } from '@daloa/types';

/**
 * Position du livreur en direct pour une course : point de départ chargé avec
 * la commande, puis chaque position diffusée par l'app livreur.
 */
export function useLiveDriverLocation(
  assignmentId: string | null | undefined,
  initial?: { coords: Coordinates | null; updatedAt?: string | null }
) {
  const [coords, setCoords] = useState<Coordinates | null>(initial?.coords ?? null);
  const [lastUpdateMs, setLastUpdateMs] = useState<number>(() => {
    const t = initial?.updatedAt ? new Date(initial.updatedAt).getTime() : 0;
    return Number.isFinite(t) ? t : 0;
  });
  const [freshness, setFreshness] = useState<RunTrackingFreshness>('disconnected');

  // La commande se recharge (temps réel) : on reprend sa position si on n'en a pas.
  const initLat = initial?.coords?.lat;
  const initLng = initial?.coords?.lng;
  useEffect(() => {
    if (coords || initLat == null || initLng == null) return;
    setCoords({ lat: initLat, lng: initLng });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initLat, initLng]);

  useEffect(() => {
    if (!assignmentId) return;
    return deliveryTrackingService.subscribeToRunLocation(assignmentId, (event) => {
      setCoords({ lat: event.lat, lng: event.lng });
      setLastUpdateMs(event.timestamp);
    });
  }, [assignmentId]);

  useEffect(() => {
    if (!lastUpdateMs) {
      setFreshness('disconnected');
      return;
    }
    setFreshness(calculateTrackingFreshness(lastUpdateMs));
    const timer = setInterval(() => setFreshness(calculateTrackingFreshness(lastUpdateMs)), 5000);
    return () => clearInterval(timer);
  }, [lastUpdateMs]);

  return { coords, freshness, lastUpdateMs };
}
