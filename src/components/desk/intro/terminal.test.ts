import { describe, expect, it } from 'vitest';
import { clockHold, READY_MS } from '@/scene/core/loading';
import {
  renderTerminal,
  STEP_STARTS,
  TERMINAL_STEPS,
  TYPE_RATE,
  TYPING_TOTAL,
  typingLimit,
} from './terminal';

const classes = { prompt: 'p', ok: 'o', badge: 'b', cursor: 'c' } as const;
const draw = (typed: number, ready: string | null = null, cursor = false) =>
  renderTerminal(typed, { ready, cursor, classes });

describe('le terminal du chargement', () => {
  it('suit le chargement dans l’ordre, sans chiffre qui vieillisse', () => {
    const afters = TERMINAL_STEPS.map((step) => step.after);
    expect(afters).toEqual([...afters].sort((a, b) => a - b));
    expect(afters[0]).toBe(0);
    expect(afters.every((after) => after < 1)).toBe(true);
    for (const step of TERMINAL_STEPS) expect(step.text).not.toMatch(/\d{2,}/);
  });

  it('attend le chargement : la frappe ne dépasse pas la première ligne non atteinte', () => {
    expect(typingLimit(0)).toBe(STEP_STARTS[1]);
    expect(typingLimit(1)).toBe(TYPING_TOTAL);
    let last = 0;
    for (let p = 0; p <= 1; p += 0.01) {
      expect(typingLimit(p)).toBeGreaterThanOrEqual(last);
      last = typingLimit(p);
    }
  });

  it('tape les commandes caractère par caractère', () => {
    expect(draw(0)).toBe('<div><span class="p">$ </span></div>');
    expect(draw(5 / TYPE_RATE)).toBe('<div><span class="p">$ </span>git c</div>');
    expect(draw(0, null, true)).toContain('class="c"');
  });

  it('écrit tout, puis la ligne « ready » quand la scène est prête', () => {
    const all = draw(TYPING_TOTAL);
    for (const step of TERMINAL_STEPS) expect(all).toContain(step.text);
    expect(all).not.toContain('ready');
    const ready = draw(TYPING_TOTAL, 'ouverture du bureau');
    expect(ready).toContain('<span class="b">ready</span> ouverture du bureau');
    expect(draw(TYPING_TOTAL - 0.01, 'ouverture du bureau')).not.toContain('ready');
  });

  it('échappe le texte', () => {
    expect(draw(TYPING_TOTAL, '<b>&')).toContain('&lt;b&gt;&amp;');
  });

  it('fait attendre l’horloge le temps du « ready », sauf arrivée sautée, gelée ou réduite', () => {
    expect(clockHold(0, false, false)).toBe(READY_MS);
    expect(clockHold(11, false, false)).toBe(0);
    expect(clockHold(0, true, false)).toBe(0);
    expect(clockHold(0, false, true)).toBe(0);
  });
});
