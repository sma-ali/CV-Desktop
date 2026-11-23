import { describe, expect, it } from 'vitest';
import { clockHold, TING_MS } from '@/scene/core/loading';
import { createIntroScene, hitSchedule, INTRO_FIRST_FRAME, KEY_COLS, KEY_ROWS } from './introArt';

/** Un hasard reproductible (suite congruentielle). */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

describe("le dessin de l'écran de chargement", () => {
  it('rend la même première image au serveur et au client', () => {
    expect(createIntroScene({ still: true })(0, 0)).toBe(INTRO_FIRST_FRAME);
    expect(INTRO_FIRST_FRAME).not.toContain('ting');
  });

  it('ne montre personne : rien que l’ordinateur', () => {
    // Ni peau, ni cheveux, ni sweat à capuche.
    for (const color of ['#e9c3a1', '#2a1c15', '#1d2333']) {
      expect(INTRO_FIRST_FRAME).not.toContain(color);
    }
  });

  it('frappe des touches du clavier', () => {
    const hits = hitSchedule(seeded(7));
    expect(hits.length).toBeGreaterThan(5);
    for (const hit of hits) {
      expect(hit.row).toBeGreaterThanOrEqual(0);
      expect(hit.row).toBeLessThan(KEY_ROWS);
      expect(hit.col).toBeGreaterThanOrEqual(0);
      expect(hit.col).toBeLessThan(KEY_COLS);
      expect(hit.chars).toBeGreaterThan(0);
      expect(hit.t).toBeLessThan(7000 + 1300);
    }
  });

  it('écrit le code tout seul, au rythme des frappes', () => {
    const render = createIntroScene({ random: seeded(3) });
    const words = (frame: string) => frame.split('height="1.5"').length - 1;
    const start = words(render(0.3, 0));
    const later = words(render(0.5, 6000));
    expect(later).toBeGreaterThan(start);
    // Une touche enfoncée (plus sombre) pendant la frappe.
    expect(render(0.5, 6000) + render(0.5, 6100) + render(0.5, 6200)).toContain('#1d2026');
  });

  it('dit « ting ! » quand tout est prêt, écran blanc', () => {
    const render = createIntroScene({ random: seeded(5) });
    render(0.9, 1000);
    render(1, 2000);
    const frame = render(1, 2400);
    expect(frame).toContain('ting !');
    expect(frame).not.toContain('#161a24');
  });

  it('en mouvement réduit : ni frappes, ni « ting »', () => {
    const render = createIntroScene({ still: true, random: seeded(9) });
    expect(render(0.4, 3000)).toBe(render(0.4, 3500));
    render(1, 4000);
    expect(render(1, 5000)).not.toContain('ting !');
  });
});

describe("l'attente du « ting »", () => {
  it('retient l’horloge seulement pour une arrivée jouée en entier', () => {
    expect(clockHold(0, false, false)).toBe(TING_MS);
    expect(clockHold(11, false, false)).toBe(0);
    expect(clockHold(0, true, false)).toBe(0);
    expect(clockHold(0, false, true)).toBe(0);
  });
});
