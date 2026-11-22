/**
 * ESE slice C delivery for the onboarding verification code.
 *
 * The code is minted in the same request that sends it and only a keyed digest
 * is persisted (INV-SEC-062), so the caller holds it in process for exactly the
 * delivery call — "render while the secret is held and fail closed on loss" —
 * and releases it as soon as the send returned. The send is authorised by the
 * durable challenge id: the ONBOARDING_VERIFICATION_CODE resolver reloads that
 * row, re-derives the account mailbox from its identifier and renders the same
 * body from the one shared template.
 */
import type {
  EmailService,
  EmailResult,
} from '../communication/email/email.service';
import type { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import {
  ONBOARDING_VERIFICATION_CODE_TEMPLATE,
  onboardingVerificationMailbox,
} from '../communication/email/system-email/resolvers/onboarding-verification-code.template';
import { EMAIL_EFFECT_ERRORS } from '../communication/email/email-effect-delivery.helper';

/** Hold the minted code for exactly this delivery call, then release it. */
export async function sendOnboardingVerificationCode(
  emailService: EmailService,
  custody: SystemEmailCodeCustody,
  email: string,
  challengeId: string,
  code: string,
): Promise<EmailResult> {
  const message = ONBOARDING_VERIFICATION_CODE_TEMPLATE.render(code);
  try {
    custody.hold(challengeId, code);
  } catch {
    // A challenge id that cannot anchor custody (or a full holder) sends
    // nothing; the caller reports a definite non-delivery.
    return { success: false, error: EMAIL_EFFECT_ERRORS.denied };
  }
  try {
    return await emailService.sendEmail(
      {
        to: onboardingVerificationMailbox(email),
        subject: message.subject,
        html: message.html,
        text: message.text,
      },
      {
        kind: 'system',
        purpose: 'ONBOARDING_VERIFICATION_CODE',
        issuanceId: challengeId,
      },
    );
  } finally {
    custody.release(challengeId);
  }
}
