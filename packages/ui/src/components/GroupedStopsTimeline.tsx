import React from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Store, CheckCircle2, MapPin, XCircle } from 'lucide-react-native';
import { colors, radii, spacing } from '../tokens';
import { typography } from '../tokens/typography';
import { useAccent } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { GroupedPickupStop } from '@daloa/types';

export interface GroupedStopsTimelineProps {
  stops: GroupedPickupStop[];
  dropoffAddress: string;
  dropoffDistrict?: string | null;
  totalStops?: number;
  completedStops?: number;
  onConfirmStop?: (stop: GroupedPickupStop) => void;
  /** « Problème » sur un arrêt : boutique fermée, article absent… */
  onSkipStop?: (stop: GroupedPickupStop) => void;
  confirmingStopIndex?: number | null;
}

const CANCEL_LABELS: Record<string, string> = {
  'pickup_failed:shop_closed': 'Boutique fermée',
  'pickup_failed:item_missing': 'Article absent',
  'pickup_failed:seller_unreachable': 'Vendeur injoignable',
  'pickup_failed:item_damaged': 'Article abîmé',
  seller_unavailable: 'Annulée par le vendeur',
  buyer_cancelled: 'Annulée par le client',
};

function cancelLabel(reason?: string | null): string {
  if (!reason) return 'Retirée de la tournée';
  return CANCEL_LABELS[reason] || (reason.startsWith('refused_at_door') ? 'Refusée par le client' : 'Retirée de la tournée');
}

