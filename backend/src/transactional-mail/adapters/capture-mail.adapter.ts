import { randomUUID } from 'node:crypto';
import type {
  TransactionalMailMessage,
  TransactionalMailOutcome,
  TransactionalMailPort,
} from '../transactional-mail.port';

/**
 * In-memory capture for tests and isolated local proofs only. The
 * configuration refuses it in production. Captured bodies contain real link
 * tokens, which is exactly why this adapter must never be selectable there and
 * why nothing here ever logs.
 */
export class CaptureMailAdapter implements TransactionalMailPort {
  readonly provider = 'capture' as const;
  readonly enabled = true;
  readonly messages: TransactionalMailMessage[] = [];
  /** Test seam: the next outcomes to return instead of accepting, oldest first. */
  readonly scripted: Array<TransactionalMailOutcome | Error> = [];

  send(message: TransactionalMailMessage): Promise<TransactionalMailOutcome> {
    this.messages.push({ ...message });
    const next = this.scripted.shift();
    if (next instanceof Error) return Promise.reject(next);
    return Promise.resolve(
      next ?? { status: 'SENT', providerMessageId: `capture-${randomUUID()}` },
    );
  }

  reset(): void {
    this.messages.length = 0;
    this.scripted.length = 0;
  }
}

/** The single-use token carried in a captured message's link fragment. */
export function capturedToken(message: TransactionalMailMessage): string {
  const found = /#token=([A-Za-z0-9_.-]+)/.exec(message.text);
  if (!found) throw new Error('Captured message carries no token link');
  return found[1];
}
