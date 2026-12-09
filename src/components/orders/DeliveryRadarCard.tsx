import React, { useState, useEffect } from 'react';
import { View, Linking, Platform } from 'react-native';
import { Image } from 'expo-image';
import {
  colors,
  AppText,
  AppPressable,
  showAlert,
} from '@daloa/ui';
import { deliveryRadarStyles as styles } from './deliveryRadarCard.styles';
import { LiveTrackingMap } from '../maps/LiveTrackingMap';
import {
  Navigation,
  PhoneCall,
  MapPin,
  Clock,
  Radio,
  ExternalLink,
} from 'lucide-react-native';
import {
  deliveryTrackingService,
  calculateTrackingFreshness,
  computeDriverEta,
} from '@daloa/api';
import { Coordinates, RunTrackingFreshness } from '@daloa/types';

interface DeliveryRadarCardProps {
  assignmentId: string;
  driver: {
    id: string;
    name: string;
    phone?: string | null;
    photo_url?: string | null;
    vehicle_type?: string | null;
    rating?: number | null;
  };
  buyerCoords?: Coordinates | null;
  deliveryAddress: string;
  initialDriverCoords?: Coordinates | null;
  initialUpdatedAt?: string | null;
}

const FRESHNESS_CONFIG: Record<
  RunTrackingFreshness,
  { label: string; dotColor: string; bgBadge: string; textBadge: string }
> = {
  live: {
    label: 'En direct',
    dotColor: colors.status.success,
    bgBadge: colors.status.successLight,
    textBadge: colors.status.successDark,
  },
  stale: {
    label: 'Position en retard',
    dotColor: colors.status.warning,
    bgBadge: colors.status.warningLight,
    textBadge: colors.status.warningDark,
  },
  disconnected: {
    label: 'Position indisponible',
    dotColor: colors.text.muted,
    bgBadge: colors.bg.subtle,
    textBadge: colors.text.muted,
  },
};

