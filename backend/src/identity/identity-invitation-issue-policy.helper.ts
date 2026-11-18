import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * US-21.2 / FR-020: issue-side policy for a pending invitation.
 *
 * O-21-1 (DECIDED-PENDING-EVIDENCE, 2026-10-09): at most 20 invitation issues
 * per inviter per hour and at most 150 pending invitations per leaf school;
 * beyond either, 429 with a neutral body that does not reveal whether the
 * address exists. These are owner-decision values recorded in the spec, not
 * ceremony lifetimes, and are recalibrated only by LB-34 evidence.
 */
export const O_21_1_ISSUES_PER_INVITER_PER_HOUR = 20;
export const O_21_1_PENDING_PER_LEAF = 150;
const HOUR_MS = 60 * 60 * 1000;

/** The neutral outward messages: identical whatever the underlying cause. */
export const INVITATION_QUOTA_MESSAGE =
  'Too many invitations right now. Try again later.';
export const INVITATION_NOT_ISSUED_MESSAGE =
  'The invitation could not be issued.';

export interface InvitationQuotaReader {
  identity_invitations: {
    count(args: { where: Record<string, unknown> }): Promise<number>;
  };
}

export interface InvitationQuotaContext {
  tenantId: string;
  inviterId: string;
  /** Leaf school the invitation is bound to. */
  organizationId: string;
  now: Date;
}

/**
 * Refuse before any invitation row or notification exists when either
 * O-21-1 budget is spent. Both counts carry the tenant predicate.
 */
export async function assertInvitationQuota(
  reader: InvitationQuotaReader,
  ctx: InvitationQuotaContext,
): Promise<void> {
  const since = new Date(ctx.now.getTime() - HOUR_MS);
  const issuedByInviter = await reader.identity_invitations.count({
    where: {
      tenant_id: ctx.tenantId,
      issued_by: ctx.inviterId,
      created_at: { gte: since },
    },
  });
  if (issuedByInviter >= O_21_1_ISSUES_PER_INVITER_PER_HOUR) {
    throw quotaRefusal();
  }
  const pendingInLeaf = await reader.identity_invitations.count({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      state: 'pending',
      expires_at: { gt: ctx.now },
    },
  });
  if (pendingInLeaf >= O_21_1_PENDING_PER_LEAF) {
    throw quotaRefusal();
  }
}

export function quotaRefusal(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_INVITATION_QUOTA,
    INVITATION_QUOTA_MESSAGE,
  );
}

/**
 * FR-020: a duplicate contact, an existing account and a concurrent issue all
 * answer this one non-revealing conflict, so the issue response is never an
 * oracle for whether another identity or pending invitation exists.
 */
export function invitationNotIssued(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_INVITATION_NOT_ISSUED,
    INVITATION_NOT_ISSUED_MESSAGE,
  );
}
