import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { validatedSecret } from '../config/validated-secrets';
import { relationshipRequestDigest } from './learner-relationship-write.helper';

/**
 * US-21.4 / FR-027 contact-change secrets. Nothing readable is stored:
 * - the new contact is stored only as a keyed digest bound to its channel, so
 *   the table holds no plaintext contact and the digest is never a lookup or
 *   identity key (FR-010): it is compared only against the SAME change row;
 * - each single-use code is stored only as a keyed digest bound to the change
 *   id and the leg (old/new), so a code for one leg or change never proves
 *   another.
 */
export type ContactChannel = 'email' | 'phone';
export type ContactProofLeg = 'old' | 'new';

const CONTACT_NAMESPACE = 'identity-contact-change-contact:v1';
const CODE_NAMESPACE = 'identity-contact-change-code:v1';
/** Code space: six decimal digits (format, not a ceremony lifetime or budget). */
const CODE_SPACE = 1_000_000;
const CODE_DIGITS = 6;

function key(): string {
  try {
    return validatedSecret('ENCRYPTION_KEY');
  } catch {
    throw new Error('Contact change key is unavailable');
  }
}

/** Email: trim and lower-case. Phone: keep `+` and digits only. */
export function normaliseContact(
  channel: ContactChannel,
  contact: string,
): string {
  const trimmed = contact.trim();
  if (channel === 'email') return trimmed.toLowerCase();
  return trimmed.replace(/[^+0-9]/g, '');
}

export function digestContact(
  channel: ContactChannel,
  contact: string,
): string {
  return createHmac('sha256', key())
    .update(CONTACT_NAMESPACE)
    .update('\0')
    .update(channel)
    .update('\0')
    .update(normaliseContact(channel, contact), 'utf8')
    .digest('hex');
}

export function issueContactCode(): string {
  return String(randomInt(0, CODE_SPACE)).padStart(CODE_DIGITS, '0');
}

export function hashContactCode(
  changeId: string,
  leg: ContactProofLeg,
  code: string,
): string {
  return createHmac('sha256', key())
    .update(CODE_NAMESPACE)
    .update('\0')
    .update(changeId)
    .update('\0')
    .update(leg)
    .update('\0')
    .update(code.trim(), 'utf8')
    .digest('hex');
}

/** Constant-time comparison of two hex digests; null never matches. */
export function digestsEqual(
  expected: string | null,
  presented: string,
): boolean {
  if (!expected) return false;
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(presented, 'hex');
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

/** ZERO_OR_ONE request digest: channel, new-contact digest and route only. */
export function contactChangeRequestDigest(
  principalId: string,
  content: {
    channel: ContactChannel;
    new_contact_digest: string;
    old_channel_lost: boolean;
  },
): string {
  return relationshipRequestDigest(
    'contact.change.start',
    principalId,
    content,
  );
}
