import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { sanitizeRichContent } from '../common/rich-content-allowlist.helper';
import { SendEmailDto } from './dto/communications.dto';
import { EmailService } from './email/email.service';
import {
  EMAIL_PREVIEW_SENSITIVE_DETAIL,
  emailPreviewText,
  findSensitivePreviewCategories,
} from './communication-preview-minimisation.helper';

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
  recipientEmail: string,
  dto: SendEmailDto,
) {
  // BP-COMMS-EMAIL-DISCLOSURE-001 (FR-002): refuse before any provider effect
  // when the forwardable preview carries sensitive school detail. The refusal
  // names the category only, never the matched text.
  const categories = findSensitivePreviewCategories(emailPreviewText(dto));
  if (categories.length > 0) {
    throw new BadRequestException({
      code: EMAIL_PREVIEW_SENSITIVE_DETAIL,
      message:
        'The email preview contains sensitive detail. Rewrite the subject and opening text without it.',
      categories,
    });
  }
  const result = await email.sendEmail({
    to: recipientEmail,
    subject: dto.subject,
    html: sanitizeRichContent(dto.htmlContent, 'email'),
    text: dto.textContent,
  });
  if (!result.success) {
    throw new ServiceUnavailableException({
      code: emailFailureCode(result.error),
      message: 'The email could not be sent. Please try again shortly.',
    });
  }
  return { success: true, messageId: result.messageId };
}
