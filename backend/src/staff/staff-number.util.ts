import { randomBytes } from 'crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * Generate a high-entropy fallback staff number for when the caller supplies
 * none. The legacy `STAFF-${Date.now().slice(-6)}` form was a 10^6 space that
 * repeats every ~16.7 min and collides within a single import batch (multiple
 * rows created in the same millisecond), violating @@unique[tenant_id,
 * staff_number]. Combining a base-36 timestamp with 4 crypto-random alphanum
 * chars makes intra-batch and cross-batch collisions astronomically unlikely.
 */
export function generateStaffNumber(): string {
  const bytes = randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `STAFF-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}
