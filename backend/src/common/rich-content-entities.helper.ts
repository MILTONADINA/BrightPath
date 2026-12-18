/**
 * Character-reference handling for the rich-content allowlist sanitizer
 * (SEC-132, INV-SEC-271). An HTML renderer decodes `&#106;`, `&#x3A;`,
 * `&colon;` and the legacy no-semicolon forms (`&#58`, `&lt`) before it reads a
 * URL or text, so a scheme or tag written with references would become active
 * after rendering. The sanitizer therefore decodes every reference BEFORE scheme
 * and tag analysis, and no reference-shaped sequence ever survives into output.
 *
 * Every pass is one linear regex replace with bounded digit/name lengths;
 * repeated passes are capped (CWE-1333/407) and fail closed.
 */

/**
 * Named references a renderer would decode into a character that matters for
 * markup, attributes or URL schemes. Any other `&name;` is removed (fail
 * closed: HTML5 knows ~2,200 names and this table must not need to), while a
 * bare `&name` with no semicolon is ordinary text ("R&D") unless named here,
 * because HTML5 decodes no-semicolon names only from its legacy list, and every
 * legacy name that yields an ASCII markup or scheme character is handled
 * (LEGACY_PREFIXES).
 */
const NAMED: Readonly<Record<string, string>> = {
  amp: '&',
  AMP: '&',
  lt: '<',
  LT: '<',
  gt: '>',
  GT: '>',
  quot: '"',
  QUOT: '"',
  apos: "'",
  colon: ':',
  Tab: '\t',
  NewLine: '\n',
  sol: '/',
  bsol: '\\',
  equals: '=',
  grave: '`',
  DiacriticalGrave: '`',
  lpar: '(',
  rpar: ')',
  semi: ';',
  num: '#',
  excl: '!',
  quest: '?',
  period: '.',
  comma: ',',
  nbsp: '\u00a0',
  NonBreakingSpace: '\u00a0',
};

/**
 * Legacy names a renderer decodes with no semicolon, and as a PREFIX of a
 * longer word (`&ltscript` -> `<script`): the subset that yields a markup
 * character or a space. Longest first, so `&amp` wins over nothing shorter.
 */
const LEGACY_PREFIXES = [
  'QUOT',
  'quot',
  'nbsp',
  'AMP',
  'amp',
  'LT',
  'lt',
  'GT',
  'gt',
];

const MAX_NUMERIC_DIGITS = 7;
/**
 * One reference: numeric (decimal or hex, any zero padding, optional
 * semicolon) or named. Digit and name runs are bounded so a single match is
 * O(1); an overlong numeric run is matched whole and rejected.
 */
const REFERENCE =
  /&(?:#([xX])([0-9a-fA-F]{1,64})|#([0-9]{1,64})|([a-zA-Z][a-zA-Z0-9]{0,31}))(;?)/g;

function numeric(digits: string, radix: number): string {
  const stripped = digits.replace(/^0+(?=.)/, '');
  if (stripped.length > MAX_NUMERIC_DIGITS) return '';
  const code = parseInt(stripped, radix);
  if (code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff))
    return '\ufffd';
  return String.fromCodePoint(code);
}

/**
 * What one matched reference decodes to, or null when it is ordinary text
 * (`&name` with no semicolon and no legacy prefix). An unknown `&name;` decodes
 * to nothing (fail closed).
 */
function decoded(
  hex: string | undefined,
  dec: string | undefined,
  name: string | undefined,
  semi: string,
): string | null {
  if (hex !== undefined) return numeric(hex, 16);
  if (dec !== undefined) return numeric(dec, 10);
  const word = name as string;
  if (semi && NAMED[word] !== undefined) return NAMED[word];
  const legacy = LEGACY_PREFIXES.find((p) => word.startsWith(p));
  if (legacy !== undefined)
    return NAMED[legacy] + word.slice(legacy.length) + semi;
  return semi ? '' : null;
}

/** One linear decode pass. */
function decodeOnce(text: string): string {
  return text.replace(
    REFERENCE,
    (
      match: string,
      _x: string | undefined,
      hex: string | undefined,
      dec: string | undefined,
      name: string | undefined,
      semi: string | undefined,
    ) => decoded(hex, dec, name, semi ?? '') ?? match,
  );
}

/** Index of the first reference a decode pass would change, or -1. */
function firstReference(text: string): number {
  REFERENCE.lastIndex = 0;
  let found = REFERENCE.exec(text);
  while (found !== null) {
    const [, , hex, dec, name, semi] = found;
    if (decoded(hex, dec, name, semi) !== null) return found.index;
    found = REFERENCE.exec(text);
  }
  return -1;
}

/**
 * Decode passes before the input is hostile: one per layer of `&amp;`
 * double encoding, which ordinary content never nests past two or three.
 */
const MAX_DECODE_PASSES = 8;

/**
 * Decodes character references to a fixed point, so no layer of encoding
 * (`&amp;#106;`, `&amp;amp;colon;`) hides a character from the analysis that
 * follows. Past the cap the text is cut at the first remaining reference.
 */
export function decodeCharacterReferences(text: string): string {
  let passes = 0;
  while (passes < MAX_DECODE_PASSES && firstReference(text) !== -1) {
    text = decodeOnce(text);
    passes += 1;
  }
  const left = firstReference(text);
  return left === -1 ? text : text.slice(0, left);
}

/**
 * Removes the `&` (with any run of `&` before it) of every reference shape
 * that removal elsewhere joined together, e.g. `&#5<x>8;` -> `&#58;`. Removing
 * the whole run means the character before the gap is never `&`, so this
 * removal cannot itself assemble a new reference.
 */
const REFERENCE_AMPERSAND =
  /(?<!&)&+(?=#[0-9]|#[xX][0-9a-fA-F]|[a-zA-Z][a-zA-Z0-9]{0,31};|amp|AMP|lt|LT|gt|GT|quot|QUOT|nbsp)/g;

export function neutralizeReferences(text: string): string {
  return text.replace(REFERENCE_AMPERSAND, '');
}

/**
 * A `<` an HTML tokenizer would read as markup: start or end tag, comment,
 * doctype or processing instruction. The whole `<` run goes, so the character
 * before the gap is never `<` and no new opener is assembled; matches start
 * only at the start of a run, so the scan is linear.
 */
const TAG_OPENER = /(?<!<)<+(?=[a-zA-Z!/?])/g;

export function removeTagOpeners(text: string): string {
  return text.replace(TAG_OPENER, '');
}

/**
 * Output encoding for in-app text, which every client shows as plain text
 * (portal text nodes, Flutter Text): only the angle brackets the in-app
 * contract has always encoded. By this point no `&` starts a reference and no
 * `<` opens markup (neutralizeReferences, removeTagOpeners), so `&`, `"` and
 * `'` stay as typed: an apostrophe is never shown as `&#39;`.
 */
export function escapeAngleBrackets(text: string): string {
  return text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Output encoding for the HTML sink (the email relay): `&` first, so nothing
 * is re-encoded. Applied exactly once, at that sink's sanitizer call.
 */
export function escapeMarkupText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
