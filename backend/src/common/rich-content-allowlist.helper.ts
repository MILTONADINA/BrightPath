/**
 * Allowlist sanitizer for user-supplied rich content (features/feature-09 FR-025,
 * BP-COMMS-MESSAGE-LIFECYCLE-001). Fail closed: only the tags listed for a
 * surface survive, and they survive bare, with every attribute removed. Any other
 * tag is removed, and its text is kept. Every remaining "<" or ">" becomes an
 * entity, so no unknown fragment can reassemble into a live tag. Bump the
 * version whenever the allowlist or the rules change.
 */
export const RICH_CONTENT_SANITIZER_VERSION = 2;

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

const MAX_RICH_CONTENT_CHARS = 10000;

/** Elements whose content is never displayable text; the whole element goes. */
const DROPPED_WITH_CONTENT =
  /<(script|style|iframe|object|embed|svg|math|noscript|template|textarea|title|head)\b[\s\S]*?<\/\1\s*>/gi;
/** An unterminated dropped element runs to the end of the input. */
const DROPPED_OPEN_TO_END =
  /<(script|style|iframe|object|embed|svg|math|noscript|template|textarea|title|head)\b[\s\S]*$/i;
/** Any opening, closing or self-closing tag. Attributes are matched and discarded. */
const ANY_TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^<>]*)?\/?>/g;
/** Scheme-based URLs that would execute or embed content when rendered. */
const ACTIVE_SCHEMES = /\b(javascript|vbscript|data)\s*:/gi;
/** C0/C1 control characters, except tab and newline. */
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
/** Bidirectional overrides and isolates, used to disguise text direction. */
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g;

export function sanitizeRichContent(
  content: string,
  surface: RichContentSurface,
): string {
  const allowed = ALLOWED_TAGS[surface];
  // Control characters go first, so no input can forge a placeholder below.
  let text = content.replace(CONTROL_CHARS, '').replace(BIDI_CONTROLS, '');
  let previous: string;
  do {
    previous = text;
    text = text.replace(DROPPED_WITH_CONTENT, '');
  } while (text !== previous);
  text = text.replace(DROPPED_OPEN_TO_END, '').replace(ACTIVE_SCHEMES, '');

  // Allowed tags are swapped for placeholders, every other angle bracket is
  // text, then the placeholders are restored as bare tags.
  const kept: string[] = [];
  text = text.replace(ANY_TAG, (_match, close: string, name: string) => {
    const tag = name.toLowerCase();
    if (!allowed.has(tag)) return '';
    kept.push(`<${close}${tag}>`);
    return `\u0001${kept.length - 1}\u0002`;
  });
  text =
    surface === 'sms'
      ? text.replace(/[<>]/g, '')
      : text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  text = text.replace(
    /\u0001(\d+)\u0002/g,
    (_m, index: string) => kept[Number(index)],
  );
  return text.trim().slice(0, MAX_RICH_CONTENT_CHARS);
}
