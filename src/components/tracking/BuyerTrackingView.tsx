import React, { useMemo, useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Banknote, Check, ChevronRight, Gift, MapPin, MessageCircle, Navigation, Package, PhoneCall, ShieldCheck, Store, WifiOff } from 'lucide-react-native';
import { computeDriverEta } from '@daloa/api';
import { AppPressable, AppText, colors, radii, spacing, typography } from '@daloa/ui';
import { buildWhatsAppLink, formatFCFA, haversineDistance, Haptics, isPickupMode } from '@daloa/utils';
import { getSupportWhatsAppUrl } from '@daloa/config';
import { LiveTrackingMap } from '../maps/LiveTrackingMap';
import { giftCodeWhatsAppUrl } from '../../lib/gifts';
import { useLiveDriverLocation } from '../../hooks/useLiveDriverLocation';
import { getBuyerTrackingState, type GroupedProgress } from './trackingState';
import { GroupStopsSheet } from './GroupStopsSheet';

import { useScreenTop } from '../../hooks/useScreenTop';
interface BuyerTrackingViewProps {
  order: any;
  grouped?: (GroupedProgress & { stops?: any[]; orders?: any[] }) | null;
  onBack: () => void;
  /** Affiche « Annuler » tant que le colis n'est pas parti. */
  onCancel?: () => void;
  onReportProblem: () => void;
  /** Bandeau « commande envoyée » juste après la commande. */
  banner?: React.ReactNode;
  /** Le reste de l'écran (articles, vendeur, récapitulatif). */
  children?: React.ReactNode;
}

/**
 * Suivi acheteur d'une commande en cours (maquette « Suivi de commande ») :
 * la carte en grand quand un livreur roule, et une feuille qui répond à une
 * seule question : où en est-on, et qu'est-ce que je dois faire.
 */
