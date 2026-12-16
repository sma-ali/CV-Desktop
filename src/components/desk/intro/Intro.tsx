'use client';

import { useEffect, useRef } from 'react';
import { useHydrated } from '@/components/hooks/useHydrated';
import type { DeskHudTexts } from '@/lib/desk';
import { currentLoadStep, introProgress } from '@/scene/core/loading';
import { useSceneStore } from '@/scene/core/store-context';
import { FLUSH_SECONDS, renderTerminal, TYPING_TOTAL, typingLimit } from './terminal';
import styles from './Intro.module.css';

/** Après « ready », le temps d'écrire encore pendant le fondu (ms). */
const DRAW_AFTER_DONE_MS = 1500;
/** Le clignotement du curseur quand la frappe attend le chargement (ms). */
const BLINK_MS = 530;

const CLASSES = {
  prompt: styles.prompt ?? '',
  ok: styles.ok ?? '',
  badge: styles.badge ?? '',
  cursor: styles.cursor ?? '',
} as const;

/** La première image, rendue par le serveur : l'invite et le curseur. */
const FIRST_FRAME = renderTerminal(0, { ready: null, cursor: true, classes: CLASSES });

const noop = () => undefined;

// L'écran de chargement : le terminal de l'ordinateur du bureau, qui
// construit le site au rythme du vrai chargement (store.load,
// core/loading.ts ; lignes dans terminal.ts). aria-valuenow garde
// l'avancement exact. Rendu par le serveur dès le premier octet, il cache
// tout le bureau tant que la scène se prépare. Quand elle est prête, il
// finit d'écrire, affiche « ready », puis s'efface en fondu sur l'écran du
// bureau, aux mêmes couleurs : la caméra en sort (ClockDriver attend
// READY_MS avant de lancer l'horloge). Mouvement réduit : les lignes
// s'affichent d'un bloc, sans frappe ni curseur, et l'écran part en simple
// fondu. Sans JavaScript, la feuille de style le cache (la version express
// s'affiche) ; si JavaScript ne démarre jamais, il s'efface de lui-même
// (Intro.module.css).
export function Intro({
  texts,
  state,
}: {
  texts: DeskHudTexts['intro'];
  /**
   * loading : la scène se prépare ; ready : elle a dessiné, « ready », puis
   * l'écran s'efface ; fallback : la version express s'affiche, l'écran
   * disparaît sans attendre.
   */
  state: 'loading' | 'ready' | 'fallback';
}) {
  const hydrated = useHydrated();
  const done = state !== 'loading';
  const progress = useSceneStore((state) => introProgress(state.load, state.ready));
  const step = useSceneStore((state) => currentLoadStep(state.load, state.ready));
  const shown = done ? 1 : progress;
  const percent = Math.round(shown * 100);
  const label = done || step === null ? texts.done : texts.steps[step];

  const screen = useRef<HTMLDivElement>(null);
  const target = useRef(shown);
  const phase = useRef(state);
  const readyText = useRef(texts.ready);
  /** Relance la boucle de dessin si elle s'est arrêtée (mouvement réduit). */
  const wake = useRef<() => void>(noop);
  useEffect(() => {
    target.current = shown;
    phase.current = state;
    readyText.current = texts.ready;
    wake.current();
  }, [shown, state, texts.ready]);

  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Le HTML du serveur porte déjà la première image.
    let markup = FIRST_FRAME;
    let typed = 0;
    let last = performance.now();
    let flushRate = 0;
    let frame = 0;
    let scheduled = false;
    let doneAt: number | null = null;
    const draw = (now: number) => {
      scheduled = false;
      // La version express a pris la place : plus rien à écrire.
      if (phase.current === 'fallback') return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const ready = phase.current === 'ready';
      const limit = typingLimit(target.current);
      if (still) {
        typed = ready ? TYPING_TOTAL : limit;
      } else if (ready) {
        // Prête : ce qui reste s'écrit en FLUSH_SECONDS au plus.
        flushRate ||= Math.max(1, (TYPING_TOTAL - typed) / FLUSH_SECONDS);
        typed = Math.min(TYPING_TOTAL, typed + dt * flushRate);
      } else {
        typed = Math.min(limit, typed + dt);
      }
      const waiting = !ready && typed >= limit;
      const cursor = !still && (!waiting || Math.floor(now / BLINK_MS) % 2 === 0);
      const next = renderTerminal(typed, {
        ready: ready ? readyText.current : null,
        cursor: cursor && typed < TYPING_TOTAL,
        classes: CLASSES,
      });
      // Le terminal n'est réécrit (et relu par le navigateur) que s'il change.
      const changed = next !== markup;
      if (changed) {
        el.innerHTML = next;
        markup = next;
      }
      if (ready && doneAt === null) doneAt = now;
      if (doneAt !== null && now - doneAt > DRAW_AFTER_DONE_MS) return;
      // Mouvement réduit : rien ne bouge de soi-même. La boucle s'arrête
      // quand l'écran est à jour, et repart quand le chargement avance.
      if (still && !changed) return;
      schedule();
    };
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      frame = requestAnimationFrame(draw);
    };
    wake.current = schedule;
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      wake.current = noop;
    };
  }, []);

  return (
    <div
      className={styles.intro}
      data-js={hydrated ? 'true' : undefined}
      data-done={done ? 'true' : undefined}
      data-state={hydrated ? state : undefined}
      aria-hidden={done ? 'true' : undefined}
    >
      <div
        className={styles.stage}
        role="progressbar"
        aria-label={texts.preparing}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${label} | ${percent} %`}
      >
        <div
          ref={screen}
          className={styles.terminal}
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: FIRST_FRAME }}
        />
      </div>
    </div>
  );
}
