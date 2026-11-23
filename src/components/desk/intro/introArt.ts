// Le dessin de l'écran de chargement : un ordinateur portable, vu de face,
// qui se tape tout seul. Personne devant : les touches s'enfoncent d'elles-
// mêmes, le code s'écrit dans l'éditeur au rythme des frappes, le curseur
// clignote, la lueur de l'écran vacille sur le clavier, une tasse fume à
// côté, et la barre de chargement court sous l'ordinateur. Quand tout est
// prêt, l'écran devient blanc, une étincelle brille et un « ting ! »
// s'affiche.
//
// Tout est du SVG en texte : le serveur rend la première image, puis
// Intro.tsx le redessine quand il change. Le décor ne montre rien de réel
// (ni marque, ni jeu, ni animé).

/** Le cadre du dessin (viewBox du SVG). */
export const INTRO_VIEWBOX = '-12 4 224 140';

/** Le « ting » suit la fin du chargement de ce délai (ms). */
const TING_DELAY = 120;

/** La durée d'une boucle de frappes : un nouveau rythme tiré à chaque boucle. */
const LOOP = 10_000;

/** Un nombre pseudo-aléatoire stable (0 à 1) pour n. */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5;
  return x - Math.floor(x);
};

const f = (n: number) => n.toFixed(1);
const f2 = (n: number) => n.toFixed(2);

const MONO = 'font-family:var(--font-pixel),var(--mono),monospace';

/** L'éditeur sombre, et la couleur de ses lignes de code. */
const EDITOR = '#161a24';
const CODE_COLORS = ['#7ee787', '#ffa657', '#79c0ff', '#d2a8ff', '#e6edf3', '#ffa657'];

// ------------------------------------------------------------------
// Le clavier
// ------------------------------------------------------------------

/** Rangées de touches, touches par rangée (la dernière a la barre d'espace). */
export const KEY_ROWS = 4;
export const KEY_COLS = 13;
/** Sur la dernière rangée, ces touches forment la barre d'espace. */
const SPACE = { from: 4, to: 8 } as const;

/** Une touche : sa place sur le clavier (léger trapèze, vu d'en haut et de face). */
function keyRect(row: number, col: number): { x: number; y: number; w: number; h: number } {
  const left = 54 - row * 1.9;
  const right = 146 + row * 1.9;
  const gap = 0.8;
  const w = (right - left - gap * (KEY_COLS - 1)) / KEY_COLS;
  const y = 100 + row * 4.9;
  if (row === KEY_ROWS - 1 && col >= SPACE.from && col <= SPACE.to) {
    const x = left + SPACE.from * (w + gap);
    return { x, y, w: (SPACE.to - SPACE.from + 1) * (w + gap) - gap, h: 3.6 };
  }
  return { x: left + col * (w + gap), y, w, h: 3.6 };
}

/** Toutes les touches dessinées (la barre d'espace une seule fois). */
const KEYS: ReadonlyArray<readonly [number, number]> = (() => {
  const out: Array<readonly [number, number]> = [];
  for (let row = 0; row < KEY_ROWS; row++) {
    for (let col = 0; col < KEY_COLS; col++) {
      const last = row === KEY_ROWS - 1;
      if (last && col > SPACE.from && col <= SPACE.to) continue;
      out.push([row, col]);
    }
  }
  return out;
})();

/** Une frappe : son instant dans la boucle, sa touche, ce qu'elle écrit. */
export interface Hit {
  t: number;
  row: number;
  col: number;
  /** Les caractères qu'elle ajoute au code. */
  chars: number;
  /** Combien de temps la touche reste enfoncée (ms). */
  life: number;
}

/**
 * Le rythme d'une boucle : tantôt une frappe isolée, tantôt une petite
 * rafale, avec des pauses de longueur variable, et de temps en temps la
 * barre d'espace. Chaque frappe enfonce une touche du clavier.
 */
export function hitSchedule(rnd: () => number = Math.random): Hit[] {
  const out: Hit[] = [];
  let t = 0;
  let burst = 0;
  while (t < 7000) {
    if (burst <= 0) burst = rnd() < 0.35 ? 0 : 1 + Math.floor(rnd() * 4);
    const gap = burst > 0 ? 110 + rnd() * 150 : rnd() < 0.2 ? 700 + rnd() * 500 : 280 + rnd() * 300;
    burst--;
    t += gap;
    const space = rnd() < 0.14;
    out.push({
      t,
      row: space ? KEY_ROWS - 1 : Math.floor(rnd() * (KEY_ROWS - 1)),
      col: space ? SPACE.from : Math.floor(rnd() * KEY_COLS),
      chars: space ? 1 : 2 + Math.floor(rnd() * 4),
      life: 110 + rnd() * 60,
    });
  }
  return out;
}

