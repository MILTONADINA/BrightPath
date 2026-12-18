import {
  decodeCharacterReferences,
  escapeAngleBrackets,
  escapeMarkupText,
  neutralizeReferences,
  removeTagOpeners,
} from './rich-content-entities.helper';

/**
 * Allowlist sanitizer for user-supplied rich content (features/feature-09 FR-025,
 * BP-COMMS-MESSAGE-LIFECYCLE-001). Fail closed: only the tags listed for a
 * surface survive, and they survive bare, with every attribute removed. Any other
 * tag is removed, and its text is kept. Character references are decoded
 * before any analysis (SEC-132, INV-SEC-271), so an encoded scheme or tag is
 * seen as what a renderer would make of it. Output is encoded exactly once,
 * for its sink: email (the only HTML sink) turns every remaining "&", "<", ">"
 * and quote into an entity; in-app text, shown as plain text, encodes only "<"
 * and ">", and keeps "&" and quotes as typed, because no "&" left in it starts
 * a reference; SMS is plain text. No fragment can reassemble into a live tag,
 * reference or scheme, even after a renderer decodes the output once or twice.
 * Bump the version whenever the allowlist or the rules change.
 */
export const RICH_CONTENT_SANITIZER_VERSION = 5;

export type RichContentSurface = 'in_app' | 'email' | 'sms';

const FORMATTING_TAGS: ReadonlySet<string> = new Set([
  'b',
  'strong',
  'i',
  'em',
  'br',
  'p',
  'ul',
  'ol',
  'li',
]);

/** Plain text only: SMS carries no markup. */
const ALLOWED_TAGS: Record<RichContentSurface, ReadonlySet<string>> = {
  in_app: FORMATTING_TAGS,
  email: FORMATTING_TAGS,
  sms: new Set<string>(),
};

/** Encoded exactly once, for the sink that shows the surface. */
const OUTPUT_ENCODING: Record<RichContentSurface, (text: string) => string> = {
  in_app: escapeAngleBrackets,
  email: escapeMarkupText,
  sms: (text) => text,
};

const MAX_RICH_CONTENT_CHARS = 10000;

/** Elements whose content is never displayable text; the whole element goes. */
const DROPPED_ELEMENTS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'noscript',
  'template',
  'textarea',
  'title',
  'head',
] as const;
const DROPPED_OPEN = new RegExp(`<(${DROPPED_ELEMENTS.join('|')})\\b`, 'gi');
const DROPPED_CLOSE: ReadonlyMap<string, RegExp> = new Map(
  DROPPED_ELEMENTS.map((name) => [name, new RegExp(`<\\/${name}\\s*>`, 'gi')]),
);
/**
 * Removal passes before the input is treated as hostile. Each pass can only
 * expose a new element by joining text around a removed one, so ordinary
 * content settles in one or two; past the cap the open-to-end rule below cuts
 * everything from the first dropped-element tag (deny by default).
 */
const MAX_DROP_PASSES = 32;
/** An unterminated dropped element runs to the end of the input. */
const DROPPED_OPEN_TO_END =
  /<(script|style|iframe|object|embed|svg|math|noscript|template|textarea|title|head)\b[\s\S]*$/i;
/** Any opening, closing or self-closing tag. Attributes are matched and discarded. */
const ANY_TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^<>]*)?\/?>/g;
/**
 * Scheme-based URLs that would execute or embed content when rendered. Not
 * preceded by a letter: a letter makes a longer, inert word (`xdata:`), while a
 * digit or underscore must not hide a scheme the way `\b` would (`0javascript:`). Removed to a fixed point, before and after tags and brackets are
 * handled, so text joined by a removed tag or bracket cannot reassemble one.
 */
const SCHEME_WORDS = ['javascript', 'vbscript', 'data'];
/**
 * A URL parser removes tab, LF and CR anywhere in a URL (WHATWG URL), so
 * "java<TAB>script:" is still active in an href; the pattern allows them
 * between letters.
 */
const SCHEME_PATTERN = `(?<![a-z])(${SCHEME_WORDS.map((w) =>
  w.split('').join('[\\t\\n\\r]*'),
).join('|')})\\s*:`;
const ACTIVE_SCHEMES = new RegExp(SCHEME_PATTERN, 'gi');

/**
 * Scheme removal is bounded like MAX_DROP_PASSES (CWE-1333/407): each pass is
 * linear, and ordinary text settles in one or two. Input that still carries a
 * scheme after the cap is hostile; it fails closed by cutting everything from
 * the first remaining scheme, so no active scheme is ever returned.
 */
const MAX_SCHEME_PASSES = 32;
const FIRST_ACTIVE_SCHEME = new RegExp(SCHEME_PATTERN, 'i');

function removeActiveSchemes(text: string): string {
  let previous: string;
  let passes = 0;
  do {
    previous = text;
    text = text.replace(ACTIVE_SCHEMES, '');
    passes += 1;
  } while (text !== previous && passes < MAX_SCHEME_PASSES);
  const left = FIRST_ACTIVE_SCHEME.exec(text);
  return left ? text.slice(0, left.index) : text;
}
/**
 * Removal joins the text around what it removed, which can assemble a
 * reference (`&#5<x>8;`), a tag opener (`<&x;b`) or a scheme. The three
 * linear removals run together to a fixed point, bounded like the passes
 * above; input still unsettled after the cap is cut where it first changes.
 */
