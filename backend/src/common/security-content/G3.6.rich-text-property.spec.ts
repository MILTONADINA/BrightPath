import {
  sanitizeRichContent,
  sanitizeStoredRichContent,
  type RichContentSurface,
} from '../rich-content-allowlist.helper';

/**
 * PREFLIGHT G3.6 / SECURITY_SPEC section 1.4, INV-VERIFY-182: the markup
 * allowlist sanitizer's output is inert for ANY HTML parser, not only for the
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
          // Email output is entity-encoded, so a trailing "&..." would be
          // half an entity. SMS output is plain text, where "&" is a literal
          // character: there the decoded-reference property holds instead.
          // In-app text keeps "&" as typed and encodes only "<" and ">", so
          // the cut must not leave half of "&lt;" or "&gt;" (a renderer reads
          // a bare "&lt" as "<") and no other reference may be present.
          if (surface === 'sms') expect(out).not.toMatch(/&#?[a-z0-9]*;$/i);
          else if (surface === 'email')
            expect(out).not.toMatch(/&#?[a-z0-9]*$/i);
          else {
            expect(out).not.toMatch(/&(?:l|lt|g|gt)$/);
            expect(withoutBracketEntities(out)).toBe(
              rendererDecode(withoutBracketEntities(out)),
            );
          }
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
        // A digit or underscore is a word character, so a `\b` guard would
        // keep these; the scheme guard is "not preceded by a letter".
        '0javascript:alert(1)',
        '_javascript:alert(1)',
        '9data:text/html,x',
        '_vbscript:x',
      ]) {
        expect(sanitizeRichContent(input, surface)).not.toMatch(ACTIVE_SCHEME);
      }
    }
  });
});

/**
 * SEC-132 / INV-SEC-271: character references. A renderer decodes references
 * in text and attribute values before it reads a URL, so the output must stay
 * inert after one and after two rounds of decoding. The renderer model below is
 * written from the WHATWG rules, independently of the helper: numeric
 * references (decimal or hex, any zero padding, semicolon optional), every
 * HTML5 named reference whose value is ASCII, and the legacy no-semicolon names
 * decoded as a prefix (`&ltscript` -> `<script`). A URL parser also removes
 * tab, LF and CR anywhere in a URL, so the scheme check ignores them.
 */
const ASCII_NAMED: Readonly<Record<string, string>> = {
  Tab: '\t',
  NewLine: '\n',
  excl: '!',
  quot: '"',
  QUOT: '"',
  num: '#',
  dollar: '$',
  percnt: '%',
  amp: '&',
  AMP: '&',
  apos: "'",
  lpar: '(',
  rpar: ')',
  ast: '*',
  midast: '*',
  plus: '+',
  comma: ',',
  period: '.',
  sol: '/',
  colon: ':',
  semi: ';',
  lt: '<',
  LT: '<',
  equals: '=',
  gt: '>',
  GT: '>',
  quest: '?',
  commat: '@',
  lsqb: '[',
  lbrack: '[',
  bsol: '\\',
  rsqb: ']',
  rbrack: ']',
  Hat: '^',
  lowbar: '_',
  UnderBar: '_',
  grave: '`',
  DiacriticalGrave: '`',
  lcub: '{',
  lbrace: '{',
  verbar: '|',
  vert: '|',
  VerticalLine: '|',
  rcub: '}',
  rbrace: '}',
  fjlig: 'fj',
};
const LEGACY = ['AMP', 'amp', 'GT', 'gt', 'LT', 'lt', 'QUOT', 'quot'];

/** One round of renderer-style reference decoding (the model). */
function rendererDecode(text: string): string {
  return text.replace(
    /&(?:#[xX]([0-9a-fA-F]+);?|#([0-9]+);?|([a-zA-Z][a-zA-Z0-9]*);?)/g,
    (match, hex?: string, dec?: string, name?: string) => {
      if (hex !== undefined || dec !== undefined) {
        const code = parseInt(hex ?? (dec as string), hex ? 16 : 10);
        return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)
          ? String.fromCodePoint(code)
          : '\ufffd';
      }
      const word = name as string;
      if (match.endsWith(';') && ASCII_NAMED[word] !== undefined)
        return ASCII_NAMED[word];
      const legacy = LEGACY.find((l) => word.startsWith(l));
      return legacy === undefined
        ? match
        : ASCII_NAMED[legacy] + match.slice(1 + legacy.length);
    },
  );
}

