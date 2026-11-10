import { createHash, randomBytes } from 'crypto';

/**
 * FR-019 (BP-BLUEPRINT-0588-001): the retrieval capability token and the e-mail notice.
 * The token is 256 random bits, returned once to the minting user and stored only as its
 * SHA-256. The notice names the portal retrieval and the expiry; it never carries the
 * token, the bytes or a digest, so no transcript is sent as an attachment.
 */

export const CAPABILITY_TTL_MS = 5 * 60 * 1000;

export function newCapabilityToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashCapability(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function retrievalEmailNotice(input: {
  issuerId: string;
  issuanceNo: number;
  retrievalExpiresAt: Date;
}) {
  return {
    subject: 'A transcript is ready to retrieve',
    body:
      `A transcript from ${input.issuerId} (issuance ${input.issuanceNo}) is ready. ` +
      `Sign in to BrightPath to retrieve it before ${input.retrievalExpiresAt.toISOString()}. ` +
      'No transcript is attached to this message.',
  };
}
