import type { SoundCue } from '@/scene/core/sound';

// Les sons du bureau : de vraies prises libres de droits (CC0, packs de
// Kenney), et le café renversé généré par ElevenLabs (provenance dans
// docs/sons.md), en MP3 dans public/sons. Chaque
// geste a quelques variantes, tirées au hasard et jouées à une hauteur
// légèrement différente, pour qu'un même son ne se répète jamais tout à fait.
// Données et choix purs, sans WebAudio : sound.ts les joue.

/** Le dossier public des sons. */
export const SOUND_DIR = '/sons';

/** Les variantes d'un son, et son volume relatif (0 à 1). */
interface Bank {
  files: readonly string[];
  gain: number;
}

const many = (name: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${name}-${i + 1}`);

/** Les chocs, du plus léger au plus lourd, choisis selon la force. */
const THUDS = {
  light: many('thud-light', 3),
  medium: many('thud-medium', 3),
  heavy: many('thud-heavy', 2),
} as const;

const BANKS: Record<Exclude<SoundCue, 'thud'>, Bank> = {
  pick: { files: many('pick', 2), gain: 0.55 },
  putBack: { files: many('putback', 3), gain: 0.6 },
  flip: { files: many('flip', 3), gain: 0.6 },
  slide: { files: many('slide', 4), gain: 0.35 },
  switch: { files: many('switch', 2), gain: 0.6 },
  tick: { files: many('tick', 2), gain: 0.3 },
  splash: { files: many('splash', 2), gain: 0.7 },
};

/** Tous les fichiers à charger, sans doublon. */
export const SOUND_FILES: readonly string[] = [
  ...Object.values(BANKS).flatMap((bank) => bank.files),
  ...THUDS.light,
  ...THUDS.medium,
  ...THUDS.heavy,
];

/** Ce qu'il faut jouer : le fichier, son volume et sa vitesse de lecture. */
export interface Sample {
  file: string;
  gain: number;
  rate: number;
}

const pickOne = (files: readonly string[], random: () => number) =>
  files[Math.min(files.length - 1, Math.floor(random() * files.length))] ?? files[0] ?? '';

/**
 * Le son d'un geste (strength : sa force, 0 à 1). Un choc prend un bois plus
 * lourd et plus fort quand il est violent ; un petit clic monte d'un ton avec
 * la force. random : Math.random, ou un tirage fixe dans les tests.
 */
export function sampleFor(cue: SoundCue, strength: number, random: () => number): Sample {
  const detune = 0.94 + random() * 0.12;
  if (cue === 'thud') {
    const files = strength > 0.66 ? THUDS.heavy : strength > 0.3 ? THUDS.medium : THUDS.light;
    return { file: pickOne(files, random), gain: 0.25 + 0.75 * strength, rate: detune };
  }
  const bank = BANKS[cue];
  const rate = cue === 'tick' ? 0.9 + 0.3 * strength : detune;
  return { file: pickOne(bank.files, random), gain: bank.gain, rate };
}
