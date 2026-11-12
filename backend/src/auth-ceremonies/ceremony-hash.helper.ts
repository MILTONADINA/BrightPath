import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Keyed hashes for ceremony artifacts and budget keys. Tokens, mailboxes and
 * source addresses are never stored in clear (FR-002, FR-012, BP-BLUEPRINT-0151):
 * only an HMAC under the configured key, domain-separated by label.
 */
export function keyedHash(key: Buffer, label: string, value: string): string {
  return createHmac('sha256', key)
    .update(label)
    .update('\u0000')
    .update(value)
    .digest('base64url');
}

/** 256-bit single-use ceremony token, URL-safe. Shown to the mailbox only. */
export function newCeremonyToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Mailbox normalization for keyed lookup only. Never used to link or merge
 * identities (BP-BLUEPRINT-0453): equality of a normalized mailbox is not
 * evidence that two provider subjects are one person.
 */
export function normalizeMailbox(email: string): string {
  return email.normalize('NFKC').trim().toLowerCase();
}

export function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
