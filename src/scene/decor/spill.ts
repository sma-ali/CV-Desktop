import { FALLEN_Y } from '../core/bodies';

// Le café renversé : quand la tasse se couche sur le plateau, une flaque
// s'étale depuis sa lèvre et la tasse se vide (plus de café ni de vapeur).
// La flaque reste jusqu'à ce que la tasse revienne debout à sa place (bouton
// « Ranger le bureau », ou remise en place) : elle s'efface alors et la tasse
// se remplit. Données pures, sans three : Mug.tsx et CoffeeSpill.tsx lisent
// cet état à chaque image.

export const SPILL = {
  /** Sous ce cosinus (axe de la tasse et verticale), la tasse est couchée (≈ 70°). */
  tipped: 0.35,
  /** Au-dessus, la tasse est de nouveau debout. */
  upright: 0.95,
  /** Du pied de la tasse au centre de la flaque, le long de son axe (la lèvre est à 0.52). */
  reach: 0.75,
  /** Rayon de la flaque étalée. */
  radius: 0.75,
  /** Durée de l'étalement, puis de l'effacement (s). */
  spread: 1.4,
  clean: 0.6,
} as const;

/** Ce qu'il faut de la tasse : sa pose complète et si elle a quitté sa place. */
export interface MugPose {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  moved: boolean;
  waiting: boolean;
  hidden: boolean;
}

/** Le plateau du format, vu de dessus. */
export interface DeskArea {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface SpillState {
  /** Une flaque est sur le plateau (et la tasse est vide). */
  spilled: boolean;
  /** Centre de la flaque et son angle (pour varier sa forme). */
  x: number;
  z: number;
  turn: number;
  /** Instant du renversement. */
  at: number;
  /** Instant où le nettoyage a commencé, null tant que la flaque reste. */
  cleanedAt: number | null;
}

export const createSpill = (): SpillState => ({
  spilled: false,
  x: 0,
  z: 0,
  turn: 0,
  at: 0,
  cleanedAt: null,
});

/** L'axe de la tasse (son haut) dans le monde, d'après son quaternion. */
export function mugAxis({ qx, qy, qz, qw }: MugPose): [number, number, number] {
  return [2 * (qx * qy - qw * qz), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz + qw * qx)];
}

/**
 * Fait avancer l'état d'une image : renverse si la tasse vient de se coucher
 * sur le plateau, commence le nettoyage quand elle est de retour debout à sa
 * place, et efface la flaque une fois le nettoyage fini.
 */
export function updateSpill(state: SpillState, mug: MugPose, t: number, desk: DeskArea): void {
  const [ax, ay, az] = mugAxis(mug);
  if (!state.spilled) {
    if (mug.waiting || mug.hidden || mug.y < FALLEN_Y || ay > SPILL.tipped) return;
    const x = mug.x + ax * SPILL.reach;
    const z = mug.z + az * SPILL.reach;
    // Hors du plateau, le café tombe par terre : pas de flaque.
    if (x < desk.x0 || x > desk.x1 || z < desk.z0 || z > desk.z1) return;
    state.spilled = true;
    state.x = x;
    state.z = z;
    state.turn = Math.atan2(ax, az);
    state.at = t;
    state.cleanedAt = null;
    return;
  }
  if (state.cleanedAt === null) {
    if (!mug.moved && ay > SPILL.upright) state.cleanedAt = t;
    return;
  }
  if (t - state.cleanedAt >= SPILL.clean) Object.assign(state, createSpill());
}

const easeOut = (k: number) => 1 - (1 - k) * (1 - k);

/** La taille de la flaque (0 à 1) : elle s'étale, puis s'efface au nettoyage. */
export function puddleScale(state: SpillState, t: number, reduced: boolean): number {
  if (!state.spilled) return 0;
  if (state.cleanedAt !== null) {
    if (reduced) return 0;
    return 1 - Math.min(1, Math.max(0, (t - state.cleanedAt) / SPILL.clean));
  }
  if (reduced) return 1;
  return easeOut(Math.min(1, Math.max(0, (t - state.at) / SPILL.spread)));
}
