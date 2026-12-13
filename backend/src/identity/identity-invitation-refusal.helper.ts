import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-026 / FR-019 / US-21.3: every refusal an invitee or unauthenticated
 * caller can observe answers the same status, body shape and registered
 * public code. The reason class exists only in the internal, redacted audit
 * label (`identity.invitation.refused:<reason>`), never in the response.
 */

export const INVITATION_REFUSAL_REASONS = [
  'expired',
  'revoked',
  'consumed',
  'replayed',
  'wrong_subject',
  'unconfirmed_contact',
  'wrong_tenant',
  'inviter_narrowed',
  'unknown_token',
] as const;
export type InvitationRefusalReason =
  (typeof INVITATION_REFUSAL_REASONS)[number];

// Setup's opaque success is an audit outcome, not an invitee refusal reason.
const INVITATION_AUDIT_REASONS = [
  ...INVITATION_REFUSAL_REASONS,
  'existing_subject_not_bound',
] as const;
type InvitationAuditReason = (typeof INVITATION_AUDIT_REASONS)[number];

const refusalLogger = new Logger('IdentityInvitationRefusal');

/** The one public message; it never names a reason, email or tenant. */
export const INVITATION_REFUSAL_MESSAGE =
  'This invitation cannot be used. Ask the person who invited you for a new one.';

/** Build the single generic refusal. The reason is deliberately ignored here. */
export function genericInvitationRefusal(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_INVITATION_REFUSED,
    INVITATION_REFUSAL_MESSAGE,
  );
}

/** The redacted internal audit label: reason class only, no identifiers. */
export function invitationRefusalAuditLabel(
  reason: InvitationAuditReason,
): string {
  if (!INVITATION_AUDIT_REASONS.includes(reason)) {
    return 'identity.invitation.refused:unknown_token';
  }
  return `identity.invitation.refused:${reason}`;
}

/** Narrow writer so tests and transactions share one surface. */
export interface InvitationRefusalAuditWriter {
  audit_logs: {
    create(args: { data: Record<string, unknown> }): Promise<unknown>;
  };
}

/**
 * Record the refusal fact. Tenant is known only when the token resolved to a
 * row; an unknown token has no tenant and therefore writes no tenant-scoped
 * fact (audit_logs.tenant_id is NOT NULL) and is counted by the caller's
 * metric instead.
 */
export async function recordInvitationRefusal(
  writer: InvitationRefusalAuditWriter,
  args: {
    tenantId: string | null;
    invitationId: string | null;
    reason: InvitationAuditReason;
  },
): Promise<void> {
  if (!args.tenantId) return;
  await writer.audit_logs.create({
    data: {
      tenant_id: args.tenantId,
      user_id: null,
      action: 'identity.invitation.refused',
      resource_type: invitationRefusalAuditLabel(args.reason),
      resource_id: args.invitationId,
      status: 'refused',
      changes: { reason_class: args.reason },
    },
  });
}

/**
 * Refuse with the generic response after writing the internal fact. The
 * audit write is best-effort for an outward refusal: its failure must not
 * turn the generic refusal into a distinguishable 500.
 */
export async function refuseInvitation(
  writer: InvitationRefusalAuditWriter,
  args: {
    tenantId: string | null;
    invitationId: string | null;
    reason: InvitationRefusalReason;
  },
): Promise<never> {
  try {
    await recordInvitationRefusal(writer, args);
  } catch (error) {
    // Outward response stays identical; the missing fact is surfaced here
    // with the reason class only (no token, contact or identifier).
    refusalLogger.error(
      `Invitation refusal fact not recorded (${args.reason}): ${(error as Error).name}`,
    );
  }
  throw genericInvitationRefusal();
}