/** In-app text with its two bracket entities blanked (never joined). */
const withoutBracketEntities = (text: string): string =>
  text.replace(/&[lg]t;/g, ' ');

/** As a URL parser sees text: tab, LF and CR removed. */
const urlView = (text: string): string => text.replace(/[\t\n\r]/g, '');
/** A `<` an HTML tokenizer reads as markup (tag, end tag, comment, PI). */
const TAG_OPENER = /<[a-zA-Z!/?]/;
/**
 * A markup opener that is not a bare allowlisted tag, found in place (the
 * allowlisted tags are not removed first: removing them would join the text
 * around them, which no renderer does).
 */
const FOREIGN_OPENER = /<(?!\/?(?:b|strong|i|em|br|p|ul|ol|li)>)[a-zA-Z!/?]/;

const ENTITY_FRAGMENTS: readonly string[] = [
  ...FRAGMENTS,
  '&#106;',
  '&#x6A;',
  '&#X6a',
  '&#0000106',
  '&#x00003A;',
  '&#58;',
  '&#58',
  '&#X3a',
  '&colon;',
  '&Tab;',
  '&NewLine;',
  '&#9;',
  '&#x0A;',
  '&#13',
  '&#1;',
  '&#0;',
  '&#99999999999;',
  '&lt;',
  '&LT',
  '&lt',
  '&ltscript',
  '&gt',
  '&#x3C;',
  '&#60',
  '&amp;',
  '&AMP',
  '&amp;amp;',
  '&amp;#58;',
  '&amp;lt;',
  '&quot;',
  '&apos;',
  '&sol;',
  '&unknown;',
  '&',
  '#',
  ';',
  '58',
  'x3A',
  'amp;',
  'lt;',
  'j',
  'a',
  'v',
  'ript',
  'jav',
  'ascript',
  'vbs',
  'cript',
  'dat',
  '\r',
  '\u000b',
  '\u00a0',
];

function generatedFrom(
  pool: readonly string[],
  seed: number,
  count: number,
): string[] {
  const next = prng(seed);
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const length = 1 + Math.floor(next() * 16);
    let s = '';
    for (let j = 0; j < length; j += 1)
      s += pool[Math.floor(next() * pool.length)];
    out.push(s);
  }
  return out;
}

const ENTITY_INPUTS = [
  ...generatedFrom(ENTITY_FRAGMENTS, 0x5ec132, CASES * 2),
  // Encoded single characters spliced into each scheme word.
  ...['javascript', 'vbscript', 'data'].flatMap((word) =>
    Array.from(word).flatMap((ch, i) => {
      const code = ch.charCodeAt(0);
      return [
        `&#${code};`,
        `&#x${code.toString(16)};`,
        `&#X${code.toString(16).toUpperCase()}`,
        `&#000${code}`,
        `&amp;#${code};`,
        `&amp;amp;#x${code.toString(16)};`,
        `<x>&#${code};`,
        `\t`,
        `&Tab;`,
      ].flatMap((enc) =>
        [':', '&colon;', '&#58', '&#x3a;', '&amp;colon;', ' &Tab;:'].map(
          (colon) =>
            `<b>${word.slice(0, i)}${enc}${word.slice(i)}${colon}alert(1)</b>`,
        ),
      );
    }),
  ),
];

