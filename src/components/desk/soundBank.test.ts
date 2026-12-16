import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SoundCue } from '@/scene/core/sound';
import { sampleFor, SOUND_DIR, SOUND_FILES } from './soundBank';

const CUES: SoundCue[] = ['pick', 'putBack', 'flip', 'thud', 'slide', 'switch', 'tick', 'splash'];
const fixed = (value: number) => () => value;

describe('les sons du bureau', () => {
  it('a chaque fichier dans public/sons', () => {
    expect(new Set(SOUND_FILES).size).toBe(SOUND_FILES.length);
    for (const file of SOUND_FILES) {
      expect(existsSync(join(process.cwd(), 'public', SOUND_DIR, `${file}.mp3`)), file).toBe(true);
    }
  });

  it('donne à chaque geste un fichier connu, un volume et une hauteur raisonnables', () => {
    for (const cue of CUES) {
      for (const r of [0, 0.5, 0.999]) {
        const sample = sampleFor(cue, 0.5, fixed(r));
        expect(SOUND_FILES, cue).toContain(sample.file);
        expect(sample.gain).toBeGreaterThan(0);
        expect(sample.gain).toBeLessThanOrEqual(1);
        expect(sample.rate).toBeGreaterThan(0.85);
        expect(sample.rate).toBeLessThan(1.25);
      }
    }
  });

  it('prend un bois plus lourd et plus fort pour un choc violent', () => {
    const soft = sampleFor('thud', 0.1, fixed(0));
    const hard = sampleFor('thud', 1, fixed(0));
    expect(soft.file).toMatch(/^thud-light-/);
    expect(sampleFor('thud', 0.5, fixed(0)).file).toMatch(/^thud-medium-/);
    expect(hard.file).toMatch(/^thud-heavy-/);
    expect(hard.gain).toBeGreaterThan(soft.gain);
  });

  it('varie : deux tirages différents donnent deux variantes', () => {
    expect(sampleFor('slide', 1, fixed(0)).file).not.toBe(sampleFor('slide', 1, fixed(0.9)).file);
  });
});
