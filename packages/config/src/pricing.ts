import { OrderFeeBreakdown } from '@daloa/types';

/**
 * Bornes du devis de livraison — la « règle de tarification unique ».
 *
 * Ces valeurs étaient jusqu'ici recopiées en dur dans `ordersService`,
 * `payments.js` et le checkout web, chacun avec ses propres nombres. Elles sont
 * la référence : toute autre implémentation (web, serveur Railway, SQL) doit
 * produire le même résultat, ce que vérifie le test de parité.
 */
export const DELIVERY_DISTANCE_RULE = {
  /** Plancher facturable : une course reste une course même à 100 m. */
  minKm: 0.5,
  /** Plafond intra-urbain de Daloa. */
  maxKm: 15,
  /** Majoration appliquée à la distance à vol d'oiseau quand aucun itinéraire
   *  routier n'est disponible (réseau coupé, quota Mapbox). */
  roadFactor: 1.3,
  /** Borne haute de vraisemblance d'une distance routière transmise par un
   *  client, exprimée en multiple du vol d'oiseau. Au-delà, la valeur est
   *  refusée et remplacée par `haversine × roadFactor`. */
  maxRoadRatio: 1.8,
};

/** Grille tarifaire officielle DaloaMarket & DaloaDelivery */
export const PRICING_CONFIG = {
  // Frais de livraison kilométriques
  delivery: {
    baseFee: 500, // FCFA
    baseKm: 1.5, // km inclus dans le tarif de base
    ratePerAdditionalKm: 85, // FCFA par km supplémentaire
    driverCommissionRate: 0.10, // 10% retenu par la plateforme sur la livraison
  },

  // Livraison Groupée Multi-Marchands (F06)
  groupedDelivery: {
    additionalStopFee: 300, // FCFA par boutique supplémentaire
    driverBonusPerStop: 250, // FCFA reversé au livreur par stop additionnel collecté
  },

  // Commissions sur les ventes d'articles
  marketplace: {
    /** Montant minimum d'une annonce, variantes comprises (FCFA). */
    minListingPrice: 300,
    buyerServiceFeeRate: 0.02, // 2% frais de service acheteur (sécurisation & infrastructure)
    standardSellerFeeRate: 0.035, // 3.5% commission vendeur standard
    proSellerFeeRate: 0.025, // 2.5% commission vendeur Pro
  },

  // DaloaFood. Doit rester identique à system_settings.food_config
  // (lu par la RPC food_place_order). Livraison : même grille que `delivery`.
  food: {
    restaurantCommissionRate: 0.10, // 10 % retenu sur le montant des plats
    buyerServiceFee: 0, // FCFA par commande
    acceptTimeoutMin: 5, // le resto doit accepter en 5 min, sinon annulation et remboursement
    paymentTimeoutMin: 30, // paiement en ligne non reçu : annulation
    maxKm: 15,
  },

  // Forfaits Pro & Monétisation
  proSubscription: {
    monthlyPrice: 2500, // FCFA / mois
    annualPrice: 25000, // FCFA / an (2 mois offerts)
  },

  // Le boost se paie en crédits : voir BOOST_CREDIT_OPTIONS.

  // Packs d'annonces
  packs: [
    { id: 'bronze', name: 'Pack Bronze', credits: 5, price: 500, popular: false },
    { id: 'silver', name: 'Pack Argent', credits: 12, price: 1000, popular: true },
    { id: 'gold', name: 'Pack Or', credits: 30, price: 2000, popular: false },
  ],

  // Sponsoring Carrousel Accueil (Boost Supérieur VIP réservé aux Vendeurs Pro)
  carouselBannerPacks: [
    { id: 'carousel_7d', days: 7, price: 3000, label: '7 jours de diffusion', popular: false },
    { id: 'carousel_14d', days: 14, price: 5000, label: '14 jours de diffusion', popular: true },
    { id: 'carousel_30d', days: 30, price: 10000, label: '30 jours de diffusion', popular: false },
  ],

  // La phase n'est plus codée ici : elle vient de system_settings.phase_config
  // (commission via `sellerFeeOverride`, 0 en phase 0). L'ancien interrupteur
  // `isFreeModeActive`, figé à true, faisait afficher 0 % de commission par
  // l'app même en phase 1, alors que la base prélève 3,5 % / 2,5 %.
  phase0: {
    maxFreeListingsPerUser: 999999,
    disableListingPublishFees: true,
  },
};

