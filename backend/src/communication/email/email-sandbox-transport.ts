/**
 * BPB-API-REPLAY FR-006 / US-56.2 — the sandbox email transport of the email
 * sender abstraction.
 *
 * No live key, no network and no new provider (OWNER-PROVIDER-001: email only;
 * the Resend subprocessor review is pending). A message is "accepted" only in
 * an explicit development/test runtime; anywhere else send() refuses before
 * anything leaves the process. The reference is derived from the idempotency
 * key alone, so a duplicate key yields the same reference (provider-side
 * de-duplication) and a status read in another process can verify it without
 * shared memory. No recipient, subject or body is logged or retained.
 */
import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';
import type { EmailOptions } from './email.service';

export const EMAIL_SANDBOX_REFERENCE_PREFIX = 'sandbox-email-';

export type EmailSandboxStatus = 'CONFIRMED' | 'UNKNOWN';

/** Deterministic sandbox reference for one provider idempotency key. */
export function emailSandboxReference(idempotencyKey: string): string {
  const digest = createHash('sha256')
    .update(`brightpath-email-sandbox-v1\u0000${idempotencyKey}`)
    .digest('hex')
    .slice(0, 32);
  return `${EMAIL_SANDBOX_REFERENCE_PREFIX}${digest}`;
}

/** Minimal structural validation: a message the sandbox would accept. */
export function isSendableEmail(value: unknown): value is EmailOptions {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<EmailOptions>;
  const to = Array.isArray(v.to) ? v.to : [v.to];
  return (
    to.length > 0 &&
    to.every((r) => typeof r === 'string' && r.trim().length > 0) &&
    typeof v.subject === 'string' &&
    v.subject.trim().length > 0 &&
    (typeof v.html === 'string' || typeof v.text === 'string')
  );
}

@Injectable()
export class EmailSandboxTransport {
  private readonly logger = new Logger(EmailSandboxTransport.name);

  /** Accept the message in the sandbox; refuses outside development/test. */
  send(
    options: EmailOptions,
    idempotencyKey: string,
  ): Promise<{ reference: string }> {
    if (!isExplicitDevelopmentOrTest()) {
      return Promise.reject(
        new Error('The sandbox email transport is disabled in this runtime'),
      );
    }
    if (!isSendableEmail(options) || idempotencyKey.trim().length === 0) {
      return Promise.reject(new Error('The email message is not sendable'));
    }
    const recipients = Array.isArray(options.to) ? options.to : [options.to];
    this.logger.log(
      `[SANDBOX] email accepted for ${recipients.length} recipient(s)`,
    );
    return Promise.resolve({
      reference: emailSandboxReference(idempotencyKey),
    });
  }

  /**
   * Status read; never sends. Only a reference this sandbox derived from the
   * same idempotency key is CONFIRMED: anything else stays UNKNOWN.
   */
  status(idempotencyKey: string, reference: string | null): EmailSandboxStatus {
    if (!isExplicitDevelopmentOrTest() || !reference) return 'UNKNOWN';
    return reference === emailSandboxReference(idempotencyKey)
      ? 'CONFIRMED'
      : 'UNKNOWN';
  }
}
