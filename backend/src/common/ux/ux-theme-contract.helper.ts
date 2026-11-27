/**
 * Feature 40 FR-018 (BP-UX-THEME-CONTRACT-001).
 *
 * Semantic theme values (status, focus, surface) stay changeable subject to
 * contrast (4.5:1 text, 3:1 non-text, WCAG 2.2 AA) and cross-script proof; a
 * mockup hex never overrides readability. The API carries semantic status
 * values, never colours: `findColourValues` is the response-side check.
 */

export const UX_TEXT_CONTRAST_MIN = 4.5;
export const UX_NON_TEXT_CONTRAST_MIN = 3;

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function parseHex(hex: string): [number, number, number] {
  if (!HEX.test(hex)) throw new TypeError(`Not a #rgb/#rrggbb colour: ${hex}`);
  let h = hex.slice(1);
  if (h.length === 3)
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export interface UxTokenPair {
  token: string;
  foreground: string;
  background: string;
  kind: 'text' | 'non_text';
}

export interface UxContrastFailure {
  token: string;
  ratio: number;
  required: number;
}

export function contrastFailures(
  pairs: readonly UxTokenPair[],
): UxContrastFailure[] {
  const out: UxContrastFailure[] = [];
  for (const p of pairs) {
    const required =
      p.kind === 'text' ? UX_TEXT_CONTRAST_MIN : UX_NON_TEXT_CONTRAST_MIN;
    const ratio = contrastRatio(p.foreground, p.background);
    if (ratio + 1e-9 < required)
      out.push({
        token: p.token,
        ratio: Math.round(ratio * 100) / 100,
        required,
      });
  }
  return out;
}

/** Scripts every semantic font stack must render (first proof cases). */
export const UX_PROOF_SCRIPTS = ['Latin', 'Arabic', 'Ethiopic'] as const;
export type UxScript = (typeof UX_PROOF_SCRIPTS)[number];

/**
 * A font stack covers the proof scripts when some bundled family declares
 * each script. `coverage` is the reviewed font manifest (family -> scripts).
 */
export function uncoveredScripts(
  stack: readonly string[],
  coverage: Readonly<Record<string, readonly UxScript[]>>,
  scripts: readonly UxScript[] = UX_PROOF_SCRIPTS,
): UxScript[] {
  return scripts.filter(
    (s) => !stack.some((f) => (coverage[f] ?? []).includes(s)),
  );
}

const COLOUR_KEY = /(^|_)(colou?r|hex|rgb|bg|background|foreground)($|_)/i;
const COLOUR_VALUE = /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i;

/**
 * Paths in a response payload that carry a colour (by key name or value
 * shape). An API response must return none; status is a semantic value.
 * Bounded walk (depth 8, 10k nodes).
 */
export function findColourValues(payload: unknown): string[] {
  const hits: string[] = [];
  let budget = 10_000;
  const walk = (v: unknown, path: string, depth: number): void => {
    if (budget-- <= 0 || depth > 8 || hits.length >= 50) return;
    if (typeof v === 'string') {
      if (COLOUR_VALUE.test(v.trim())) hits.push(path || '$');
      return;
    }
    if (Array.isArray(v)) {
      v.forEach((e, i) => walk(e, `${path}[${i}]`, depth + 1));
      return;
    }
    if (v && typeof v === 'object') {
      for (const [k, child] of Object.entries(v as Record<string, unknown>)) {
        const p = path ? `${path}.${k}` : k;
        if (COLOUR_KEY.test(k)) hits.push(p);
        else walk(child, p, depth + 1);
      }
    }
  };
  walk(payload, '', 0);
  return hits;
}