export const GroupedStopsTimeline: React.FC<GroupedStopsTimelineProps> = ({
  stops,
  dropoffAddress,
  dropoffDistrict,
  totalStops = stops.filter((s) => s.status !== 'cancelled').length,
  completedStops = stops.filter((s) => s.status === 'picked_up').length,
  onConfirmStop,
  onSkipStop,
  confirmingStopIndex,
}) => {
  const accent = useAccent();
  const allStopsCompleted = totalStops > 0 && completedStops >= totalStops;
  const currentSellerId = stops.find((s) => s.status === 'pending')?.sellerId;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={[styles.headerIconCircle, { backgroundColor: accent[50] }]}>
            <Store size={15} color={accent[700]} />
          </View>
          <View>
            <AppText variant="bodyStrong">Tournée multi-marchands</AppText>
            <AppText variant="caption" color={colors.text.subtle}>
              {completedStops} sur {totalStops} retraits effectués
            </AppText>
          </View>
        </View>

        <View
          style={[
            styles.progressBadge,
            { backgroundColor: allStopsCompleted ? colors.status.successLight : accent[50] },
          ]}
        >
          <AppText
            variant="overline"
            color={allStopsCompleted ? colors.status.successDark : accent[700]}
            style={styles.tabularNum}
          >
            {allStopsCompleted ? 'EN ROUTE LIVRAISON' : `STOP ${completedStops + 1}/${totalStops}`}
          </AppText>
        </View>
      </View>

      <View style={styles.timelineList}>
        {stops.map((stop, index) => {
          const isDone = stop.status === 'picked_up';
          const isCancelled = stop.status === 'cancelled';
          const isCurrent = !isDone && !isCancelled && stop.sellerId === currentSellerId;
          const stopNum = stop.stopIndex || index + 1;
          const isConfirming = confirmingStopIndex === stopNum;

          return (
            <View key={`${stop.sellerId}-${stopNum}`} style={styles.stopRow}>
              <View style={styles.indicatorCol}>
                <View
                  style={[
                    styles.stopCircle,
                    isDone
                      ? styles.circleDone
                      : isCancelled
                      ? styles.circlePending
                      : isCurrent
                      ? [styles.circleCurrent, { borderColor: accent.DEFAULT }]
                      : styles.circlePending,
                  ]}
                >
                  {isDone ? (
                    <CheckCircle2 size={13} color={colors.status.successDark} />
                  ) : isCancelled ? (
                    <XCircle size={13} color={colors.text.subtle} />
                  ) : (
                    <AppText
                      variant="caption"
                      color={isCurrent ? accent.DEFAULT : colors.text.subtle}
                      style={[styles.stopNumberText, styles.tabularNum]}
                    >
                      {stopNum}
                    </AppText>
                  )}
                </View>
                <View style={styles.connectingLine} />
              </View>

              <View style={styles.stopDetails}>
                <View style={styles.stopTitleRow}>
                  <AppText
                    variant="bodyStrong"
                    numberOfLines={1}
                    color={isCancelled ? colors.text.subtle : undefined}
                    style={isCancelled ? styles.struck : undefined}
                  >
                    {stop.shopName}
                  </AppText>
                  <View style={[styles.statusPill, isDone ? styles.pillDone : styles.pillPending]}>
                    <AppText
                      variant="overline"
                      color={isDone ? colors.status.successDark : colors.text.muted}
                    >
                      {isDone ? 'COLLECTÉ' : isCancelled ? 'RETIRÉE' : isCurrent ? 'EN COURS' : 'EN ATTENTE'}
                    </AppText>
                  </View>
                </View>

                <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                  {isCancelled ? cancelLabel(stop.cancelReason) : stop.address || stop.district || 'Daloa'}
                </AppText>

                {!isDone && !isCancelled && (onConfirmStop || onSkipStop) && (
                  <View style={styles.stopActions}>
                    {onConfirmStop && (
                      <TouchableOpacity
                        onPress={() => onConfirmStop({ ...stop, stopIndex: stopNum })}
                        disabled={isConfirming}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        style={[styles.confirmStopBtn, { backgroundColor: accent.DEFAULT }]}
                      >
                        {isConfirming ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <AppText variant="caption" color="#FFFFFF" style={{ fontFamily: typography.families.bold }}>
                            Saisir le code de la boutique
                          </AppText>
                        )}
                      </TouchableOpacity>
                    )}
                    {onSkipStop && (
                      <TouchableOpacity
                        onPress={() => onSkipStop({ ...stop, stopIndex: stopNum })}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        style={styles.problemBtn}
                      >
                        <AppText variant="caption" color={colors.text.body} style={{ fontFamily: typography.families.bold }}>
                          Problème
                        </AppText>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            </View>
          );
        })}

        <View style={styles.stopRow}>
          <View style={styles.indicatorCol}>
            <View
              style={[
                styles.stopCircle,
                allStopsCompleted
                  ? [styles.circleCurrent, { borderColor: accent.DEFAULT }]
                  : styles.circlePending,
              ]}
            >
              <MapPin
                size={12}
                color={allStopsCompleted ? accent.DEFAULT : colors.text.subtle}
              />
            </View>
          </View>

          <View style={styles.stopDetails}>
            <View style={styles.stopTitleRow}>
              <AppText variant="bodyStrong">Livraison finale</AppText>
              <View
                style={[
                  styles.statusPill,
                  allStopsCompleted ? styles.pillCurrent : styles.pillPending,
                ]}
              >
                <AppText
                  variant="overline"
                  color={allStopsCompleted ? accent[700] : colors.text.muted}
                >
                  {allStopsCompleted ? 'EN LIVRAISON' : 'DESTINATION'}
                </AppText>
              </View>
            </View>

            <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
              {dropoffAddress} {dropoffDistrict ? `(${dropoffDistrict})` : ''}
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.lg,
    padding: spacing[3],
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing[3],
    paddingBottom: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  headerIconCircle: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBadge: {
    paddingHorizontal: spacing[2],
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  timelineList: {
    gap: 0,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    minHeight: 48,
  },
  indicatorCol: {
    alignItems: 'center',
    width: 24,
  },
  stopCircle: {
    width: 22,
    height: 22,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  circleDone: {
    borderColor: colors.status.successDark,
    backgroundColor: colors.status.successLight,
  },
  circleCurrent: {
    backgroundColor: colors.bg.surface,
  },
  circlePending: {
    borderColor: colors.border.DEFAULT,
    backgroundColor: colors.bg.subtle,
  },
  stopNumberText: {
    fontSize: 10,
    fontFamily: typography.families.bold,
  },
  connectingLine: {
    width: 2,
    flex: 1,
    minHeight: 24,
    backgroundColor: colors.border.subtle,
    marginVertical: 2,
  },
  stopDetails: {
    flex: 1,
    paddingBottom: spacing[2],
  },
  stopTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[1],
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.sm,
  },
  pillDone: {
    backgroundColor: colors.status.successLight,
  },
  pillCurrent: {
    backgroundColor: colors.bg.subtle,
  },
  pillPending: {
    backgroundColor: colors.bg.subtle,
  },
  stopActions: {
    flexDirection: 'row',
    gap: spacing[2],
    marginTop: 8,
  },
  confirmStopBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  problemBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  tabularNum: {
    fontVariant: ['tabular-nums'],
  },
});
