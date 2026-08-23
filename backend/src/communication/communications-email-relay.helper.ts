import { ServiceUnavailableException } from '@nestjs/common';
import { SendEmailDto } from './dto/communications.dto';
import { EmailService } from './email/email.service';

/**
 * Keep the controller's provider response honest: a failed relay must become
 * 503, not the fabricated HTTP 200 success that strands the sender.
 *
 * INV-SEC-005: the failure `code` must be one of OUR stable machine codes, not
 * the provider's error string. `result.error` is provider text — Resend's SDK
 * message (email-retry.util) or any thrown error's `.message`
 * (email-sender.service) — and the global filter is contractually required to
 * copy a supplied `code` VERBATIM into the response envelope. Putting the raw
 * string there echoed provider internals (API-key state, account/domain
 * identifiers, rate-limit detail) to the caller, and the production redaction
 * never fires because it is scoped to 500s. The provider text is already logged
 * server-side by the sender, which is where it belongs.
 */

/** Codes this platform mints and clients may branch on. */
const STABLE_EMAIL_FAILURE_CODES: ReadonlySet<string> = new Set([
  'EMAIL_NOT_CONFIGURED',
  'EMAIL_PROVIDER_MISSING_MESSAGE_ID',
]);

/** Fallback for any provider-authored failure text. */
export const EMAIL_SEND_FAILED = 'EMAIL_SEND_FAILED';

export function emailFailureCode(providerError?: string): string {
  const code = providerError?.trim();
  return code && STABLE_EMAIL_FAILURE_CODES.has(code)
    ? code
    : EMAIL_SEND_FAILED;
}

export async function relayCommunicationEmail(
  email: EmailService,
  dto: SendEmailDto,
) {
  const result = await email.sendEmail({
    to: dto.to,
    subject: dto.subject,
    html: dto.htmlContent,
    text: dto.textContent,
    cc: dto.cc,
    bcc: dto.bcc,
    replyTo: dto.replyTo,
  });
  if (!result.success) {
    throw new ServiceUnavailableException({
      code: emailFailureCode(result.error),
      message: 'The email could not be sent. Please try again shortly.',
    });
  }
  return { success: true, messageId: result.messageId };
}