/**
 * Boost d'une annonce, payé en crédits. Doit rester identique à la RPC
 * `buy_boost_with_credits` (1 jour = 1, 2 jours = 2, 7 jours = 5) et à
 * `BOOST_CREDIT_COSTS` du web.
 */
export const BOOST_CREDIT_OPTIONS = [
  { days: 1, credits: 1, label: '24 heures' },
  { days: 2, credits: 2, label: '2 jours' },
  { days: 7, credits: 5, label: '7 jours' },
] as const;

/** Applique les bornes du devis à une distance brute (en km, 1 décimale). */
export function clampBillableDistanceKm(distanceKm: number): number {
  const { minKm, maxKm } = DELIVERY_DISTANCE_RULE;
  if (!Number.isFinite(distanceKm)) return minKm;
  return Math.min(maxKm, Math.max(minKm, Math.round(distanceKm * 10) / 10));
}

/**
 * Retient une distance routière seulement si elle est plausible au regard de la
 * distance à vol d'oiseau, sinon retombe sur l'estimation `× roadFactor`.
 *
 * C'est la règle qu'applique aussi la RPC `create_cod_order` : une fonction SQL
 * ne peut pas appeler Mapbox, elle reçoit donc la distance routière du client et
 * la borne ici plutôt que de lui faire confiance.
 */
export function reconcileRoadDistanceKm(
  roadKm: number | null | undefined,
  straightKm: number
): number {
  const { roadFactor, maxRoadRatio } = DELIVERY_DISTANCE_RULE;
  const estimated = clampBillableDistanceKm(straightKm * roadFactor);

  if (roadKm == null || !Number.isFinite(roadKm) || roadKm <= 0) return estimated;

  const bounded = clampBillableDistanceKm(roadKm);
  // Une route est toujours au moins aussi longue que le vol d'oiseau, et jamais
  // démesurément plus longue à l'échelle de Daloa.
  if (bounded + 0.05 < clampBillableDistanceKm(straightKm)) return estimated;
  if (straightKm > 0 && bounded > straightKm * maxRoadRatio) return estimated;

  return bounded;
}

/** Calcule le tarif de livraison en FCFA en fonction de la distance en kilomètres */
export function calculateDeliveryFee(distanceKm: number, customFeeOverride?: number | null): number {
  if (customFeeOverride != null && customFeeOverride >= 0) {
    return Math.round(customFeeOverride / 50) * 50;
  }

  const { baseFee, baseKm, ratePerAdditionalKm } = PRICING_CONFIG.delivery;
  if (distanceKm <= baseKm) {
    return baseFee;
  }

  const extraKm = distanceKm - baseKm;
  const extraFee = Math.round(extraKm * ratePerAdditionalKm);
  return Math.round((baseFee + extraFee) / 50) * 50;
}

