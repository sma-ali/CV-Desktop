// L'écran de chargement : le terminal de l'ordinateur du bureau, qui
// construit le site tout seul (clone, installation, contrôles, build, mise en
// ligne) au rythme du vrai chargement. Les commandes se tapent caractère par
// caractère, les sorties tombent d'un bloc. Quand la scène est prête, la
// dernière ligne « ready » s'affiche, puis le terminal s'efface sur l'écran
// du bureau, aux mêmes couleurs (items/screen.ts), d'où la caméra sort.
// Données et dessin purs, sans React : Intro.tsx avance le temps.

type StepKind = 'cmd' | 'out' | 'ok';

export interface TerminalStep {
  kind: StepKind;
  text: string;
  /** L'avancement du chargement (0 à 1) à partir duquel la ligne peut s'écrire. */
  after: number;
}

/** La construction du site, dans l'ordre. Aucun chiffre : rien qui vieillisse. */
export const TERMINAL_STEPS: readonly TerminalStep[] = [
  { kind: 'cmd', text: 'git clone github.com/sma-ali/CV-Desktop', after: 0 },
  { kind: 'out', text: "Cloning into 'CV-Desktop'... done.", after: 0.06 },
  { kind: 'cmd', text: 'npm ci', after: 0.08 },
  { kind: 'ok', text: 'dependencies installed', after: 0.3 },
  { kind: 'cmd', text: 'npm run check', after: 0.32 },
  { kind: 'ok', text: 'lint | format | types | knip', after: 0.42 },
  { kind: 'ok', text: 'vitest: all tests passed', after: 0.52 },
  { kind: 'cmd', text: 'next build', after: 0.56 },
  { kind: 'ok', text: 'Compiled successfully', after: 0.76 },
  { kind: 'out', text: '  /fr  /en  /api/contact  /api/signes-de-vie', after: 0.8 },
  { kind: 'cmd', text: 'git push origin main', after: 0.84 },
  { kind: 'ok', text: 'Vercel: production on alismaani.fr', after: 0.96 },
];

/** Vitesse de frappe d'une commande (caractères par seconde). */
export const TYPE_RATE = 34;
/** Le temps que met une sortie à tomber, après la ligne d'avant (s). */
const OUTPUT_PAUSE = 0.16;
/** Le temps de vider ce qui reste à écrire quand la scène est prête (s). */
export const FLUSH_SECONDS = 0.45;

const stepCost = (step: TerminalStep) =>
  step.kind === 'cmd' ? step.text.length / TYPE_RATE + OUTPUT_PAUSE : OUTPUT_PAUSE;

/** L'instant (en temps de frappe) où chaque ligne commence, et la fin de la dernière. */
export const STEP_STARTS: readonly number[] = TERMINAL_STEPS.reduce<number[]>((starts, step, i) => {
  const prev = TERMINAL_STEPS[i - 1];
  starts.push(i === 0 || !prev ? 0 : (starts[i - 1] ?? 0) + stepCost(prev));
  return starts;
}, []);
const lastStep = TERMINAL_STEPS[TERMINAL_STEPS.length - 1];
export const TYPING_TOTAL =
  (STEP_STARTS[STEP_STARTS.length - 1] ?? 0) + (lastStep ? stepCost(lastStep) : 0);

/**
 * Jusqu'où la frappe peut aller pour un avancement donné : le début de la
 * première ligne que le chargement n'a pas encore atteinte. Le curseur y
 * attend en clignotant.
 */
export function typingLimit(progress: number): number {
  const i = TERMINAL_STEPS.findIndex((step) => step.after > progress);
  return i < 0 ? TYPING_TOTAL : (STEP_STARTS[i] ?? TYPING_TOTAL);
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Le terminal à un instant de frappe, en HTML (classes du module CSS dans
 * classes) : les lignes atteintes, la commande en cours tapée en partie, le
 * curseur au bout de la dernière ligne s'il est allumé, et la ligne « ready » (ready : son texte) une fois
 * tout écrit.
 */
export function renderTerminal(
  typed: number,
  options: {
    ready: string | null;
    cursor: boolean;
    classes: Readonly<Record<'prompt' | 'ok' | 'badge' | 'cursor', string>>;
  },
): string {
  const { classes } = options;
  const rows: string[] = [];
  for (let i = 0; i < TERMINAL_STEPS.length; i++) {
    const step = TERMINAL_STEPS[i];
    const start = STEP_STARTS[i] ?? 0;
    if (!step || typed < start) break;
    let text = step.text;
    if (step.kind === 'cmd') {
      const chars = Math.floor((typed - start) * TYPE_RATE);
      text = text.slice(0, Math.max(0, chars));
    }
    const prefix =
      step.kind === 'cmd'
        ? `<span class="${classes.prompt}">$ </span>`
        : step.kind === 'ok'
          ? `<span class="${classes.ok}">✓ </span>`
          : '';
    rows.push(`${prefix}${escape(text)}`);
  }
  if (typed >= TYPING_TOTAL && options.ready !== null) {
    rows.push(`<span class="${classes.badge}">ready</span> ${escape(options.ready)}`);
  }
  // Le curseur suit la fin de la dernière ligne.
  if (options.cursor) rows.push(`${rows.pop() ?? ''}<span class="${classes.cursor}"></span>`);
  return rows.map((row) => `<div>${row}</div>`).join('');
}
