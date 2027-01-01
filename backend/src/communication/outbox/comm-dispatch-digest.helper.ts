import { createHash } from 'node:crypto';

/**
 * features/feature-09 FR-023: names the exact content a sender was shown. The
 * send carries it back, and the writing transaction compares it with what is
 * stored then, so words edited in between are never sent.
 */
export function reviewedDispatchDigest(
  messageRef: string,
  audienceRef: string,
  body: string,
): string {
  return createHash('sha256')
    .update(JSON.stringify([messageRef, audienceRef, body]))
    .digest('hex');
}
