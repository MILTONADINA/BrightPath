import { Prisma } from '@prisma/client';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { IdentityAccountStatusTransitionDto } from './dto/identity-account.dto';
import {
  assertActorMayChangeStatus,
  assertAnActiveOwnerRemains,
} from './identity-account-status-authority.helper';
import {
  accountNotFound,
  assertStatusEdge,
  type AccountStatusCaller,
} from './identity-account-status-check.helper';
import type { AccountStatusEdges } from './identity-account-status-edges.token';
import {
  endSubjectAccess,
  recordStatusAudit,
  recordStatusNotice,
  removesAccess,
  STATUS_CHANGED_ACTION,
  STATUS_RESOURCE,
  type StatusChange,
} from './identity-account-status-effects.helper';
import type { AccountStatus } from './identity-account-status.rules';
import { intentReusedWithDifferentRequest } from './identity-contact-change-state.helper';
import { relationshipRequestDigest } from './learner-relationship-write.helper';

/**
 * US-21.5 / FR-016: the whole effect of ONE allowed account status edge, in one
 * transaction: compare-and-set of the status read, the session fence, the
 * in-app notice and the audit record.
 *
 * ZERO_OR_ONE by (tenant, intent_id). The retry identity is the audit row
 * itself (`audit_logs.intent_id`): append-only and written in the same
 * transaction, under a lock on the intent. The dedicated history table
 * identity_account_status_events is not written: it references
 * identity_principals, which no operation creates yet
 * (DECISION::BP-PRINCIPAL-BIND-001).
 */

export interface AccountStatusAnswer {
  principal_id: string;
  from_status: AccountStatus;
  to_status: AccountStatus;
  effective_at: string;
}

export interface AccountStatusDeps {
  prisma: PrismaService;
  edges: AccountStatusEdges;
}

/** The closed reason-code shape of the DTO; no free text reaches the audit. */
const REASON_CODE = /^[a-z][a-z0-9_]{0,63}$/;

/**
 * The lock every role grant and deprovision of this (tenant, user) takes
 * (withUserRoleMembershipTransaction), so authority cannot move under us.
 */
function lockSubjectMembership(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subjectId: string,
) {
  return tx.$executeRaw(Prisma.sql`
    SELECT pg_advisory_xact_lock(
      hashtext('brightpath-user-role-membership'),
      hashtext(${`${tenantId}:${subjectId}`})
    )`);
}

async function replayedAnswer(
  tx: Prisma.TransactionClient,
  tenantId: string,
  intentId: string,
  digest: string,
): Promise<AccountStatusAnswer | null> {
  const prior = await tx.audit_logs.findFirst({
    where: {
      tenant_id: tenantId,
      action: STATUS_CHANGED_ACTION,
      resource_type: STATUS_RESOURCE,
      intent_id: intentId,
    },
    select: { resource_id: true, changes: true },
  });
  if (!prior) return null;
  const stored = prior.changes as Record<string, string>;
  if (stored.request_digest !== digest) {
    throw intentReusedWithDifferentRequest();
  }
  return {
    principal_id: String(prior.resource_id),
    from_status: stored.from_status as AccountStatus,
    to_status: stored.to_status as AccountStatus,
    effective_at: stored.effective_at,
  };
}

export async function applyAccountStatusTransition(
  deps: AccountStatusDeps,
  caller: AccountStatusCaller,
  principalId: string,
  body: IdentityAccountStatusTransitionDto,
): Promise<AccountStatusAnswer> {
  if (!REASON_CODE.test(body.reason_code)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'reason_code must be a reason code.',
    );
  }
  const { tenantId } = caller;
  // One spelling of every uuid: the lock keys, the digest and the
  // self-reactivation rule must not depend on the letter case of a request.
  const actorId = caller.actorId.toLowerCase();
  const subjectId = principalId.toLowerCase();
  const intentId = body.intent_id.toLowerCase();
  const to = body.to_status;
  const digest = relationshipRequestDigest(STATUS_CHANGED_ACTION, actorId, {
    principal_id: subjectId,
    to_status: to,
    reason_code: body.reason_code,
  });

  return withNaturalKeyLock(
    deps.prisma,
    'identity-account-status',
    [tenantId, intentId],
    async (tx) => {
      await lockSubjectMembership(tx, tenantId, subjectId);
      const profile = await tx.profiles.findFirst({
        where: { id: subjectId, tenant_id: tenantId },
        select: { status: true, organization_id: true },
      });
      if (!profile) throw accountNotFound();
      // The actor's CURRENT authority is checked before a replay is answered.
      const authority = await assertActorMayChangeStatus(
        tx,
        tenantId,
        actorId,
        subjectId,
      );
      const replay = await replayedAnswer(tx, tenantId, intentId, digest);
      if (replay) return replay;
      authority.assertNoReachElsewhere();
      const from = assertStatusEdge(
        actorId === subjectId,
        profile.status,
        to,
        deps.edges,
      );
      if (removesAccess(to)) {
        await assertOwnerRemainsAfterUserRemoval(tx, tenantId, subjectId);
        await assertAnActiveOwnerRemains(tx, tenantId, subjectId);
      }
      const change: StatusChange = {
        tenantId,
        organizationId: profile.organization_id,
        actorId,
        subjectId,
        intentId,
        from,
        to,
        reasonCode: body.reason_code,
        digest,
        now: new Date(),
      };
      const changed = await tx.profiles.updateMany({
        where: { id: subjectId, tenant_id: tenantId, status: profile.status },
        data: { status: to, updated_at: change.now },
      });
      if (changed.count !== 1) {
        throw new DomainException(
          ErrorCode.STALE_VERSION,
          'The account changed since it was read. Reload and try again.',
        );
      }
      if (removesAccess(to)) await endSubjectAccess(tx, change);
      await recordStatusNotice(tx, change);
      await recordStatusAudit(tx, change);
      return {
        principal_id: subjectId,
        from_status: from,
        to_status: to,
        effective_at: change.now.toISOString(),
      };
    },
  );
}
