import { describe, expect, it } from 'vitest';
import { createSpill, mugAxis, puddleScale, SPILL, updateSpill, type MugPose } from './spill';

const DESK = { x0: -6.6, x1: 6.6, z0: -3.55, z1: 3.4 };

const upright = (x = 4.55, z = -0.62): MugPose => ({
  x,
  y: 0,
  z,
  qx: 0,
  qy: 0,
  qz: 0,
  qw: 1,
  moved: false,
  waiting: false,
  hidden: false,
});

/** La tasse couchée vers +x (rotation de -90° autour de z). */
const tippedTowardX = (x = 4.55, z = -0.62): MugPose => ({
  ...upright(x, z),
  y: 0.3,
  qz: -Math.SQRT1_2,
  qw: Math.SQRT1_2,
  moved: true,
});

describe('le café renversé', () => {
  it('lit l’axe de la tasse dans son orientation', () => {
    expect(mugAxis(upright())).toEqual([0, 1, 0]);
    const [ax, ay, az] = mugAxis(tippedTowardX());
    expect(ax).toBeCloseTo(1);
    expect(ay).toBeCloseTo(0);
    expect(az).toBeCloseTo(0);
  });

  it('ne coule pas tant que la tasse tient debout ou attend sa chute', () => {
    const spill = createSpill();
    updateSpill(spill, upright(), 12, DESK);
    // Penchée de 30° seulement : rien ne coule.
    const tilt = Math.sin(Math.PI / 12);
    updateSpill(spill, { ...upright(), qz: tilt, qw: Math.cos(Math.PI / 12) }, 12, DESK);
    updateSpill(spill, { ...tippedTowardX(), waiting: true }, 12, DESK);
    expect(spill.spilled).toBe(false);
  });

  it('étale une flaque devant la lèvre quand la tasse se couche', () => {
    const spill = createSpill();
    updateSpill(spill, tippedTowardX(), 20, DESK);
    expect(spill).toMatchObject({ spilled: true, at: 20, cleanedAt: null });
    expect(spill.x).toBeCloseTo(4.55 + SPILL.reach);
    expect(spill.z).toBeCloseTo(-0.62);
    expect(puddleScale(spill, 20, false)).toBe(0);
    expect(puddleScale(spill, 20 + SPILL.spread / 2, false)).toBeGreaterThan(0.5);
    expect(puddleScale(spill, 20 + SPILL.spread, false)).toBe(1);
    // En mouvement réduit, la flaque est là tout de suite.
    expect(puddleScale(spill, 20, true)).toBe(1);
  });

  it('ne fait pas de flaque hors du plateau ni pour une tasse tombée par terre', () => {
    const spill = createSpill();
    updateSpill(spill, tippedTowardX(6.4), 20, DESK);
    updateSpill(spill, { ...tippedTowardX(), y: -2 }, 20, DESK);
    expect(spill.spilled).toBe(false);
  });

  it('garde la flaque tant que la tasse n’est pas rangée, puis l’efface', () => {
    const spill = createSpill();
    updateSpill(spill, tippedTowardX(), 20, DESK);
    // Relevée ailleurs : la flaque reste.
    updateSpill(spill, { ...upright(2, 1), moved: true }, 25, DESK);
    expect(spill.cleanedAt).toBeNull();
    // Rangée (debout à sa place) : le nettoyage commence.
    updateSpill(spill, upright(), 30, DESK);
    expect(spill.cleanedAt).toBe(30);
    expect(puddleScale(spill, 30 + SPILL.clean / 2, false)).toBeCloseTo(0.5);
    updateSpill(spill, upright(), 30 + SPILL.clean, DESK);
    expect(spill.spilled).toBe(false);
    expect(puddleScale(spill, 31, false)).toBe(0);
    // Elle peut couler de nouveau.
    updateSpill(spill, tippedTowardX(), 40, DESK);
    expect(spill.spilled).toBe(true);
  });
});