describe('G3.6 markup sanitizer: character references (SEC-132, INV-SEC-271)', () => {
  it.each(SURFACES.map((s) => [s]))(
    '%s: no active scheme after zero, one or two rounds of renderer decoding',
    (surface) => {
      expect(
        firstViolationOf(ENTITY_INPUTS, surface, (out) =>
          [out, rendererDecode(out), rendererDecode(rendererDecode(out))].some(
            (view) => ACTIVE_SCHEME.test(urlView(view)),
          ),
        ),
      ).toBeNull();
    },
  );

  it.each(SURFACES.map((s) => [s]))(
    '%s: no tag outside the allowlist after zero, one or two rounds of renderer decoding',
    (surface) => {
      expect(
        firstViolationOf(ENTITY_INPUTS, surface, (out) =>
          [out, rendererDecode(out), rendererDecode(rendererDecode(out))].some(
            (view) => FOREIGN_OPENER.test(view),
          ),
        ),
      ).toBeNull();
    },
  );

  it('email (the HTML sink): every "&", "<", ">" and quote outside a bare allowlisted tag is escaped', () => {
    expect(
      firstViolationOf(ENTITY_INPUTS, 'email', (out) => {
        const bare = out.replace(ALLOWED_BARE, '');
        return /["'<>]/.test(bare) || /&(?!(?:amp|lt|gt|quot|#39);)/.test(bare);
      }),
    ).toBeNull();
  });

  it('in_app (plain-text sinks): only "<" and ">" are encoded, and no other reference is left for a renderer to decode', () => {
    expect(
      firstViolationOf(ENTITY_INPUTS, 'in_app', (out) => {
        const bare = out.replace(ALLOWED_BARE, '');
        const text = withoutBracketEntities(bare);
        return /[<>]/.test(bare) || rendererDecode(text) !== text;
      }),
    ).toBeNull();
  });

  it('sms: plain text output carries no reference a renderer would decode', () => {
    expect(
      firstViolationOf(
        ENTITY_INPUTS,
        'sms',
        (out) => rendererDecode(out) !== out,
      ),
    ).toBeNull();
  });

  it('a second pass over the output changes nothing (entity inputs)', () => {
    const unstable = ENTITY_INPUTS.map((input) =>
      sanitizeRichContent(input, 'in_app'),
    )
      .filter((once) => sanitizeRichContent(once, 'in_app') !== once)
      .slice(0, 1);
    expect(unstable).toEqual([]);
  });

  it('ordinary text keeps its meaning: references decode once and are re-encoded for the sink', () => {
    expect(sanitizeRichContent('Fees &amp; levies R&D 5 &lt; 6', 'email')).toBe(
      'Fees &amp; levies R&amp;D 5 &lt; 6',
    );
    expect(
      sanitizeRichContent('Fees &amp; levies R&D 5 &lt; 6', 'in_app'),
    ).toBe('Fees & levies R&D 5 &lt; 6');
    expect(sanitizeRichContent('Fees &amp; levies R&D 5 &lt; 6', 'sms')).toBe(
      'Fees & levies R&D 5  6',
    );
    expect(sanitizeRichContent('<b>O&#39;Brien</b>', 'email')).toBe(
      '<b>O&#39;Brien</b>',
    );
    // Legacy names decode as a prefix, as a renderer reads them.
    expect(sanitizeRichContent('&ltp&gtHi &ampc', 'in_app')).toBe('<p>Hi &c');
    expect(sanitizeRichContent('&ltp&gtHi &ampc', 'email')).toBe(
      '<p>Hi &amp;c',
    );
  });

  it('known encoded shapes are refused (regression anchors)', () => {
    for (const surface of SURFACES) {
      for (const input of [
        'javascript&#58;alert(1)',
        '&#106;avascript:alert(1)',
        '&#x6A;&#x61;vascript&colon;alert(1)',
        'java&Tab;script:alert(1)',
        'java\tscript:alert(1)',
        'jav&#x09;ascript:alert(1)',
        '&amp;#106;avascript&amp;#58;alert(1)',
        'javascript&#5<x>8;alert(1)',
        '&ltscript&gt;alert(1)&lt;/script&gt;',
        '&#60;img src=x onerror=alert(1)&#62;',
      ]) {
        const out = sanitizeRichContent(input, surface);
        for (const view of [out, rendererDecode(rendererDecode(out))]) {
          expect(urlView(view)).not.toMatch(ACTIVE_SCHEME);
          expect(view).not.toMatch(
            surface === 'sms' ? TAG_OPENER : FOREIGN_OPENER,
          );
        }
      }
    }
  });

  it('adversarial reference floods (100k chars) finish within a tight budget', () => {
    const floods = [
      '&amp;'.repeat(20_001) + '#106;avascript:alert(1)',
      '&'.repeat(50_000) + 'amp;'.repeat(20_000),
      '&#'.repeat(50_001),
      '&#x6A;'.repeat(20_001),
      'java&#x09;'.repeat(10_000) + 'script:',
      '&#' + '0'.repeat(100_000) + '58;',
      '&lt'.repeat(40_000) + 'script>',
    ];
    for (const input of floods) {
      expect(input.length).toBeGreaterThan(100_000);
      for (const surface of SURFACES) {
        const started = process.hrtime.bigint();
        const out = sanitizeRichContent(input, surface);
        const stored = sanitizeStoredRichContent(input);
        const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
        expect(elapsedMs).toBeLessThan(750);
        for (const view of [out, stored].map((o) =>
          rendererDecode(rendererDecode(o)),
        )) {
          expect(urlView(view)).not.toMatch(ACTIVE_SCHEME);
        }
      }
    }
  });
});

/**
 * Ordinary text a parent or teacher types. Each surface encodes it exactly
 * once, for the sink that shows it, so what the reader sees is what was
 * typed: email is decoded once by the HTML client; in-app clients show the
 * stored text as is (portal CommunicationCenter.tsx renders
 * `{message.content}`, Flutter message_bubble.dart renders
 * `Text(message.content)`; neither decodes a reference); SMS is plain text.
 * Angle brackets are a designed exception on in-app and SMS (INV-SEC-271),
 * pinned exactly in the "designed exceptions" test below.
 */
const ORDINARY_TEXT: readonly string[] = [
  'L\'élève a 5 < 7 & c\'est "ok"',
  'O\'Brien & Sons \u2014 "Fees" due 5/12',
  "Tom's mum said: \"it's > 3 o'clock\"",
  'R&D, Q&A, AT&T: 50% off',
  "Mwalimu's note\nLine two \u{1F600}",
  'a < b > c && d',
];
/** The real in-app clients: they show the stored string, decoding nothing. */
const showInApp = (out: string): string => out;
const NO_BRACKETS = ORDINARY_TEXT.filter((t) => !/[<>]/.test(t));

describe('G3.6 markup sanitizer: ordinary text round-trips on every surface (escaped exactly once)', () => {
  it('the corpus keeps both bracket-free and bracketed ordinary text', () => {
    expect(NO_BRACKETS.length).toBeGreaterThanOrEqual(3);
    expect(ORDINARY_TEXT.length - NO_BRACKETS.length).toBeGreaterThanOrEqual(3);
  });

  it.each(NO_BRACKETS.map((t) => [t]))('in_app shows %j as typed', (text) => {
    const out = sanitizeRichContent(text, 'in_app');
    expect(showInApp(out)).toBe(text);
    expect(out).not.toMatch(/&(?:amp|quot|#39|apos);/);
    expect(sanitizeStoredRichContent(text)).toBe(out);
    expect(sanitizeRichContent(out, 'in_app')).toBe(out);
  });

  it.each(ORDINARY_TEXT.map((t) => [t]))(
    'email shows %j as typed after one HTML decode',
    (text) => {
      const out = sanitizeRichContent(text, 'email');
      expect(rendererDecode(out)).toBe(text);
      expect(out).not.toMatch(/&amp;(?:amp|lt|gt|quot|#39);/);
      expect(sanitizeRichContent(out, 'email')).toBe(out);
    },
  );

  it.each(NO_BRACKETS.map((t) => [t]))('sms shows %j as typed', (text) => {
    const out = sanitizeRichContent(text, 'sms');
    expect(out).toBe(text);
    expect(sanitizeRichContent(out, 'sms')).toBe(out);
  });

  it('the exact strings a reader sees (apostrophes, quotes and "&" are never entities in-app)', () => {
    const text = 'L\'élève a 5 < 7 & c\'est "ok"';
    expect(sanitizeRichContent(text, 'in_app')).toBe(
      'L\'élève a 5 &lt; 7 & c\'est "ok"',
    );
    expect(sanitizeRichContent(text, 'email')).toBe(
      'L&#39;élève a 5 &lt; 7 &amp; c&#39;est &quot;ok&quot;',
    );
    expect(sanitizeRichContent(text, 'sms')).toBe(
      'L\'élève a 5  7 & c\'est "ok"',
    );
    expect(sanitizeRichContent("<b>O'Brien</b> & co", 'in_app')).toBe(
      "<b>O'Brien</b> & co",
    );
  });
});

/**
 * INV-SEC-271 designed exceptions: the exact string each reader sees (in-app
 * and SMS clients decode nothing; email is decoded once). These are NOT
 * round-trips. The in-app bracket rows keep the stricter outcome pending the
 * CTO decision (emit raw brackets in-app, or decode exactly &lt;/&gt; in the
 * portal and Flutter renderers); change them only with that decision.
 */
const DESIGNED_EXCEPTIONS: ReadonlyArray<
  readonly [string, { in_app: string; email: string; sms: string }]
> = [
  // angle brackets: entities in-app, removed on SMS
  ['5 < 7', { in_app: '5 &lt; 7', email: '5 &lt; 7', sms: '5  7' }],
  [
    "Mr. O'Neil -> 4B",
    {
      in_app: "Mr. O'Neil -&gt; 4B",
      email: 'Mr. O&#39;Neil -&gt; 4B',
      sms: "Mr. O'Neil - 4B",
    },
  ],
  [
    'Score >= 50 <- pass',
    {
      in_app: 'Score &gt;= 50 &lt;- pass',
      email: 'Score &gt;= 50 &lt;- pass',
      sms: 'Score = 50 - pass',
    },
  ],
  // a tag-like <...> span is removed
  ['If x<y and y>z', { in_app: 'If xz', email: 'If xz', sms: 'If xz' }],
  // a scheme word is removed
  [
    'note: data: is due',
    { in_app: 'note:  is due', email: 'note:  is due', sms: 'note:  is due' },
  ],
  // an unknown named reference is removed
  [
    'AT&T; Johnson',
    { in_app: 'AT Johnson', email: 'AT Johnson', sms: 'AT Johnson' },
  ],
  ['C&A;D', { in_app: 'CD', email: 'CD', sms: 'CD' }],
  // a typed reference is decoded
  [
    'Use &amp; for "and"',
    {
      in_app: 'Use & for "and"',
      email: 'Use &amp; for &quot;and&quot;',
      sms: 'Use & for "and"',
    },
  ],
];

describe('G3.6 markup sanitizer: INV-SEC-271 designed exceptions are exactly what the reader sees', () => {
  it.each(DESIGNED_EXCEPTIONS.map(([t, v]) => [t, v] as const))(
    '%j',
    (text, want) => {
      expect(showInApp(sanitizeRichContent(text, 'in_app'))).toBe(want.in_app);
      expect(rendererDecode(sanitizeRichContent(text, 'email'))).toBe(
        rendererDecode(want.email),
      );
      expect(sanitizeRichContent(text, 'email')).toBe(want.email);
      expect(sanitizeRichContent(text, 'sms')).toBe(want.sms);
    },
  );

  it('every bracketed ordinary text is NOT shown as typed in-app (the open decision stays visible)', () => {
    for (const text of ORDINARY_TEXT.filter((t) => /[<>]/.test(t))) {
      expect(showInApp(sanitizeRichContent(text, 'in_app'))).not.toBe(text);
    }
  });
});

/** Same as firstViolation, over an explicit input list. */
function firstViolationOf(
  inputs: readonly string[],
  surface: RichContentSurface,
  broken: (out: string) => boolean,
): { input: string; output: string } | null {
  return firstViolation(inputs, surface, broken);
}