export function DeliveryRadarCard({
  assignmentId,
  driver,
  buyerCoords,
  deliveryAddress,
  initialDriverCoords,
  initialUpdatedAt,
}: DeliveryRadarCardProps) {
  const [driverCoords, setDriverCoords] = useState<Coordinates | null>(
    initialDriverCoords || null
  );
  const [lastUpdateMs, setLastUpdateMs] = useState<number>(() => {
    if (!initialUpdatedAt) return 0;
    const parsed = new Date(initialUpdatedAt).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  });
  const [freshness, setFreshness] = useState<RunTrackingFreshness>('disconnected');

  useEffect(() => {
    if (lastUpdateMs === 0) {
      setFreshness('disconnected');
      return;
    }
    setFreshness(calculateTrackingFreshness(lastUpdateMs));

    const interval = setInterval(() => {
      setFreshness(calculateTrackingFreshness(lastUpdateMs));
    }, 5000);

    return () => clearInterval(interval);
  }, [lastUpdateMs]);

  useEffect(() => {
    if (!assignmentId) return;

    const unsubscribe = deliveryTrackingService.subscribeToRunLocation(
      assignmentId,
      (event) => {
        setDriverCoords({ lat: event.lat, lng: event.lng });
        setLastUpdateMs(event.timestamp);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [assignmentId]);

  const handleCallDriver = () => {
    if (!driver.phone) {
      showAlert('Numéro indisponible', 'Le livreur n’a pas renseigné de numéro de téléphone.');
      return;
    }
    Linking.openURL(`tel:${driver.phone.replace(/\s+/g, '')}`).catch(() => {
      showAlert('Erreur', 'Impossible de lancer l’appel.');
    });
  };

  const handleOpenExternalMap = () => {
    if (driverCoords) {
      const scheme = Platform.select({ ios: 'maps:0,0?q=', android: 'geo:0,0?q=' });
      const latLng = `${driverCoords.lat},${driverCoords.lng}`;
      const label = encodeURIComponent(`Livreur DaloaMarket (${driver.name})`);
      const url = Platform.select({
        ios: `${scheme}${label}@${latLng}`,
        android: `${scheme}${latLng}(${label})`,
      });
      if (url) {
        Linking.openURL(url).catch(() => {
          const fallback = `https://www.google.com/maps/search/?api=1&query=${latLng}`;
          Linking.openURL(fallback);
        });
        return;
      }
    }
    const encoded = encodeURIComponent(`${deliveryAddress}, Daloa`);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encoded}`);
  };

  // Distance et heure d'arrivée seulement si l'acheteur a posé un point GPS :
  // calculées vers le centre de Daloa, elles seraient fausses.
  const trackingMetrics = driverCoords && buyerCoords ? computeDriverEta(driverCoords, buyerCoords) : null;

  const currentBadge = FRESHNESS_CONFIG[freshness];

  return (
    <View style={styles.cardContainer}>
      {/* En-tête : titre & badge fraîcheur */}
      <View style={styles.headerRow}>
        <View style={styles.headerTitleGroup}>
          <Radio size={16} color={colors.primary.DEFAULT} />
          <AppText variant="label" color={colors.text.DEFAULT}>
            Votre livreur en direct
          </AppText>
        </View>

        <View style={[styles.freshnessBadge, { backgroundColor: currentBadge.bgBadge }]}>
          <View style={[styles.pulseDot, { backgroundColor: currentBadge.dotColor }]} />
          <AppText variant="caption" color={currentBadge.textBadge} style={styles.freshnessText}>
            {currentBadge.label}
          </AppText>
        </View>
      </View>

      {/* Carte en direct : visible d'emblée, sans tap */}
      {(driverCoords || buyerCoords) && (
        <View style={styles.mapBox}>
          <LiveTrackingMap driver={driverCoords} home={buyerCoords ?? null} />
        </View>
      )}

      {/* Profil du livreur & bouton appel */}
      <View style={styles.driverSection}>
        <View style={styles.driverAvatar}>
          {driver.photo_url ? (
            <Image source={{ uri: driver.photo_url }} style={styles.avatarImg} contentFit="cover" />
          ) : (
            <AppText variant="bodyStrong" color={colors.primary.DEFAULT}>
              {driver.name.charAt(0).toUpperCase()}
            </AppText>
          )}
        </View>

        <View style={styles.driverInfo}>
          <AppText variant="bodyStrong" color={colors.text.DEFAULT} numberOfLines={1}>
            {driver.name}
          </AppText>
          <AppText variant="caption" color={colors.text.muted}>
            Livreur DaloaDelivery · {driver.vehicle_type || 'Moto'}
          </AppText>
        </View>

        {Boolean(driver.phone) && (
          <AppPressable onPress={handleCallDriver} style={styles.callButton}>
            <PhoneCall size={16} color={colors.status.success} />
          </AppPressable>
        )}
      </View>

      {/* Métriques clés en police tabulaire */}
      <View style={styles.metricsGrid}>
        <View style={styles.metricCard}>
          <Navigation size={14} color={colors.text.muted} />
          <AppText variant="caption" color={colors.text.muted}>
            Distance
          </AppText>
          <AppText variant="bodyStrong" color={colors.text.DEFAULT} style={styles.tabularNumber}>
            {trackingMetrics ? `${trackingMetrics.distanceKm} km` : '–'}
          </AppText>
        </View>

        <View style={styles.metricCard}>
          <Clock size={14} color={colors.text.muted} />
          <AppText variant="caption" color={colors.text.muted}>
            Arrivée estimée
          </AppText>
          <AppText variant="bodyStrong" color={colors.primary.DEFAULT} style={styles.tabularNumber}>
            {trackingMetrics ? `~${trackingMetrics.etaMinutes} min` : 'En route'}
          </AppText>
        </View>
      </View>

      <View style={styles.expandedContent}>
        <View style={styles.destinationBox}>
          <MapPin size={16} color={colors.secondary.DEFAULT} style={styles.pinIcon} />
          <View style={styles.destinationTextGroup}>
            <AppText variant="caption" color={colors.text.muted}>
              Livraison à
            </AppText>
            <AppText variant="body" color={colors.text.DEFAULT} numberOfLines={2}>
              {deliveryAddress}
            </AppText>
          </View>
        </View>
        <AppPressable onPress={handleOpenExternalMap} style={styles.expandToggle} accessibilityLabel="Ouvrir dans Google Maps">
          <ExternalLink size={15} color={colors.primary[700]} />
          <AppText variant="label" color={colors.primary[700]}>Ouvrir dans Google Maps</AppText>
        </AppPressable>
      </View>
    </View>
  );
}