/** Calcule la ventilation complète d'une commande Escrow */
export function calculateOrderBreakdown(params: {
  productPrice: number;
  quantity?: number;
  distanceKm: number;
  isProSeller?: boolean;
  deliveryMode?: 'delivery' | 'pickup' | 'pickup_point';
  paymentMethod?: 'online' | 'cod' | 'cash_at_shop' | string;
  deliveryFeeOverride?: number | null;
  /**
   * Override du taux de commission vendeur issu de la config de phase
   * (system_settings → phase_config.seller_fee_override). Ex : 0 = gratuit en
   * Phase 0. `null`/`undefined` = utiliser la grille standard/Pro.
   */
  sellerFeeOverride?: number | null;
}): OrderFeeBreakdown {
  const quantity = params.quantity && params.quantity > 0 ? params.quantity : 1;
  const productSubtotal = params.productPrice * quantity;

  const deliveryFee =
    params.deliveryMode === 'pickup'
      ? 0
      : calculateDeliveryFee(params.distanceKm, params.deliveryFeeOverride);

  const isPickup = params.deliveryMode === 'pickup' || params.deliveryMode === 'pickup_point';
  const isCash = isPickup || params.paymentMethod === 'cash_at_shop' || params.paymentMethod === 'cod';
  const buyerServiceFee = isCash ? 0 : Math.round(productSubtotal * PRICING_CONFIG.marketplace.buyerServiceFeeRate);

  const sellerFeeRate = params.isProSeller
    ? PRICING_CONFIG.marketplace.proSellerFeeRate
    : PRICING_CONFIG.marketplace.standardSellerFeeRate;

  // Même règle que create_cod_order et Railway : commission imposée par la
  // phase (`seller_fee_override`, 0 en phase 0) si elle existe, sinon grille.
  const sellerCommission =
    params.sellerFeeOverride != null
      ? Math.round(productSubtotal * params.sellerFeeOverride)
      : Math.round(productSubtotal * sellerFeeRate);

  const sellerNetPayout = productSubtotal - sellerCommission;

  const driverPlatformFee = Math.round(
    deliveryFee * PRICING_CONFIG.delivery.driverCommissionRate
  );
  const driverNetPayout = deliveryFee - driverPlatformFee;

  const totalAmount = productSubtotal + deliveryFee + buyerServiceFee;

  return {
    productPrice: params.productPrice,
    quantity,
    productSubtotal,
    deliveryFee,
    buyerServiceFee,
    totalAmount,
    sellerCommission,
    sellerNetPayout,
    driverFee: driverPlatformFee,
    driverNetPayout,
  };
}

export interface GroupedDeliveryBreakdown {
  totalGroupedFee: number;
  baseFee: number;
  additionalFee: number;
  sumIndividualFees: number;
  savings: number;
  stopCount: number;
  driverTotalGain: number;
}

/**
 * Calcule le devis de livraison groupée multi-marchands (F06).
 * Dégressif : base = max(frais individuels), puis +300 F par stop supplémentaire.
 */
export function calculateGroupedDeliveryQuote(
  sellerDeliveryFees: number[],
  customAdditionalRate?: number
): GroupedDeliveryBreakdown {
  if (!sellerDeliveryFees || sellerDeliveryFees.length === 0) {
    return {
      totalGroupedFee: 0,
      baseFee: 0,
      additionalFee: 0,
      sumIndividualFees: 0,
      savings: 0,
      stopCount: 0,
      driverTotalGain: 0,
    };
  }

  const stopCount = sellerDeliveryFees.length;
  const sumIndividualFees = sellerDeliveryFees.reduce((a, b) => a + b, 0);
  const baseFee = Math.max(...sellerDeliveryFees);

  if (stopCount === 1) {
    const driverGain = Math.round(baseFee * (1 - PRICING_CONFIG.delivery.driverCommissionRate));
    return {
      totalGroupedFee: baseFee,
      baseFee,
      additionalFee: 0,
      sumIndividualFees,
      savings: 0,
      stopCount: 1,
      driverTotalGain: driverGain,
    };
  }

  const rate = customAdditionalRate ?? PRICING_CONFIG.groupedDelivery.additionalStopFee;
  const additionalStops = stopCount - 1;
  const additionalFee = additionalStops * rate;
  const totalGroupedFee = baseFee + additionalFee;
  const savings = Math.max(0, sumIndividualFees - totalGroupedFee);

  const baseDriverGain = Math.round(baseFee * (1 - PRICING_CONFIG.delivery.driverCommissionRate));
  const driverBonus = additionalStops * PRICING_CONFIG.groupedDelivery.driverBonusPerStop;
  const driverTotalGain = baseDriverGain + driverBonus;

  return {
    totalGroupedFee,
    baseFee,
    additionalFee,
    sumIndividualFees,
    savings,
    stopCount,
    driverTotalGain,
  };
}