// ------------------------------------------------------------------
// Le code qui s'écrit
// ------------------------------------------------------------------

/** Largeur d'un caractère, hauteur d'une ligne, lignes visibles à l'écran. */
const CHAR = 1.25;
const LINE = 3.6;
const VISIBLE_LINES = 14;

interface CodeLine {
  indent: number;
  words: ReadonlyArray<{ len: number; color: string }>;
  /** Caractères de la ligne, retour à la ligne compris. */
  size: number;
}

/** La i-ème ligne du code (toujours la même) : indentation, mots, couleurs. */
function codeLine(i: number): CodeLine {
  // Une ligne vide de temps en temps, entre deux blocs.
  if (hash(i * 3.7 + 1) < 0.12) return { indent: 0, words: [], size: 1 };
  const indent = [0, 2, 4, 4, 2][Math.floor(hash(i * 5.3) * 5)]!;
  const count = 2 + Math.floor(hash(i * 2.9 + 4) * 5);
  const words = Array.from({ length: count }, (_, k) => ({
    len: 2 + Math.floor(hash(i * 11.1 + k * 7.3) * 7),
    color: CODE_COLORS[Math.floor(hash(i * 1.7 + k * 3.1) * CODE_COLORS.length)]!,
  }));
  const text = words.reduce((n, word) => n + word.len, 0) + count - 1;
  return { indent, words, size: indent + text + 1 };
}

/** Où en est la frappe : les lignes à l'écran, la dernière en cours. */
function typedLines(typed: number): {
  first: number;
  lines: Array<{ line: CodeLine; shown: number }>;
} {
  const done: Array<{ line: CodeLine; shown: number }> = [];
  let left = typed;
  let i = 0;
  for (;;) {
    const line = codeLine(i);
    if (left < line.size) {
      done.push({ line, shown: left });
      break;
    }
    done.push({ line, shown: line.size });
    left -= line.size;
    i++;
  }
  const first = Math.max(0, done.length - VISIBLE_LINES);
  return { first, lines: done.slice(first) };
}

/** Le code déjà là à la première image (et en mouvement réduit). */
const START_TYPED = 200;

export interface IntroSceneOptions {
  /** Mouvement réduit : ni frappes, ni code qui s'écrit, ni vacillement, ni « ting ». */
  still?: boolean;
  /** Le hasard des frappes (les tests le fixent). */
  random?: () => number;
}

/**
 * Une scène qui garde sa mémoire (« ting », rythme de la boucle, code déjà
 * tapé) : à chaque image, render(v, t) rend le contenu du SVG pour
 * l'avancement v (0 à 1) à l'instant t (ms).
 */