export function BuyerTrackingView({ order, grouped, onBack, onCancel, onReportProblem, banner, children }: BuyerTrackingViewProps) {
  const insets = useSafeAreaInsets();
  const [showStops, setShowStops] = useState(false);
  const screenTop = useScreenTop();
  const { height } = useWindowDimensions();
  const assignment = order.delivery_assignment;
  const driver = order.delivery_person;
  const seller = order.seller;
  const sellerName: string = seller?.shop_name || seller?.full_name?.split(' ')[0] || 'Le vendeur';
  const isPickup = isPickupMode(order.delivery_mode);
  const isCod = order.payment_method === 'cod';
  const isCashAtShop = order.payment_method === 'cash_at_shop';

  const home = order.delivery_lat != null && order.delivery_lng != null ? { lat: Number(order.delivery_lat), lng: Number(order.delivery_lng) } : null;
  const live = useLiveDriverLocation(assignment?.delivery_person_id ? assignment?.id : null, {
    coords:
      assignment?.current_driver_lat && assignment?.current_driver_lng
        ? { lat: Number(assignment.current_driver_lat), lng: Number(assignment.current_driver_lng) }
        : null,
    updatedAt: assignment?.driver_location_updated_at,
  });
  const eta = live.coords && home ? computeDriverEta(live.coords, home).etaMinutes : null;

  const baseState = useMemo(
    () => getBuyerTrackingState(order, { sellerName, driverName: driver?.name, etaMinutes: eta, grouped }),
    [order, sellerName, driver?.name, eta, grouped]
  );

  // Les derniers mètres (maquettes « Tout proche », « Devant chez vous ») et
  // le signal perdu (« Position pas à jour ») précisent l'étape « en route ».
  const driverFirst = driver?.name?.split(' ')[0] || 'Le livreur';
  const distanceM = live.coords && home ? Math.round(haversineDistance(live.coords, home) * 1000) : null;
  const staleMin = live.lastUpdateMs ? Math.floor((Date.now() - live.lastUpdateMs) / 60_000) : null;
  const isStale = baseState.phase === 'route' && live.coords != null && staleMin != null && staleMin >= 3;
  const atDoor = baseState.phase === 'route' && !isStale && distanceM != null && distanceM <= 80;
  const near = baseState.phase === 'route' && !isStale && !atDoor && distanceM != null && distanceM <= 500;
  const state = useMemo(() => {
    if (isStale) {
      return {
        ...baseState,
        eyebrow: 'Position pas à jour',
        title: `Vu il y a ${staleMin} min`,
        sub: `${driverFirst} traverse peut-être une zone sans réseau : la livraison continue.`,
      };
    }
    if (atDoor) {
      return {
        ...baseState,
        eyebrow: 'Devant chez vous',
        title: `${driverFirst} est devant chez vous`,
        sub: isCod ? 'Vérifiez le colis, puis payez.' : 'Vérifiez le colis, puis donnez le code.',
        done: 3,
        partial: true,
      };
    }
    if (near) {
      return {
        ...baseState,
        eyebrow: 'Tout proche',
        title: `${driverFirst} est à ${Math.max(50, Math.round(distanceM! / 50) * 50)} m`,
        sub: isCod
          ? `Il arrive dans 1 à 2 min. Préparez ${formatFCFA(order.total_amount)}.`
          : 'Il arrive dans 1 à 2 min. Préparez votre code.',
        done: 3,
        partial: false,
      };
    }
    return baseState;
  }, [baseState, isStale, atDoor, near, staleMin, distanceM, driverFirst, isCod, order.total_amount]);

  const showMap = !isPickup && (state.phase === 'route' || (state.phase === 'collect' && Boolean(driver))) && Boolean(live.coords || home);
  const mapHeight = Math.round(Math.min(Math.max(height * 0.42, 260), 420));
  const code: string | undefined = assignment?.delivery_otp;
  const showCode = Boolean(code) && (isPickup || order.payment_method === 'online');
  const photo = order.listing?.photos?.[0];
  // « Offrir » : la personne reçoit le colis et donne le code au livreur.
  const giftName: string | null = order.is_gift ? order.recipient_name || 'la personne' : null;

  const call = (phone?: string | null) => {
    if (!phone) return;
    Haptics.lightImpact();
    Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`);
  };
  const whatsapp = (phone?: string | null) => {
    const link = buildWhatsAppLink(phone, `Bonjour, c'est pour la commande DaloaMarket #${order.id.slice(0, 8).toUpperCase()}.`);
    if (link) Linking.openURL(link);
  };
  const directionsToShop = () => {
    const lat = seller?.shop_latitude;
    const lng = seller?.shop_longitude;
    const query = lat && lng ? `${lat},${lng}` : encodeURIComponent(`${sellerName}, ${seller?.district || ''} Daloa`);
    const url =
      Platform.OS === 'ios' && lat && lng ? `maps:0,0?q=${query}` : `https://www.google.com/maps/dir/?api=1&destination=${query}`;
    Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`));
  };

  return (
    <View style={styles.root}>
      {showMap && (
        <View style={{ height: mapHeight }}>
          <LiveTrackingMap driver={live.coords} home={home} />
        </View>
      )}

      <AppPressable
        onPress={onBack}
        style={[styles.backBtn, { top: screenTop }, !showMap && styles.backBtnFlat]}
        accessibilityLabel="Retour"
      >
        <ArrowLeft size={20} color={colors.text.DEFAULT} />
      </AppPressable>

      <ScrollView
        style={[styles.sheet, showMap ? styles.sheetOverMap : { paddingTop: insets.top + 56 }]}
        contentContainerStyle={[styles.sheetContent, { paddingBottom: Math.max(insets.bottom, spacing[6]) }]}
        showsVerticalScrollIndicator={false}
      >
        {showMap && <View style={styles.grabber} />}
        {banner}

        {/* 1. Où en est-on */}
        <View style={styles.headline}>
          <AppText variant="label" color={colors.primary[700]}>{state.eyebrow}</AppText>
          <AppText variant="h1" style={styles.title}>{state.title}</AppText>
          <AppText variant="body" color={colors.text.muted}>{state.sub}</AppText>
        </View>

        <Progress steps={state.steps} done={state.done} partial={state.partial} />

        {atDoor && isCod && (
          <View style={styles.card}>
            {[
              { t: 'Vérifiez le colis', d: 'Ouvrez-le devant le livreur si besoin.' },
              { t: `Payez ${formatFCFA(order.total_amount)}`, d: 'En espèces, au livreur.' },
              { t: 'Le livreur valide la remise', d: 'Vous recevez la confirmation ici.' },
            ].map((step, i) => (
              <View key={step.t} style={[styles.stopRow, i > 0 && styles.stopDivider]}>
                <View style={styles.stopDot}>
                  <AppText variant="label" color={colors.text.muted}>{i + 1}</AppText>
                </View>
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{step.t}</AppText>
                  <AppText variant="caption" color={colors.text.muted}>{step.d}</AppText>
                </View>
              </View>
            ))}
          </View>
        )}

        {isStale && (
          <View style={styles.staleCard}>
            <WifiOff size={18} color={colors.status.warningDark} />
            <AppText variant="caption" color={colors.text.body} style={styles.flex}>
              Dernière position il y a {staleMin} min. La carte se remet à jour dès que le réseau revient.
            </AppText>
          </View>
        )}

        {/* 2. L'argent : à payer en espèces, ou bloqué en sécurité */}
        {(isCod || isCashAtShop) && (
          <View style={styles.cashCard}>
            <Banknote size={22} color={colors.primary[700]} />
            <View style={styles.flex}>
              <AppText variant="caption" color={colors.text.muted}>
                {isCashAtShop ? 'À payer sur place' : 'À payer en espèces à la livraison'}
              </AppText>
              <AppText variant="h2" style={styles.tnum}>{formatFCFA(order.total_amount)}</AppText>
              <AppText variant="caption" color={colors.text.muted}>
                {isCashAtShop
                  ? 'Vérifiez l’article avant de payer.'
                  : 'L’appoint aide le livreur. Payez seulement une fois le colis vérifié.'}
              </AppText>
            </View>
          </View>
        )}
        {!isCod && !isCashAtShop && state.phase === 'seller' && (
          <View style={styles.safeRow}>
            <ShieldCheck size={18} color={colors.status.successDark} />
            <AppText variant="caption" color={colors.text.body} style={styles.flex}>
              Votre argent est bloqué chez DaloaMarket. Le vendeur ne le reçoit qu’après la livraison.
            </AppText>
          </View>
        )}

        {/* 3. Plusieurs vendeurs : où en est la collecte */}
        {grouped?.stops && grouped.stops.length > 1 && state.phase !== 'route' && (
          <View style={styles.card}>
            {grouped.stops.map((s: any, i: number) => {
              const done = s.status === 'picked_up';
              return (
                <View key={s.sellerId || i} style={[styles.stopRow, i > 0 && styles.stopDivider]}>
                  <View style={[styles.stopDot, done && styles.stopDotDone]}>
                    {done ? <Check size={14} color={colors.text.inverse} /> : <AppText variant="label" color={colors.text.muted}>{i + 1}</AppText>}
                  </View>
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong" numberOfLines={1}>{s.shopName}</AppText>
                    <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>{s.district || s.address || 'Daloa'}</AppText>
                  </View>
                  <AppText variant="caption" color={done ? colors.status.successDark : colors.text.muted}>
                    {done ? 'Récupéré' : 'À récupérer'}
                  </AppText>
                </View>
              );
            })}
            {grouped.orders && grouped.orders.length > 1 && (
              <AppPressable onPress={() => setShowStops(true)} style={[styles.stopRow, styles.stopDivider]} accessibilityLabel="Voir le détail par boutique">
                <AppText variant="label" color={colors.primary[700]} style={styles.flex}>Voir le détail par boutique</AppText>
                <ChevronRight size={16} color={colors.primary[700]} />
              </AppPressable>
            )}
          </View>
        )}

        {/* 4. La personne à joindre */}
        {!isPickup && driver && (
          <View style={styles.personRow}>
            {driver.photo_url ? (
              <Image source={{ uri: driver.photo_url }} style={styles.avatar} contentFit="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <AppText variant="bodyStrong" color={colors.primary[700]}>{initials(driver.name)}</AppText>
              </View>
            )}
            <View style={styles.flex}>
              <AppText variant="bodyStrong" numberOfLines={1}>{driver.name}</AppText>
              <AppText variant="caption" color={colors.text.muted}>
                {capitalize(driver.vehicle_type || 'moto')}
                {driver.rating ? ` · ${String(Number(driver.rating).toFixed(1)).replace('.', ',')} sur 5` : ''}
              </AppText>
            </View>
            {driver.phone && (
              <>
                <AppPressable onPress={() => whatsapp(driver.phone)} style={[styles.roundBtn, styles.waBtn]} accessibilityLabel="Écrire au livreur sur WhatsApp">
                  <MessageCircle size={20} color={colors.status.successDark} />
                </AppPressable>
                <AppPressable onPress={() => call(driver.phone)} style={[styles.roundBtn, styles.callBtn]} accessibilityLabel="Appeler le livreur">
                  <PhoneCall size={20} color={colors.text.inverse} />
                </AppPressable>
              </>
            )}
          </View>
        )}

        {isPickup && (
          <View style={styles.card}>
            <View style={styles.shopRow}>
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Store size={20} color={colors.primary[700]} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={1}>{sellerName}</AppText>
                <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>{seller?.district || 'Daloa'}</AppText>
              </View>
            </View>
            <AppPressable onPress={directionsToShop} style={styles.outlineBtn} accessibilityLabel="Itinéraire vers la boutique">
              <Navigation size={16} color={colors.primary[700]} />
              <AppText variant="label" color={colors.primary[700]}>Itinéraire</AppText>
            </AppPressable>
          </View>
        )}

        {/* 5. Le code à donner */}
        {showCode && (
          <View style={styles.codeRow}>
            <View style={styles.flex}>
              <AppText variant="caption" color={colors.text.body}>
                {isPickup
                  ? `Code de retrait · ${order.seller?.shop_name || order.seller?.full_name || 'boutique'}`
                  : 'Code de remise'}
              </AppText>
              <AppText variant="caption" color={colors.text.muted}>
                {isPickup
                  ? 'Valable seulement dans cette boutique'
                  : giftName
                    ? `${giftName} le donne au livreur une fois le cadeau en main.`
                    : order.delivery_group_id
                      ? 'Un seul code pour toutes les boutiques. À donner une fois tout en main.'
                      : 'À donner une fois le colis en main'}
              </AppText>
            </View>
            <AppText style={styles.code}>{spaced(code!)}</AppText>
          </View>
        )}

        {giftName && (
          <View style={styles.giftCard}>
            <View style={styles.giftHead}>
              <Gift size={20} color={colors.primary[700]} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">Cadeau pour {giftName}</AppText>
                <AppText variant="caption" color={colors.text.muted}>
                  Le livreur l’appelle et ne parle pas du prix.
                </AppText>
                {order.gift_message ? (
                  <AppText variant="caption" color={colors.text.body} style={styles.giftQuote}>« {order.gift_message} »</AppText>
                ) : null}
              </View>
            </View>
            {showCode && order.recipient_phone ? (
              <AppPressable
                onPress={() => {
                  Haptics.lightImpact();
                  Linking.openURL(
                    giftCodeWhatsAppUrl({
                      recipientName: giftName,
                      recipientPhone: order.recipient_phone,
                      fromName: order.buyer?.full_name,
                      message: order.gift_message,
                      code: code!,
                    })
                  ).catch(() => {});
                }}
                style={styles.giftSend}
                accessibilityLabel={`Envoyer le code à ${giftName} sur WhatsApp`}
              >
                <MessageCircle size={18} color={colors.text.inverse} />
                <AppText variant="label" color={colors.text.inverse}>Envoyer le code à {giftName}</AppText>
              </AppPressable>
            ) : null}
          </View>
        )}

        {/* 6. Ce qu'on a commandé */}
        <View style={styles.itemRow}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.thumb} contentFit="cover" />
          ) : (
            <View style={[styles.thumb, styles.avatarFallback]}>
              <Package size={18} color={colors.text.subtle} />
            </View>
          )}
          <View style={styles.flex}>
            <AppText variant="bodyStrong" numberOfLines={1}>{order.listing?.title || 'Votre commande'}</AppText>
            <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
              {sellerName} · {formatFCFA(order.total_amount)}
            </AppText>
          </View>
        </View>

        {children}

        <View style={styles.footer}>
          {onCancel ? (
            <AppPressable onPress={onCancel} style={styles.footerLink} accessibilityLabel="Annuler la commande">
              <AppText variant="label" color={colors.status.errorDark}>Annuler</AppText>
            </AppPressable>
          ) : (
            <View />
          )}
          <AppPressable onPress={onReportProblem} style={styles.footerLink} accessibilityLabel="Signaler un problème">
            <AppText variant="label" color={colors.text.muted}>Un souci ?</AppText>
            <ChevronRight size={16} color={colors.text.muted} />
          </AppPressable>
        </View>
        {isStale && staleMin != null && staleMin >= 20 && (
          <AppPressable
            onPress={() => Linking.openURL(getSupportWhatsAppUrl(`Bonjour, pas de nouvelles du livreur pour la commande #${order.id.slice(0, 8).toUpperCase()}.`))}
            style={styles.footerLink}
            accessibilityLabel="Contacter le support"
          >
            <AppText variant="label" color={colors.primary[700]}>Toujours rien après 20 min ? Contacter le support</AppText>
          </AppPressable>
        )}
        {!isPickup && order.delivery_address && !showMap && (
          <View style={styles.addressRow}>
            <MapPin size={14} color={colors.secondary.DEFAULT} />
            <AppText variant="caption" color={colors.text.muted} numberOfLines={2} style={styles.flex}>
              Livraison à {order.delivery_address}
            </AppText>
          </View>
        )}
      </ScrollView>
      {grouped?.orders && grouped.orders.length > 1 && (
        <GroupStopsSheet visible={showStops} onClose={() => setShowStops(false)} orders={grouped.orders} stops={grouped.stops} />
      )}
    </View>
  );
}

