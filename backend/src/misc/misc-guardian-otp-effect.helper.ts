/**
 * Slice D of EMAIL-SYSTEM-EFFECT: guardian OTP email is TENANT work, so every
 * email effect carries a full EmailEffectContext (tenant, school, initiating
 * actor and a durable intent) derived from the persisted parent-verification
 * issuance — never minted inside sendEmail.
 *
 * The durable generation is the `updated_at` stamp the caller writes onto the
 * parent-verification row with the code. A transport retry of the same
 * generation reuses the intent; an explicit resend stamps a new generation and
 * therefore a new, separately budgeted intent.
 */
import { createHash } from 'crypto';
import type { EmailEffectContext } from '../communication/email/email-effect-delivery.helper';
import { EMAIL_EFFECT_ERRORS } from '../communication/email/email-effect-delivery.helper';
import type { EmailResult } from '../communication/email/email.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Server-owned facts of exactly one guardian OTP issuance generation. */
export interface GuardianOtpIssuance {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly actorId: string;
  readonly parentProfileId: string;
  readonly studentId: string;
  /** The persisted parent_verifications row anchoring this generation. */
  readonly verificationId: string;
  /** The generation stamp persisted on that row (its updated_at). */
  readonly issuedAt: Date;
}

export type GuardianOtpDeliveryOutcome =
  'delivered' | 'indeterminate' | 'not-delivered';

/**
 * Deterministic RFC-4122-shaped intent id for one issuance generation. The
 * persisted row id and generation stamp (not Date.now inside the send) make a
 * replay of this generation land on the same effect reservation.
 */
export function guardianOtpIntentId(issuance: GuardianOtpIssuance): string {
  const hex = createHash('sha256')
    .update(
      JSON.stringify([
        'brightpath-guardian-otp-effect-v1',
        issuance.tenantId,
        issuance.verificationId,
        issuance.issuedAt.toISOString(),
      ]),
    )
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function issuanceIsComplete(issuance: GuardianOtpIssuance): boolean {
  return (
    [issuance.tenantId, issuance.organizationId, issuance.actorId].every(
      (value) => typeof value === 'string' && UUID.test(value),
    ) &&
    typeof issuance.verificationId === 'string' &&
    UUID.test(issuance.verificationId) &&
    issuance.issuedAt instanceof Date &&
    !Number.isNaN(issuance.issuedAt.getTime())
  );
}

/**
 * The tenant effect context for this issuance, or null when any scope fact is
 * missing/malformed. Null means the caller must refuse BEFORE provider I/O.
 */
export function guardianOtpEmailEffect(
  issuance: GuardianOtpIssuance,
): EmailEffectContext | null {
  if (!issuanceIsComplete(issuance)) return null;
  return {
    scope: {
      tenantId: issuance.tenantId,
      organizationId: issuance.organizationId,
      actorId: issuance.actorId,
    },
    intentId: guardianOtpIntentId(issuance),
  };
}

/**
 * An INDETERMINATE outcome may have reached the guardian; a denied/invalid
 * context did not. Only the latter may invalidate the current credential.
 */
export function classifyGuardianOtpEmailResult(
  result: EmailResult,
): GuardianOtpDeliveryOutcome {
  if (result.success) return 'delivered';
  if (
    result.effectState === 'INDETERMINATE' ||
    result.error === EMAIL_EFFECT_ERRORS.indeterminate
  ) {
    return 'indeterminate';
  }
  return 'not-delivered';
}
