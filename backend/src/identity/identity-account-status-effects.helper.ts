import type { Prisma } from '@prisma/client';
import { appendAuditFact } from '../audit/integrity/audit-fact-writer.helper';
import { DISABLED_PROFILE_STATUSES } from '../auth/account-access-status';
import { clearTrustedDevicesInTransaction } from '../auth/credential-change-fence.helper';
import { recordProviderRevokeOwed } from '../auth/provider-session-revoke-owed.helper';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';
import type { AccountStatus } from './identity-account-status.rules';

/**
 * The effects of one applied status edge, each on the transition's own
 * transaction client, so any failure rolls the status back with it.
 */

export const STATUS_CHANGED_ACTION = 'identity.account.status_changed';
export const STATUS_RESOURCE = 'identity_account';

/**
 * AC3: the states a transition into which ends the subject's sessions. The
 * one access-ending list (INV-AUTHZ-195) plus `restricted` and `closed`,
 * whose standing effect on sign-in is open under
 * DECISION::BP-ACCOUNT-STATUS-001.
 */
const ENDS_ACCESS: ReadonlySet<string> = new Set([
  ...DISABLED_PROFILE_STATUSES,
  'restricted',
  'closed',
]);

export const removesAccess = (status: AccountStatus): boolean =>
  ENDS_ACCESS.has(status);

export interface StatusChange {
  tenantId: string;
  organizationId: string | null;
  actorId: string;
  subjectId: string;
  intentId: string;
  from: AccountStatus;
  to: AccountStatus;
  reasonCode: string;
  digest: string;
  now: Date;
}

/**
 * The fence a credential change commits (feature 42 FR-016): the bearer cutoff
 * with every device and BFF session of the identity, every remembered device
 * (deny by default: it must not keep skipping the second factor) and the
 * durable owed provider revoke, retried by the job drain. Queued work is
 * fenced by the principal's authority generation. No history is deleted.
 */
export async function endSubjectAccess(
  tx: Prisma.TransactionClient,
  change: StatusChange,
): Promise<void> {
  const { subjectId, actorId, now } = change;
  await revokeAllUserSessions(tx, subjectId, {
    now,
    transactionClient: true,
    // Nobody changes their own status, so the actor is never the owner.
    custodyActor: 'TENANT_ADMINISTRATOR',
  });
  await clearTrustedDevicesInTransaction(tx, subjectId);
  await recordProviderRevokeOwed(tx, {
    authUserId: subjectId,
    cutoffMs: now.getTime(),
    keepSessionId: null,
  });
  await bumpPrincipalAuthority(tx, {
    tenantId: change.tenantId,
    principalId: subjectId,
    reason: 'PROFILE_PERMISSION',
    actorUserId: actorId,
  });
}

/**
 * The in-app notice. It carries the two states only: no reason and no actor.
 * `notifications.recipient_id` references public.users, so an account without
 * that row has nowhere to receive one and the transition still applies.
 */
export async function recordStatusNotice(
  tx: Prisma.TransactionClient,
  change: StatusChange,
): Promise<void> {
  const recipient = await tx.public_users.findFirst({
    where: {
      id: change.subjectId,
      OR: [{ tenant_id: change.tenantId }, { tenant_id: null }],
    },
    select: { id: true },
  });
  if (!recipient) return;
  await tx.notifications.create({
    data: {
      tenant_id: change.tenantId,
      recipient_id: change.subjectId,
      subject: 'Account status changed',
      body: `Your account status is now ${change.to}.`,
      type: 'account_status',
      channel: 'in_app',
      status: 'pending',
      metadata: { from_status: change.from, to_status: change.to },
    },
  });
}

/**
 * The audit row, which also keeps the retry identity (`intent_id` and the
 * request digest), and its chained fact. Ids and closed codes only.
 */
export async function recordStatusAudit(
  tx: Prisma.TransactionClient,
  change: StatusChange,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: change.tenantId,
      user_id: change.actorId,
      school_id: change.organizationId,
      action: STATUS_CHANGED_ACTION,
      resource_type: STATUS_RESOURCE,
      resource_id: change.subjectId,
      status: 'success',
      intent_id: change.intentId,
      catalogue_operation_id: STATUS_CHANGED_ACTION,
      changes: {
        from_status: change.from,
        to_status: change.to,
        reason_code: change.reasonCode,
        effective_at: change.now.toISOString(),
        request_digest: change.digest,
      },
    },
  });
  await appendAuditFact(tx, {
    tenantId: change.tenantId,
    organizationId: change.organizationId,
    factClass: 'MUTATION',
    catalogueOperationId: STATUS_CHANGED_ACTION,
    intentId: change.intentId,
    principalType: 'USER',
    principalId: change.actorId,
    decision: 'ALLOWED',
    reasonCategory: 'granted',
    targetRef: `${STATUS_RESOURCE}:${change.subjectId}`,
  });
}