const MAX_JOIN_PASSES = 32;

function settleOnce(text: string, sms: boolean): string {
  const opened = removeTagOpeners(neutralizeReferences(text));
  // SMS drops every bracket, so that removal joins text too.
  return removeActiveSchemes(sms ? opened.replace(/[<>]/g, '') : opened);
}

function settleJoins(text: string, sms: boolean): string {
  let previous: string;
  let passes = 0;
  do {
    previous = text;
    text = settleOnce(text, sms);
    passes += 1;
  } while (text !== previous && passes < MAX_JOIN_PASSES);
  const next = settleOnce(text, sms);
  if (next === text) return text;
  let at = 0;
  while (text[at] === next[at]) at += 1;
  return text.slice(0, at);
}

function stripControls(text: string): string {
  return text.replace(CONTROL_CHARS, '').replace(BIDI_CONTROLS, '');
}

/** C0/C1 control characters, except tab and newline. */
const CONTROL_CHARS = /(?![\t\n\r])\p{Cc}/gu;
/** Bidirectional overrides and isolates, used to disguise text direction. */
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g;

/**
 * One pass of `text.replace(/<(script|...)\b[\s\S]*?<\/\1\s*>/gi, '')` in
 * linear time (SEC-F19, CWE-1333). That lazy pattern rescans to the end of the
 * input for every opening tag that has no closing tag, which is quadratic.
 * Here each opening tag is paired with the first closing tag of the same name
 * after it, found by a per-name forward cursor, so no character is rescanned:
 * a remembered closing tag is reused while it is still ahead, and "none left"
 * holds for every later opening tag of that name.
 */
export function removeDroppedElements(text: string): string {
  const nextClose = new Map<string, { at: number; end: number }>();
  let out = '';
  let kept = 0;
  DROPPED_OPEN.lastIndex = 0;
  let open = DROPPED_OPEN.exec(text);
  while (open !== null) {
    const name = open[1].toLowerCase();
    const contentStart = DROPPED_OPEN.lastIndex;
    let close = nextClose.get(name);
    if (close === undefined || (close.at !== -1 && close.at < contentStart)) {
      const pattern = DROPPED_CLOSE.get(name) as RegExp;
      pattern.lastIndex = contentStart;
      const found = pattern.exec(text);
      close = found
        ? { at: found.index, end: pattern.lastIndex }
        : { at: -1, end: -1 };
      nextClose.set(name, close);
    }
    if (close.at === -1) {
      DROPPED_OPEN.lastIndex = open.index + 1;
    } else {
      out += text.slice(kept, open.index);
      kept = close.end;
      DROPPED_OPEN.lastIndex = close.end;
    }
    open = DROPPED_OPEN.exec(text);
  }
  return out + text.slice(kept);
}

export function sanitizeRichContent(
  content: string,
  surface: RichContentSurface,
): string {
  const clean = sanitizeAllowlisted(content, surface);
  if (clean.length <= MAX_RICH_CONTENT_CHARS) return clean;
  // A cut must not leave half a bare tag ("<b") or half an entity ("&lt",
  // "&#3").
  return clean
    .slice(0, MAX_RICH_CONTENT_CHARS)
    .replace(/<[^>]*$/, '')
    .replace(/&#?[a-z0-9]*$/i, '');
}

/**
 * Stored communication rich content (announcements, compose drafts, templates,
 * legacy messages): the in-app allowlist under the same rules and version, but
 * never truncated. The request DTO bounds the input, so a long body is stored
 * whole and sanitized rather than silently cut.
 */
export function sanitizeStoredRichContent(content: string): string {
  return sanitizeAllowlisted(content, 'in_app');
}

function sanitizeAllowlisted(
  content: string,
  surface: RichContentSurface,
): string {
  const allowed = ALLOWED_TAGS[surface];
  // References are decoded first, and control characters removed after it as
  // well as before it, so no input (`&#1;`) can forge a placeholder below.
  let text = stripControls(decodeCharacterReferences(stripControls(content)));
  let previous: string;
  let passes = 0;
  do {
    previous = text;
    text = removeDroppedElements(text);
    passes += 1;
  } while (text !== previous && passes < MAX_DROP_PASSES);
  text = removeActiveSchemes(text.replace(DROPPED_OPEN_TO_END, ''));

  // Allowed tags are swapped for placeholders, every other angle bracket is
  // text, then the placeholders are restored as bare tags.
  const kept: string[] = [];
  text = text.replace(ANY_TAG, (_match, close: string, name: string) => {
    const tag = name.toLowerCase();
    if (!allowed.has(tag)) return '';
    kept.push(`<${close}${tag}>`);
    return `\u0001${kept.length - 1}\u0002`;
  });
  text = settleJoins(text, surface === 'sms');
  text = OUTPUT_ENCODING[surface](text);
  text = text.replace(
    /\cA(\d+)\cB/g,
    (_m, index: string) => kept[Number(index)],
  );
  // A fail-closed cut may split a placeholder; no half of one is returned.
  return stripControls(text).trim();
}
