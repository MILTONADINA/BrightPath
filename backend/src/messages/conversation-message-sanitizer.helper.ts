/**
 * Sanitizer for retained direct-message history (features/feature-09 FR-006,
 * BP-COMMS-MESSAGE-LIFECYCLE-001). Superseded message content is stored only in
 * this sanitized form, so hostile markup in an edited or retracted message
 * cannot be replayed from the history view. Bump the version whenever the rules
 * change; each stored version records the rule set that produced it.
 */
export const CONVERSATION_MESSAGE_SANITIZER_VERSION = 1;

const MAX_HISTORY_CHARS = 10000;

/** Element bodies that are never displayable text. */
const BLOCK_ELEMENTS =
  /<(script|style|iframe|object|embed|svg|math)\b[\s\S]*?<\/\1\s*>/gi;
/** Any remaining tag, including unterminated ones. */
const TAGS = /<\/?[a-z!?][^>]*>?/gi;
/** Scheme-based URLs that would execute or embed content when rendered. */
const ACTIVE_SCHEMES = /\b(javascript|vbscript|data)\s*:/gi;
/** C0/C1 control characters, except tab and newline. */
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
/** Bidirectional overrides and isolates, used to disguise text direction. */
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g;

/**
 * Removes active markup and returns plain, displayable text. Repeats until
 * stable so nested fragments such as "<scr<script>x</script>ipt>" cannot
 * reassemble into a live tag.
 */
export function sanitizeMessageForHistory(content: string): string {
  let text = content;
  let previous: string;
  do {
    previous = text;
    text = text
      .replace(BLOCK_ELEMENTS, ' ')
      .replace(TAGS, ' ')
      .replace(ACTIVE_SCHEMES, '');
  } while (text !== previous);
  return text
    .replace(CONTROL_CHARS, '')
    .replace(BIDI_CONTROLS, '')
    .trim()
    .slice(0, MAX_HISTORY_CHARS);
}
