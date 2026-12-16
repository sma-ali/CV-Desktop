import {
  ambientLevel,
  cameraProgress,
  keyboardLedLevel,
  lampFlash,
  lampLevel,
  screenExitLevel,
  screenLevel,
  typedChars,
  windowLevel,
} from './arrival';
import { syncDeskBodies } from './bodies';
import type { FrameState, SceneState } from './store';

// Le calcul de chaque image, avant tous les autres useFrame (ClockDriver) :
// les niveaux de l'arrivée d'après l'horloge et la place d'origine des corps
// du format. Sans React : testé dans store.test.ts.

/** Recalcule les niveaux de l'arrivée dans frame, d'après l'horloge. */
export function updateFrame(state: SceneState, portrait: boolean): FrameState {
  const { clock, frame, lamp, settings } = state;
  const t = clock.t;
  frame.t = t;
  frame.dt = clock.dt;
  frame.lamp = lampLevel(t, lamp.switchedAt, lamp.on);
  frame.lampFlash = settings.reducedMotion ? 0 : lampFlash(t, lamp.switchedAt, lamp.on);
  frame.screen = screenLevel(t);
  frame.keyboardLed = keyboardLedLevel(t);
  frame.typed = typedChars(t);
  frame.window = windowLevel(t);
  frame.ambient = ambientLevel(t);
  frame.camera = settings.reducedMotion ? 1 : cameraProgress(t);
  frame.screenExit = settings.reducedMotion ? 0 : screenExitLevel(t);
  frame.portrait = portrait;
  syncDeskBodies(state.desk, portrait);
  return frame;
}