function Progress({ steps, done, partial }: { steps: string[]; done: number; partial: boolean }) {
  return (
    <View style={styles.progress}>
      <View style={styles.progressBars}>
        {steps.map((s, i) => (
          <View key={s} style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: i < done ? '100%' : i === done && partial ? '55%' : '0%' },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.progressBars}>
        {steps.map((s, i) => (
          <AppText
            key={s}
            variant="caption"
            color={i === done || (i === steps.length - 1 && done >= steps.length) ? colors.text.DEFAULT : colors.text.muted}
            style={[styles.progressLabel, i === done && styles.progressLabelCurrent]}
            numberOfLines={1}
          >
            {s}
          </AppText>
        ))}
      </View>
    </View>
  );
}

const initials = (name?: string | null) =>
  (name || 'L')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
/** « 482193 » devient « 48 21 93 » : plus facile à lire à voix haute. */
const spaced = (c: string) => c.replace(/\s+/g, '').replace(/(\d{2})(?=\d)/g, '$1 ');

const styles = StyleSheet.create({
  staleCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14,
    backgroundColor: '#FFFBEB',
  },
  root: { flex: 1, backgroundColor: colors.bg.DEFAULT },
  giftCard: { gap: spacing[3], padding: spacing[4], borderRadius: 18, backgroundColor: colors.primary[50], borderWidth: 1, borderColor: colors.primary[100] },
  giftHead: { flexDirection: 'row', gap: spacing[3], alignItems: 'flex-start' },
  giftQuote: { fontStyle: 'italic', marginTop: 4 },
  giftSend: { minHeight: 48, borderRadius: 14, backgroundColor: '#1FA855', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  flex: { flex: 1, minWidth: 0 },
  tnum: { fontVariant: ['tabular-nums'] },
  backBtn: {
    position: 'absolute',
    left: spacing[4],
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  backBtnFlat: { shadowOpacity: 0, elevation: 0, borderWidth: 1, borderColor: colors.border.DEFAULT },
  sheet: { flex: 1, backgroundColor: colors.bg.surface },
  sheetOverMap: {
    marginTop: -24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 8,
  },
  sheetContent: { paddingHorizontal: spacing[5], paddingTop: spacing[3], gap: spacing[4], maxWidth: 640, width: '100%', alignSelf: 'center' },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border.DEFAULT, alignSelf: 'center' },
  headline: { gap: 4 },
  title: { fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  progress: { gap: 8 },
  progressBars: { flexDirection: 'row', gap: 6 },
  progressTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.bg.subtle, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.primary.DEFAULT, borderRadius: 3 },
  progressLabel: { flex: 1, fontSize: 11 },
  progressLabelCurrent: { fontFamily: typography.families.semibold },
  cashCard: {
    flexDirection: 'row',
    gap: spacing[3],
    padding: spacing[4],
    borderRadius: radii.xl,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
  },
  safeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], padding: spacing[3], borderRadius: radii.lg, backgroundColor: colors.status.successLight },
  card: { borderWidth: 1, borderColor: colors.border.DEFAULT, borderRadius: radii.xl, padding: spacing[3], gap: spacing[3] },
  stopRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  stopDivider: { paddingTop: spacing[3], borderTopWidth: 1, borderTopColor: colors.bg.subtle },
  stopDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.bg.subtle, alignItems: 'center', justifyContent: 'center' },
  stopDotDone: { backgroundColor: colors.status.success },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[3], borderWidth: 1, borderColor: colors.bg.subtle, borderRadius: radii.xl },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  avatarFallback: { backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center' },
  roundBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  waBtn: { backgroundColor: colors.status.successLight },
  callBtn: { backgroundColor: colors.status.successDark },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.primary[100],
    backgroundColor: colors.primary[50],
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[4],
    borderRadius: radii.xl,
    backgroundColor: colors.bg.DEFAULT,
  },
  code: { fontSize: 22, fontFamily: typography.families.extrabold, letterSpacing: 3, fontVariant: ['tabular-nums'], color: colors.text.DEFAULT },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  thumb: { width: 48, height: 48, borderRadius: radii.md, backgroundColor: colors.bg.subtle },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 4 },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
