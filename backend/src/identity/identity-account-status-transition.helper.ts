import { InternalServerErrorException } from '@nestjs/common';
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
  lockSubjectAuthority,
} from './identity-account-status-authority.helper';
import {
  assertStatusEdge,
  uuidSpelling,
  type AccountStatusCaller,
} from './identity-account-status-check.helper';
import type {
  AccountStatusCustody,
  AccountStatusEdges,
  AccountStatusReasons,
} from './identity-account-status-edges.token';
import {
  endSubjectAccess,
  recordStatusAudit,
  recordStatusNotice,
  removesAccess,
  STATUS_CHANGED_ACTION,
  STATUS_RESOURCE,
  type StatusChange,
} from './identity-account-status-effects.helper';
import {
  accountNotFound,
  statusEdgeForbidden,
} from './identity-account-status-refusals.helper';
import {
  parseAccountStatus,
  type AccountStatus,
} from './identity-account-status.rules';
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
  reasonCodes: AccountStatusReasons;
  custody: AccountStatusCustody;
}

/** The reason-code shape of the DTO: checked before anything is read. */
const REASON_CODE = /^[a-z][a-z0-9_]{0,63}$/;

/**
 * The lock the legacy role writes and deprovision of this (tenant, user) take
 * (withUserRoleMembershipTransaction). The canonical grant issuer does not take
 * it: lockSubjectAuthority covers that writer.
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

const textOf = (value: Prisma.JsonValue | undefined): string | null =>
  typeof value === 'string' ? value : null;

const unreadableRecord = () =>
  new InternalServerErrorException(
    'The stored record of this request cannot be read.',
  );

/** A stored record is checked before it is answered, never taken on trust. */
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
  const stored = prior.changes;
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    throw unreadableRecord();
  }
  if (stored.request_digest !== digest) {
    throw intentReusedWithDifferentRequest();
  }
  const from = parseAccountStatus(textOf(stored.from_status));
  const to = parseAccountStatus(textOf(stored.to_status));
  const effectiveAt = textOf(stored.effective_at);
  if (!prior.resource_id || !from || !to || !effectiveAt) {
    throw unreadableRecord();
  }
  return {
    principal_id: prior.resource_id,
    from_status: from,
    to_status: to,
    effective_at: effectiveAt,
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
  // One spelling of every uuid before any lock key or digest is built.
  const actorId = uuidSpelling(caller.actorId);
  const requestedId = uuidSpelling(principalId);
  const intentId = uuidSpelling(body.intent_id);
  const to = body.to_status;

  return withNaturalKeyLock(
    deps.prisma,
    'identity-account-status',
    [tenantId, intentId],
    async (tx) => {
      await lockSubjectMembership(tx, tenantId, requestedId);
      const profile = await tx.profiles.findFirst({
        where: { id: requestedId, tenant_id: tenantId },
        select: { id: true, status: true, organization_id: true },
      });
      if (!profile) throw accountNotFound();
      // From here on the stored id, never the request's text.
      const subjectId = profile.id;
      const digest = relationshipRequestDigest(STATUS_CHANGED_ACTION, actorId, {
        principal_id: subjectId,
        to_status: to,
        reason_code: body.reason_code,
      });
      await lockSubjectAuthority(tx, tenantId, subjectId);
      // The actor's CURRENT authority is checked before a replay is answered.
      const authority = await assertActorMayChangeStatus(
        tx,
        { ...caller, actorId },
        subjectId,
        removesAccess(to),
      );
      const replay = await replayedAnswer(tx, tenantId, intentId, digest);
      if (replay) return replay;
      // AC8: one status per identity. No other tenant is read to learn this.
      if (!(await deps.custody(tx, tenantId, subjectId))) {
        throw statusEdgeForbidden();
      }
      const from = assertStatusEdge(
        actorId === subjectId,
        profile.status,
        to,
        deps.edges,
      );
      // After the edge, so a forbidden edge answers the same for any reason.
      if (!deps.reasonCodes.includes(body.reason_code)) {
        throw new DomainException(
          ErrorCode.VALIDATION_FIELD_INVALID,
          'reason_code is not a recognised reason.',
        );
      }
      if (removesAccess(to)) {
        await assertOwnerRemainsAfterUserRemoval(tx, tenantId, subjectId);
        await assertAnActiveOwnerRemains(tx, tenantId, subjectId);
        await authority.assertAnAdministratorRemains();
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
