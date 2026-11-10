import { createHash } from 'node:crypto';

/**
 * FR-005 / BP-BLUEPRINT-0201: protected and proxy fields are absent from intake
 * unless a competent owner establishes necessity, basis, timing and audience.
 * No such approval exists, so any of these keys (at any depth) is refused with
 * APPLICATION.FIELD.PROTECTED before validation; other unknown keys are
 * refused by the whitelist pipe.
 */
export const PROTECTED_APPLICATION_FIELDS: readonly string[] = [
  'religion',
  'faith',
  'denomination',
  'health',
  'medical',
  'disability',
  'allergies',
  'ethnicity',
  'race',
  'tribe',
  'nationality_of_origin',
  'family_income',
  'household_income',
  'family_finances',
  'parent_occupation',
  'photo',
  'photograph',
  'photo_url',
  'image',
];

const normalizeKey = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, '');
const PROTECTED = new Set(PROTECTED_APPLICATION_FIELDS.map(normalizeKey));

export function findProtectedField(body: unknown, depth = 0): string | null {
  if (depth > 4 || body === null || typeof body !== 'object') return null;
  const entries = Array.isArray(body)
    ? body.map((v, i) => [String(i), v] as const)
    : Object.entries(body as Record<string, unknown>);
  for (const [key, value] of entries) {
    if (!Array.isArray(body) && PROTECTED.has(normalizeKey(key))) return key;
    const nested = findProtectedField(value, depth + 1);
    if (nested) return nested;
  }
  return null;
}

/**
 * Contact digest for duplicate-candidate review inside one school only. A
 * match never merges, links or reveals another application (BP-BLUEPRINT-0195).
 */
export function contactDigest(organizationId: string, email: string): string {
  return createHash('sha256')
    .update(organizationId)
    .update('\u0000')
    .update(email.normalize('NFKC').trim().toLowerCase())
    .digest('hex');
}
