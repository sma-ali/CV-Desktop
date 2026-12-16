import { describe, expect, it } from 'vitest';
import {
  arrivalPhase,
  cameraProgress,
  deckLedOn,
  extraLineChars,
  hudFlags,
  keyboardLedLevel,
  lampLevel,
  screenExitLevel,
  screenLevel,
  typedChars,
  windowLevel,
} from './arrival';
import { ARRIVAL, SETTLE } from './constants';

describe("l'arrivée", () => {
  it('passe par ses phases dans l’ordre', () => {
    expect([0, ARRIVAL.exitStart, ARRIVAL.exitEnd, SETTLE].map(arrivalPhase)).toEqual([
      'screen',
      'rising',
      'rising',
      'settled',
    ]);
  });

  it('trouve la lampe déjà allumée, et la rallume avec deux scintillements', () => {
    expect(lampLevel(0)).toBe(1);
    const at = 5;
    expect(lampLevel(at - 0.01, at)).toBe(0);
    expect(lampLevel(at + 0.03, at)).toBe(1);
    expect(lampLevel(at + 0.1, at)).toBe(0.15);
    expect(lampLevel(at + 0.15, at)).toBe(1.1);
    expect(lampLevel(at + 0.25, at)).toBe(0.45);
    expect(lampLevel(at + 1, at)).toBe(1);
    expect(lampLevel(5, at, false)).toBe(0);
  });

  it("trouve l'écran allumé, puis tape le code quand le terminal s'efface", () => {
    expect(screenLevel(0)).toBe(1);
    expect(keyboardLedLevel(ARRIVAL.keyboardLedOn)).toBe(0);
    expect(keyboardLedLevel(ARRIVAL.keyboardLedFull)).toBe(1);
    expect(typedChars(ARRIVAL.typingStart)).toBe(0);
    expect(typedChars(ARRIVAL.typingStart + 1)).toBe(ARRIVAL.typingRate);
  });

  it('tape la ligne finale, la garde, puis l’efface', () => {
    const start = ARRIVAL.extraLineStart;
    expect(extraLineChars(start - 1, 30)).toBe(0);
    expect(extraLineChars(start + 1.5, 30)).toBe(15);
    expect(extraLineChars(start + 5, 30)).toBe(30);
    expect(extraLineChars(start + 9, 30)).toBe(0);
    expect(extraLineChars(start + ARRIVAL.extraLineLoop + 5, 30)).toBe(30);
  });

  it('allume les LED du pavé une à une', () => {
    expect(deckLedOn(ARRIVAL.deckLedsStart, 0)).toBe(true);
    expect(deckLedOn(ARRIVAL.deckLedsStart, 1)).toBe(false);
  });

  it('sort de l’écran, puis monte la caméra jusqu’au repos', () => {
    expect(screenExitLevel(0)).toBe(1);
    expect(screenExitLevel(ARRIVAL.exitStart)).toBe(1);
    expect(screenExitLevel((ARRIVAL.exitStart + ARRIVAL.exitEnd) / 2)).toBeCloseTo(0.5);
    expect(screenExitLevel(ARRIVAL.exitEnd)).toBe(0);
    expect(ARRIVAL.exitEnd).toBeLessThan(SETTLE);
    expect(windowLevel(ARRIVAL.windowStart)).toBe(0);
    expect(windowLevel(ARRIVAL.windowEnd)).toBe(1);
    expect(cameraProgress(0)).toBe(0);
    expect(cameraProgress(ARRIVAL.cameraEnd)).toBe(1);
  });

  it('montre le carton, puis le HUD, les étiquettes et l’indication', () => {
    expect(hudFlags(0)).toEqual({
      carton: false,
      brand: false,
      chips: false,
      tags: false,
      hint: false,
    });
    expect(hudFlags(ARRIVAL.cartonIn).carton).toBe(true);
    // Le carton part avant que le nom revienne en haut à gauche.
    expect(ARRIVAL.cartonOut).toBeLessThanOrEqual(ARRIVAL.brandIn);
    expect(hudFlags(SETTLE)).toEqual({
      carton: false,
      brand: true,
      chips: true,
      tags: true,
      hint: true,
    });
  });
});
