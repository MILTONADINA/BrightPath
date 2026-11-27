/**
 * Feature 40 FR-016 (BP-UX-PLAIN-CONTENT-001): names, addresses, family
 * labels, blame-free copy and emergency text facts.
 *
 * - A single-part name is valid (no mandatory family name). Bound: 100
 *   characters, the existing DTO bound. Lists truncate with an accessible
 *   full name.
 * - Addresses are free-form lines; no postcode, street number or Western
 *   ordering is required.
 * - Family labels (e.g. "Guardian", "Aunt", "Grandmother") are configurable
 *   data, validated only for shape.
 * - Error copy must not blame the user.
 * - Emergency text may only state facts supplied from the record (template
 *   placeholders); it must not insert safety assertions of its own.
 */

export const UX_NAME_MAX_LENGTH = 100;
export const UX_FAMILY_LABEL_MAX_LENGTH = 40;
export const UX_ADDRESS_MAX_LINES = 6;
export const UX_ADDRESS_LINE_MAX_LENGTH = 120;

export type UxContentVerdict = { ok: true } | { ok: false; reason: string };

const CONTROL = /[\u0000-\u001f\u007f]/;

/** A person's display name: one part or many, any script. */
export function validatePersonName(name: string): UxContentVerdict {
  if (typeof name !== 'string') return { ok: false, reason: 'not_text' };
  const n = name.normalize('NFC').trim();
  if (n.length === 0) return { ok: false, reason: 'empty' };
  if (n.length > UX_NAME_MAX_LENGTH) return { ok: false, reason: 'too_long' };
  if (CONTROL.test(n)) return { ok: false, reason: 'control_character' };
  return { ok: true };
}

/** Name parts where only one part is required (given OR family). */
export function validateNameParts(parts: {
  given_name?: string | null;
  family_name?: string | null;
}): UxContentVerdict {
  const present = [parts.given_name, parts.family_name].filter(
    (p): p is string => typeof p === 'string' && p.trim() !== '',
  );
  if (present.length === 0) return { ok: false, reason: 'empty' };
  for (const p of present) {
    const v = validatePersonName(p);
    if (!v.ok) return v;
  }
  return { ok: true };
}

export function validateAddressLines(
  lines: readonly string[],
): UxContentVerdict {
  if (!Array.isArray(lines) || lines.length === 0)
    return { ok: false, reason: 'empty' };
  if (lines.length > UX_ADDRESS_MAX_LINES)
    return { ok: false, reason: 'too_many_lines' };
  for (const l of lines) {
    if (typeof l !== 'string' || l.trim() === '')
      return { ok: false, reason: 'empty_line' };
    if (l.length > UX_ADDRESS_LINE_MAX_LENGTH)
      return { ok: false, reason: 'line_too_long' };
    if (CONTROL.test(l)) return { ok: false, reason: 'control_character' };
  }
  return { ok: true };
}

export function validateFamilyLabel(label: string): UxContentVerdict {
  if (typeof label !== 'string' || label.trim() === '')
    return { ok: false, reason: 'empty' };
  if (label.length > UX_FAMILY_LABEL_MAX_LENGTH)
    return { ok: false, reason: 'too_long' };
  if (CONTROL.test(label)) return { ok: false, reason: 'control_character' };
  return { ok: true };
}

/** Truncate for a dense list; the full name stays the accessible name. */
export function listDisplayName(
  name: string,
  max = 32,
): { display: string; accessible_name: string } {
  const chars = Array.from(name);
  const display =
    chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : name;
  return { display, accessible_name: name };
}

const BLAME_PATTERNS: readonly RegExp[] = [
  /\byou (failed|forgot|made (a|an) (error|mistake)|did not|didn't)\b/i,
  /\byou entered (an? )?(invalid|wrong|incorrect|bad)\b/i,
  /\b(invalid|illegal|bad) input\b/i,
  /\buser error\b/i,
  /\byour fault\b/i,
];

export function isBlameFree(copy: string): boolean {
  return !BLAME_PATTERNS.some((p) => p.test(copy));
}

/** Safety assertions emergency text must never invent. */
const UNSUPPORTED_SAFETY_FACTS: readonly RegExp[] = [
  /\b(is|are) (safe|unharmed|fine|okay|ok|not injured)\b/i,
  /\ball clear\b/i,
  /\bno (one|injur(y|ies)) (was|were)? ?(hurt|injured|reported)?\b/i,
  /\bno need to (worry|come|call)\b/i,
];

const PLACEHOLDER = /\{([a-z_][a-z0-9_]*)\}/gi;

/**
 * Emergency templates may only state facts that arrive as placeholders bound
 * to record fields in `allowedFacts`; literal safety assertions are refused.
 */
export function emergencyTemplateVerdict(
  template: string,
  allowedFacts: readonly string[],
): UxContentVerdict {
  const literal = template.replace(PLACEHOLDER, '');
  if (UNSUPPORTED_SAFETY_FACTS.some((p) => p.test(literal))) {
    return { ok: false, reason: 'unsupported_safety_fact' };
  }
  for (const m of template.matchAll(PLACEHOLDER)) {
    if (!allowedFacts.includes(m[1]))
      return { ok: false, reason: `unknown_fact:${m[1]}` };
  }
  if (!isBlameFree(literal)) return { ok: false, reason: 'blame' };
  return { ok: true };
}
