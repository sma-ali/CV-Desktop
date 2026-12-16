import type { SoundCue, SoundPlayer } from '@/scene/core/sound';
import { sampleFor, SOUND_DIR, SOUND_FILES } from './soundBank';

// Le son du bureau en WebAudio : de vraies prises (soundBank.ts), chargées
// une fois quand le son s'ouvre, puis jouées à la demande. Aucun son n'est
// fabriqué par le navigateur. Le son est ouvert par défaut (DeskShell
// appelle setSound(true) du store) et part dès l'arrivée quand le navigateur
// le permet (site déjà visité, lecture automatique autorisée). Sinon, le
// navigateur garde l'AudioContext en pause jusqu'au premier clic, toucher ou
// touche du clavier, qui le relance ; d'ici là, play ne fait rien. Un son
// pas encore chargé est simplement sauté.

type WindowWithWebkit = Window & { webkitAudioContext?: typeof AudioContext };

/** Volume général quand le son est ouvert. */
const MASTER = 0.8;

interface Mixer {
  ctx: AudioContext;
  out: GainNode;
  buffers: Map<string, AudioBuffer>;
}

function createMixer(): Mixer | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as WindowWithWebkit).webkitAudioContext;
  if (!Ctor) return null;
  let ctx: AudioContext;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  const out = ctx.createGain();
  out.gain.value = MASTER;
  const compressor = ctx.createDynamicsCompressor();
  out.connect(compressor);
  compressor.connect(ctx.destination);
  const mixer: Mixer = { ctx, out, buffers: new Map() };
  // Les fichiers arrivent en arrière-plan ; un fichier raté reste muet.
  for (const file of SOUND_FILES) {
    void fetch(`${SOUND_DIR}/${file}.mp3`)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error())))
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => mixer.buffers.set(file, buffer))
      .catch(() => undefined);
  }
  return mixer;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Joue un son : le fichier tiré pour ce geste, à son volume et sa hauteur. */
function playCue(mixer: Mixer, cue: SoundCue, strength: number): void {
  const sample = sampleFor(cue, strength, Math.random);
  const buffer = mixer.buffers.get(sample.file);
  if (!buffer) return;
  const { ctx, out } = mixer;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = sample.rate;
  const gain = ctx.createGain();
  gain.gain.value = sample.gain;
  source.connect(gain);
  gain.connect(out);
  source.start();
}

/** Les gestes qui autorisent une page à jouer du son. */
const UNLOCK_EVENTS = ['pointerdown', 'keydown', 'touchend'] as const;

/**
 * Le lecteur du bureau. Le contexte se crée dès que le son est ouvert ; tant
 * que le navigateur le tient en pause, rien ne sonne et le premier geste du
 * visiteur le relance. Couper le son suspend le contexte.
 */
export function createWebAudioSound(): SoundPlayer {
  let mixer: Mixer | null = null;
  let enabled = false;
  let armed = false;

  const start = () => {
    mixer ??= createMixer();
    if (!mixer) return;
    mixer.out.gain.value = MASTER;
    if (mixer.ctx.state === 'suspended') void mixer.ctx.resume().catch(() => undefined);
  };
  const onGesture = () => {
    disarm();
    if (enabled) start();
  };
  /** Le contexte tourne : la page peut sonner. */
  const running = () => mixer?.ctx.state === 'running';
  const disarm = () => {
    if (!armed) return;
    armed = false;
    for (const type of UNLOCK_EVENTS) window.removeEventListener(type, onGesture, true);
  };
  const arm = () => {
    if (armed || typeof window === 'undefined') return;
    armed = true;
    for (const type of UNLOCK_EVENTS) window.addEventListener(type, onGesture, true);
  };

  return {
    get enabled() {
      return enabled;
    },
    setEnabled(on) {
      if (!on) {
        enabled = false;
        if (mixer) {
          mixer.out.gain.value = 0;
          void mixer.ctx.suspend().catch(() => undefined);
        }
        return enabled;
      }
      enabled = true;
      // On tente de sonner tout de suite ; si le navigateur attend un geste,
      // le premier clic, toucher ou touche relance le contexte.
      start();
      if (!running()) arm();
      return enabled;
    },
    play(cue, strength) {
      if (!enabled || !mixer || !running()) return;
      try {
        // Sans force donnée, un petit clic reste grave et le reste plein.
        playCue(mixer, cue, clamp01(strength ?? (cue === 'tick' ? 0 : 1)));
      } catch {
        // Un son raté ne doit jamais casser un geste.
      }
    },
    dispose() {
      enabled = false;
      disarm();
      if (mixer) void mixer.ctx.close().catch(() => undefined);
      mixer = null;
    },
  };
}
