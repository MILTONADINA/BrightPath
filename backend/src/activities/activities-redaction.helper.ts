/**
 * FR-010 (INV-SEC-004/005): audit facts, logs and error bodies for activity
 * operations must not carry learner names, images or consent free text. Keys
 * are matched case-insensitively at any depth; a matched value is dropped, not
 * masked, so no fragment of it can be recovered from the audit row.
 */
const PROTECTED_KEYS = new Set([
  'name',
  'first_name',
  'last_name',
  'full_name',
  'learner_name',
  'student_name',
  'display_name',
  'photo',
  'photos',
  'image',
  'images',
  'image_url',
  'media_url',
  'signed_url',
  'consent_text',
  'consent_note',
  'notes',
  'observations',
  'free_text',
]);

export function redactActivityAuditChanges(
  value: unknown,
): Record<string, unknown> | undefined {
  if (value === undefined || value === null) return undefined;
  const redacted = redactValue(value);
  return typeof redacted === 'object' &&
    redacted !== null &&
    !Array.isArray(redacted)
    ? (redacted as Record<string, unknown>)
    : undefined;
}

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactValue);
  if (value === null || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    if (PROTECTED_KEYS.has(key.toLowerCase())) continue;
    out[key] = redactValue(inner);
  }
  return out;
}