export function createIntroScene({ still = false, random }: IntroSceneOptions = {}) {
  /** Le préfixe des id du SVG (filtres, dégradés, découpe de l'écran). */
  const id = 'intro';
  let doneAt: number | null = null;
  /** Les caractères tapés pendant les boucles finies. */
  let before = START_TYPED;
  let cache: { loop: number; hits: Hit[]; chars: number } = { loop: -1, hits: [], chars: 0 };
  const hitsFor = (t: number) => {
    const loop = Math.floor(t / LOOP);
    if (cache.loop !== loop) {
      if (cache.loop >= 0) before += cache.chars;
      const hits = hitSchedule(random);
      cache = { loop, hits, chars: hits.reduce((n, hit) => n + hit.chars, 0) };
    }
    return cache.hits;
  };

  return function render(v: number, t: number): string {
    if (v >= 1 && doneAt === null) doneAt = t;
    if (v < 1) doneAt = null;
    const d = doneAt === null ? -1 : t - doneAt;
    const typing = v < 1;
    const moving = typing && !still;
    const u = t % LOOP;
    const hits = moving ? hitsFor(t) : [];

    // Le code tapé jusqu'ici, et l'instant de la dernière frappe.
    let typed = moving ? before : START_TYPED;
    let lastHit = -1e9;
    for (const hit of hits) {
      if (hit.t > u) break;
      typed += hit.chars;
      lastHit = hit.t;
    }
    const tg = !still && d >= TING_DELAY ? d - TING_DELAY : -1;
    const spark = tg < 0 ? 0 : tg < 160 ? tg / 160 : Math.max(0.35, 1 - (tg - 160) / 700);
    const glow = moving ? 0.82 + 0.18 * hash(Math.floor(t / 90)) : 1;

    // L'éditeur : numéros de ligne, mots colorés, curseur au bout de la frappe.
    let code = '';
    if (typing) {
      const { first, lines } = typedLines(typed);
      lines.forEach(({ line, shown }, k) => {
        const y = 35 + k * LINE;
        code += `<rect x="57.5" y="${f(y)}" width="${f2(1.2 + hash(first + k) * 1.4)}" height="1.2" fill="#3b4252"/>`;
        let left = shown - line.indent;
        let x = 62 + line.indent * CHAR;
        for (const word of line.words) {
          if (left <= 0) break;
          const n = Math.min(word.len, left);
          code += `<rect x="${f2(x)}" y="${f(y)}" width="${f2(n * CHAR - 0.3)}" height="1.5" rx=".4" fill="${word.color}" opacity=".95"/>`;
          x += (word.len + 1) * CHAR;
          left -= word.len + 1;
        }
        const last = k === lines.length - 1;
        // Le curseur : fixe pendant la frappe, il clignote dans les pauses.
        const blink = still || u - lastHit < 450 || Math.floor(t / 530) % 2 === 0;
        if (last && blink) {
          const col = Math.max(0, shown - line.indent);
          const cx = 62 + line.indent * CHAR + (shown >= line.size ? 0 : col * CHAR);
          const cy = shown >= line.size ? y + LINE : y;
          code += `<rect x="${f2(cx)}" y="${f(cy - 0.6)}" width="1" height="2.7" fill="#efe4cf"/>`;
        }
      });
      code = `<g clip-path="url(#sc-${id})">${code}</g>`;
    }

    // Les touches : celles qui viennent d'être frappées sont enfoncées.
    const pressed = new Map<string, number>();
    for (const hit of hits) {
      if (hit.t > u) break;
      const age = (u - hit.t) / hit.life;
      if (age <= 1) pressed.set(`${hit.row}-${hit.col}`, age);
    }
    let keys = '';
    let taps = '';
    for (const [row, col] of KEYS) {
      const { x, y, w, h } = keyRect(row, col);
      const age = pressed.get(`${row}-${col}`);
      const down = age === undefined ? 0 : 1 - age;
      keys +=
        `<rect x="${f2(x)}" y="${f2(y + 0.5 * down)}" width="${f2(w)}" height="${f2(h - 0.5 * down)}" rx=".6" fill="${down > 0 ? '#1d2026' : '#2b2f36'}"/>` +
        (down > 0
          ? ''
          : `<rect x="${f2(x + 0.4)}" y="${f2(y + 0.3)}" width="${f2(w - 0.8)}" height=".6" rx=".3" fill="#454b55"/>`);
      if (age !== undefined) {
        // Personne ne tape : seuls de petits traits trahissent la frappe.
        const cx = x + w / 2;
        for (const a of [-60, -90, -120]) {
          const rad = (a * Math.PI) / 180;
          const r1 = 2.6 + age * 2.4;
          const r2 = r1 + 2.2 * (1 - age * 0.5);
          taps += `<path d="M${f2(cx + Math.cos(rad) * r1)} ${f2(y + Math.sin(rad) * r1)} L${f2(cx + Math.cos(rad) * r2)} ${f2(y + Math.sin(rad) * r2)}" stroke="#efe4cf" stroke-width=".8" stroke-linecap="round" opacity="${f2(1 - age)}"/>`;
        }
      }
    }

    // La tasse : trois volutes qui montent l'une après l'autre, ondulent de
    // plus en plus et s'effacent en haut.
    const tm = still ? 0 : t;
    const steam = [0, 1, 2]
      .map((i) => {
        const period = 2600;
        const p = ((tm + (i * period) / 3) % period) / period;
        const base = -1 - p * 9;
        const x0 = 2.5 + i * 3.5;
        const pts: string[] = [];
        for (let k = 0; k <= 8; k++) {
          const y = base - (k / 8) * 12;
          const amp = 0.6 + (-y / 24) * 3.2;
          pts.push(`${f2(x0 + Math.sin(-y * 0.42 + tm / 420 + i * 2.1) * amp)} ${f2(y)}`);
        }
        return `<path d="M${pts.join(' L')}" stroke="url(#sg-${id})" stroke-width="${f2(1.9 - p * 0.8)}" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${f2(Math.sin(p * Math.PI))}"/>`;
      })
      .join('');
    const mug = `<g transform="translate(177 101)"><path d="M10 4 C17 4 17 12 10 12" stroke="#cbbd9f" stroke-width="2.4" fill="none"/><path d="M0 0 L12 0 L11 16 Q6 18 1 16 Z" fill="#efe4cf"/><rect x="0.6" y="1" width="10.8" height="2.2" fill="#5a3418"/>${steam}</g>`;

    // Le « ting ! » : une étincelle au coin de l'écran, dans la police de l'interface.
    const star = spark
      ? `<g transform="translate(66 38) scale(${f2(spark * 1.7)}) rotate(${f(tg / 12)})" opacity="${f2(Math.min(1, spark * 1.4))}"><path d="M0 -14 L2.2 -2.2 L14 0 L2.2 2.2 L0 14 L-2.2 2.2 L-14 0 L-2.2 -2.2 Z" fill="#fff" stroke="#9ec9ff" stroke-width=".8"/><path d="M-8 -8 L8 8 M8 -8 L-8 8" stroke="#fff" stroke-width=".8" opacity=".7"/><circle r="3" fill="#fff"/></g>` +
        `<text x="18" y="30" style="${MONO}" font-size="13" fill="#fff8ea" opacity="${f2(Math.min(1, spark * 1.6))}" transform="rotate(-8 18 30)">ting !</text>`
      : '';

    // L'écran : sombre pendant la frappe, blanc au « ting ».
    const lit = d >= 0;
    const screen =
      `<clipPath id="sc-${id}"><rect x="55" y="31" width="90" height="60" rx="1"/></clipPath>` +
      `<rect x="55" y="31" width="90" height="60" rx="1" fill="${lit ? '#fff' : EDITOR}"${lit ? ` filter="url(#gl-${id})" opacity="${f2(glow)}"` : ''}/>` +
      (lit
        ? ''
        : `<rect x="55" y="31" width="90" height="60" rx="1" fill="#3a4a78" opacity="${f2(0.1 + 0.08 * glow)}"/>`) +
      code;

    const bar = 76 * Math.min(1, Math.max(0, v));
    const head =
      moving && v > 0 && v < 1
        ? `<rect x="${f(62 + bar - 3)}" y="129" width="6" height="5" rx="2.5" fill="#fff8ea" opacity=".35" filter="url(#bl-${id})"/>`
        : '';

    return (
      `<defs><filter id="bl-${id}" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4"/></filter>` +
      `<filter id="gl-${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
      `<linearGradient id="sg-${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="-24"><stop offset="0" stop-color="#efe6d4" stop-opacity="0"/><stop offset=".2" stop-color="#efe6d4" stop-opacity=".75"/><stop offset=".7" stop-color="#efe6d4" stop-opacity=".35"/><stop offset="1" stop-color="#efe6d4" stop-opacity="0"/></linearGradient></defs>` +
      // La lueur de l'écran dans le noir.
      `<ellipse cx="100" cy="62" rx="${lit ? 66 : 56}" ry="${lit ? 46 : 38}" fill="${lit ? '#fff' : '#6f8fd8'}" opacity="${f2(glow * (lit ? 0.35 : 0.16))}" filter="url(#bl-${id})"/>` +
      // Le couvercle, la caméra, l'écran.
      `<rect x="50" y="26" width="100" height="70" rx="3" fill="#3a3f46"/>` +
      `<path d="M53 26.4 L147 26.4" stroke="#7d8692" stroke-width="1"/>` +
      `<circle cx="100" cy="28.6" r=".8" fill="#14171b"/>` +
      screen +
      // La charnière, puis le dessus du clavier.
      `<rect x="48" y="95" width="104" height="2.6" rx="1" fill="#2a2e34"/>` +
      `<path d="M48 97.4 L152 97.4 L160 124 L40 124 Z" fill="#4a5059"/>` +
      `<rect x="40" y="124" width="120" height="2.4" rx="1" fill="#33383f"/>` +
      // La lumière de l'écran sur les touches.
      `<ellipse cx="100" cy="101" rx="46" ry="5" fill="#9ec9ff" opacity="${f2((lit ? 0.22 : 0.08) * glow)}" filter="url(#bl-${id})"/>` +
      keys +
      `<rect x="88" y="119.6" width="24" height="3.4" rx=".8" fill="#555c66"/>` +
      taps +
      mug +
      star +
      `<rect x="62" y="130" width="76" height="3" rx="1.5" fill="#2a2620"/>` +
      `<rect x="62" y="130" width="${f(bar)}" height="3" rx="1.5" fill="#efe4cf"/>` +
      head
    );
  };
}

/** La première image (serveur et hydratation) : le code est déjà commencé, rien n'est chargé. */
export const INTRO_FIRST_FRAME = createIntroScene({ still: true })(0, 0);
