/**
 * ESE slice C delivery for the pre-tenant signup verification code.
 *
 * The code is minted in the same request that sends it, so it is never
 * persisted in a recoverable form (INV-SEC-062 keeps a keyed digest only). The
 * caller therefore holds it in process for exactly the delivery call — "render
 * while the secret is held and fail closed on loss" — and releases it as soon
 * as the send returned. The send is authorised by the durable challenge id: the
 * SIGNUP_VERIFICATION_CODE resolver reloads that row, re-derives the mailbox and
 * renders the same body from the one shared template, so this file's options
 * are only the compatibility copy the boundary compares against its envelope.
 */
import type {
  EmailService,
  EmailResult,
} from '../communication/email/email.service';
import type { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import {
  SIGNUP_VERIFICATION_CODE_TEMPLATE,
  signupVerificationMailbox,
} from '../communication/email/system-email/resolvers/signup-verification-code.template';
import { EMAIL_EFFECT_ERRORS } from '../communication/email/email-effect-delivery.helper';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';
import type { PrismaService } from '../prisma/prisma.service';
import {
  emailVerificationIdentifier,
  mintVerificationChallenge,
  type GenerateCodeResult,
  type MintedVerificationChallenge,
} from './auth-verification-challenge.helper';

/**
 * SECURITY: the code is a shared secret that gates email ownership — it travels
 * out-of-band (the email), NEVER in the API response, or any caller could
 * "verify" an address they don't control. It is echoed only in an explicit
 * development/test runtime.
 */
const ECHO_CODE = isExplicitDevelopmentOrTest();

/** The only result a code send may report when nothing was initiated. */
export const VERIFICATION_CODE_DELIVERY_FAILED: GenerateCodeResult =
  Object.freeze({
    success: false,
    error: 'delivery_unavailable',
    message: 'Verification code could not be sent',
  });

/** The one accepted-response shape; the code is echoed only in dev/test. */
export function verificationCodeAccepted(
  minted: MintedVerificationChallenge,
  message: string,
): GenerateCodeResult {
  return {
    success: true,
    challengeId: minted.challengeId,
    message,
    ...(ECHO_CODE ? { code: minted.code } : {}),
  };
}

/** Hold the minted code for exactly this delivery call, then release it. */
export async function sendVerificationCode(
  emailService: EmailService,
  custody: SystemEmailCodeCustody,
  email: string,
  challengeId: string,
  code: string,
): Promise<EmailResult> {
  const message = SIGNUP_VERIFICATION_CODE_TEMPLATE.render(code);
  try {
    custody.hold(challengeId, code);
  } catch {
    // A challenge id that cannot anchor custody (or a full holder) sends
    // nothing; the caller reports a definite non-delivery instead of a 500.
    return { success: false, error: EMAIL_EFFECT_ERRORS.denied };
  }
  try {
    return await emailService.sendEmail(
      {
        to: signupVerificationMailbox(email),
        subject: message.subject,
        html: message.html,
        text: message.text,
      },
      {
        kind: 'system',
        purpose: 'SIGNUP_VERIFICATION_CODE',
        issuanceId: challengeId,
      },
    );
  } finally {
    custody.release(challengeId);
  }
}

/**
 * Mint one challenge, hold its code for exactly the delivery call and send it
 * under the challenge id. Null means nothing was initiated, so the caller must
 * never report a code as sent.
 */
export async function issueVerificationCode(
  prisma: PrismaService,
  emailService: EmailService,
  custody: SystemEmailCodeCustody,
  email: string,
  expiryMs: number,
): Promise<MintedVerificationChallenge | null> {
  const minted = await mintVerificationChallenge(
    prisma,
    emailVerificationIdentifier(email),
    expiryMs,
  );
  const delivery = await sendVerificationCode(
    emailService,
    custody,
    email,
    minted.challengeId,
    minted.code,
  );
  return delivery.success ? minted : null;
}
