import {
  sanitizeRichContent,
  sanitizeStoredRichContent,
  type RichContentSurface,
} from '../rich-content-allowlist.helper';

/**
 * PREFLIGHT G3.6 / SECURITY_SPEC section 1.4, features/feature-09 FR-025
 * (finding SEC-132): the markup allowlist sanitizer's output is inert for ANY
 * HTML parser, not only for the
 * fixed battery in G3.6.rich-text-xss.spec.ts. No HTML parser is a backend
 * dependency, so parser independence is proven structurally over generated
 * input: after the bare allowlisted tags are removed, no angle bracket is left
 * (so no conforming or lenient parser can build an element, attribute or event
 * handler from the output), and no active URL scheme survives, including one
 * reassembled when a removed tag or bracket joined the text around it.
 *
 * Inputs are built from hostile fragments by a seeded generator, so every run
 * checks the same cases and a failure prints the exact input.
 */
const FRAGMENTS: readonly string[] = [
  '<b>',
  '</b>',
  '<p>',
  '</p>',
  '<br/>',
  '<li>',
  '<ul>',
  '</ul>',
  '<I CLASS=x>',
  '<x>',
  '</x>',
  '<x-y>',
  '<a href="',
  '">',
  '<img src=x onerror=alert(1)>',
  '<script>',
  '</script>',
  '<svg>',
  '</svg>',
  '<style>',
  '<math>',
  '<title>',
  '<textarea>',
  '<template>',
  '</template>',
  '<!--',
  '-->',
  '<![CDATA[',
  ']]>',
  '<',
  '>',
  '<>',
  '</',
  '/>',
  '=',
  '"',
  "'",
  '`',
  ' ',
  '\t',
  '\n',
  '&lt;',
  '&#60;',
  '&gt;',
  'java',
  'script',
  'javascript',
  'vb',
  'vbscript',
  'data',
  ':',
  ' :',
  'JaVa',
  'ScRiPt',
  'alert(1)',
  'text/html,',
  'onload=',
  'x',
  '\u0000',
  '\u0007',
  '\u202e',
  '\u2066',
];

const ALLOWED_BARE = /<\/?(b|strong|i|em|br|p|ul|ol|li)>/g;
const ACTIVE_SCHEME = /(?<![a-z])(javascript|vbscript|data)\s*:/i;
const CASES = 4000;

/** mulberry32: small seeded PRNG, so the generated cases are reproducible. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generated(seed: number, count: number): string[] {
  const next = prng(seed);
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const length = 1 + Math.floor(next() * 14);
    let s = '';
    for (let j = 0; j < length; j += 1)
      s += FRAGMENTS[Math.floor(next() * FRAGMENTS.length)];
    out.push(s);
  }
  return out;
}

/** The first input whose output breaks the property, or null. */
function firstViolation(
  inputs: readonly string[],
  surface: RichContentSurface,
  broken: (out: string) => boolean,
): { input: string; output: string } | null {
  for (const input of inputs) {
    const output = sanitizeRichContent(input, surface);
    if (broken(output)) return { input, output };
  }
  return null;
}

const INPUTS = generated(0x6336, CASES);
const SURFACES: readonly RichContentSurface[] = ['in_app', 'email', 'sms'];

describe('G3.6 markup sanitizer parser-independence properties (generated input)', () => {
  it.each(SURFACES.map((s) => [s]))(
    '%s: no angle bracket survives outside a bare allowlisted tag',
    (surface) => {
      expect(
        firstViolation(INPUTS, surface, (out) =>
          /[<>]/.test(surface === 'sms' ? out : out.replace(ALLOWED_BARE, '')),
        ),
      ).toBeNull();
    },
  );

  it.each(SURFACES.map((s) => [s]))(
    '%s: no active URL scheme survives, including one reassembled by a removed tag or bracket',
    (surface) => {
      expect(
        firstViolation(INPUTS, surface, (out) => ACTIVE_SCHEME.test(out)),
      ).toBeNull();
    },
  );

  it.each(SURFACES.map((s) => [s]))(
    '%s: a second pass over the output changes nothing (no hidden reassembly)',
    (surface) => {
      const unstable = INPUTS.map((input) =>
        sanitizeRichContent(input, surface),
      )
        .filter((once) => sanitizeRichContent(once, surface) !== once)
        .slice(0, 1);
      expect(unstable).toEqual([]);
    },
  );

  it.each([['0javascript:alert(1)'], ['_javascript:alert(1)']])(
    'a scheme after a digit or underscore is removed: %s',
    (input) => {
      for (const surface of SURFACES) {
        expect(sanitizeRichContent(input, surface)).not.toMatch(ACTIVE_SCHEME);
      }
    },
  );

  it('stored content obeys the same properties as the in-app surface', () => {
    for (const input of INPUTS.slice(0, 500)) {
      expect(sanitizeStoredRichContent(input)).toBe(
        sanitizeRichContent(input, 'in_app'),
      );
    }
  });

  it('the length cap never leaves half a tag or half an entity at the cut', () => {
    for (const surface of SURFACES) {
      for (let pad = 9990; pad <= 10000; pad += 1) {
        for (const tail of ['<b>x</b>', '<x>', 'y<z', '&amp;', '</p>']) {
          const out = sanitizeRichContent('a'.repeat(pad) + tail, surface);
          expect(out.length).toBeLessThanOrEqual(10000);
          expect(
            surface === 'sms' ? out : out.replace(ALLOWED_BARE, ''),
          ).not.toMatch(/[<>]/);
          expect(out).not.toMatch(/&[a-z]*$/i);
          expect(sanitizeRichContent(out, surface)).toBe(out);
        }
      }
    }
  });

  it('adversarial nested schemes (100k chars) finish within a tight budget and leave no active scheme', () => {
    // Each removal exposes exactly one new scheme, so an unbounded fixed-point
    // loop needs one full pass per layer (quadratic, CWE-1333/407).
    const layers = 10000;
    const words = ['javascript', 'vbscript', 'data'];
    const nested =
      Array.from({ length: layers }, (_, i) => words[i % 3]).join(' ') +
      ' :'.repeat(layers) +
      'alert(1)';
    expect(nested.length).toBeGreaterThan(100_000);
    for (const surface of SURFACES) {
      const started = process.hrtime.bigint();
      const out = sanitizeStoredRichContent(nested);
      const capped = sanitizeRichContent(nested, surface);
      const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
      expect(elapsedMs).toBeLessThan(750);
      expect(out).not.toMatch(ACTIVE_SCHEME);
      expect(capped).not.toMatch(ACTIVE_SCHEME);
    }
  });

  it('known reassembly shapes are refused (regression anchors for the generator)', () => {
    for (const surface of SURFACES) {
      for (const input of [
        'javas<x>cript:alert(1)',
        'java<>script:alert(1)',
        'javascript data: :alert(1)',
        'javascript vbscript data javascript: : : :alert(1)',
        '<b>javas<x>cript:alert(1)</b>',
      ]) {
        expect(sanitizeRichContent(input, surface)).not.toMatch(ACTIVE_SCHEME);
      }
    }
  });
});
