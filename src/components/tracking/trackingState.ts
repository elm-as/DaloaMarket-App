import { isPickupMode } from '@daloa/utils';

/**
 * Où en est la commande, vu par l'acheteur. Une seule question à la fois :
 * « que se passe-t-il et que dois-je faire ? ». Les textes suivent les
 * maquettes de docs/REFONTE_UX.md (suivi de commande).
 */
export type BuyerPhase =
  | 'seller' // le vendeur doit confirmer qu'il a l'article
  | 'collect' // le colis attend ou est récupéré chez le(s) vendeur(s)
  | 'route' // le livreur roule vers l'acheteur
  | 'pickup_wait' // retrait en boutique : le vendeur met l'article de côté
  | 'pickup_ready'; // retrait en boutique : prêt à récupérer

export interface GroupedProgress {
  totalStops: number;
  completedStops: number;
}

export interface BuyerTrackingState {
  phase: BuyerPhase;
  eyebrow: string;
  title: string;
  sub: string;
  /** Étapes affichées sous le titre et nombre d'étapes terminées. */
  steps: string[];
  done: number;
  /** L'étape en cours est à moitié remplie (le livreur roule). */
  partial: boolean;
}

const ROUTE_STEPS = ['Confirmée', 'Récupérée', 'En route', 'Livrée'];
const PICKUP_STEPS = ['Réservée', 'Mise de côté', 'Retirée'];

/** Créneau lisible autour de l'heure d'arrivée estimée : « 8 à 12 min ». */
export function etaRange(minutes: number): string {
  const low = Math.max(2, Math.round(minutes * 0.8));
  const high = Math.max(low + 2, Math.round(minutes * 1.25));
  return `${low} à ${high} min`;
}

export function getBuyerTrackingState(
  order: any,
  opts: { sellerName: string; driverName?: string | null; etaMinutes?: number | null; grouped?: GroupedProgress | null }
): BuyerTrackingState {
  const a = order.delivery_assignment;
  const aStatus: string = a?.status ?? '';
  const isCod = order.payment_method === 'cod';
  // confirm_seller_availability fait passer la course de « pending_seller_confirmation »
  // à « awaiting_pickup ». Sans course (cas rare), on se fie au statut de la commande.
  const sellerConfirmed =
    Boolean(a?.pickup_confirmed_by_seller) ||
    (a ? !['pending_seller_confirmation', 'pending'].includes(aStatus) : !['pending', 'paid'].includes(order.status));

  if (isPickupMode(order.delivery_mode)) {
    if (!sellerConfirmed) {
      return {
        phase: 'pickup_wait',
        eyebrow: 'Réservation envoyée',
        title: `${opts.sellerName} met l'article de côté`,
        sub: "On vous prévient dès que c'est prêt.",
        steps: PICKUP_STEPS,
        done: 1,
        partial: false,
      };
    }
    return {
      phase: 'pickup_ready',
      eyebrow: 'Prêt à récupérer',
      title: `Passez chez ${opts.sellerName}`,
      sub: 'Montrez votre code à la boutique au moment du retrait.',
      steps: PICKUP_STEPS,
      done: 2,
      partial: false,
    };
  }

  const onTheWay = ['picked_up', 'in_transit'].includes(aStatus) || order.status === 'in_transit';
  if (onTheWay) {
    const driver = opts.driverName?.split(' ')[0];
    return {
      phase: 'route',
      eyebrow: 'En route vers vous',
      title: opts.etaMinutes != null ? `Arrivée dans ${etaRange(opts.etaMinutes)}` : `${driver || 'Le livreur'} arrive`,
      sub: order.delivery_address ? `Livraison à ${order.delivery_address}` : 'Gardez votre téléphone à portée de main.',
      steps: ROUTE_STEPS,
      done: 2,
      partial: true,
    };
  }

  if (!sellerConfirmed) {
    return {
      phase: 'seller',
      eyebrow: 'En attente du vendeur',
      title: `${opts.sellerName} vérifie que tout est dispo`,
      sub: "En général moins de 15 min. On vous prévient dès qu'il confirme.",
      steps: ROUTE_STEPS,
      done: 0,
      partial: false,
    };
  }

  const g = opts.grouped;
  if (g && g.totalStops > 1) {
    return {
      phase: 'collect',
      eyebrow: `Collecte chez ${g.totalStops} vendeurs`,
      title: `${opts.driverName?.split(' ')[0] || 'Le livreur'} récupère vos articles`,
      sub: `${g.completedStops} boutique${g.completedStops > 1 ? 's' : ''} sur ${g.totalStops} · une seule livraison pour tout`,
      steps: ROUTE_STEPS,
      done: 1,
      partial: true,
    };
  }

  const hasDriver = Boolean(a?.delivery_person_id);
  return {
    phase: 'collect',
    eyebrow: 'Commande confirmée',
    title: hasDriver
      ? `${opts.driverName?.split(' ')[0] || 'Le livreur'} va chercher votre colis`
      : isCod
        ? 'Le vendeur prépare l’envoi'
        : 'On trouve un livreur',
    sub: hasDriver ? `Chez ${opts.sellerName}, puis direction chez vous.` : 'Le colis est prêt chez le vendeur.',
    steps: ROUTE_STEPS,
    done: 1,
    partial: hasDriver,
  };
}
