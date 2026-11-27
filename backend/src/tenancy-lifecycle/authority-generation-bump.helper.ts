import { Prisma } from '@prisma/client';
import { writeLifecycleAudit } from './tenancy-lifecycle-intent.helper';
import {
  AUTHORITY_REVOCATION_REASONS,
  type AuthorityRevocationReason,
  bumpGenerationRow,
  countAuthorityMetric,
  TENANT_WIDE_REASONS,
} from './authority-generation.helper';
import { revocationCustodyAuditFact } from './revocation-custody.policy';

/**
 * Feature 36 FR-003 (BP-REVOCATION-001): the one-line call every authority
 * sink makes INSIDE the transaction that removes or narrows authority.
 *
 * Sinks (see .git/p5-stage/s36-enforce-boundary/wiring.md for the exact call
 * sites): role assignment removed or narrowed, staff/school assignment change,
 * learner relationship end, subscription status change, MFA elevation expiry,
 * school scope change and profile permission change.
 *
 * Dependency-free on purpose (no Nest DI): sink helpers that only hold a
 * `tx` can call it without importing TenancyLifecycleModule, which would
 * create module cycles. It has the same contract as
 * AuthorityGenerationService.bump: there is deliberately no overload without
 * `tx`, because a bump committed apart from the revocation could be lost while
 * the revocation stands (or the reverse), and a failed bump throws so the
 * caller's revocation rolls back with it.
 */

/** Minimal transaction surface the bump needs (raw upsert + audit row). */
export type AuthorityBumpTx = Pick<
  Prisma.TransactionClient,
  '$queryRaw' | 'audit_logs'
>;

export interface PrincipalAuthorityChange {
  tenantId: string;
  /** The principal whose authority was removed or narrowed. */
  principalId: string;
  reason: Exclude<
    AuthorityRevocationReason,
    'SUBSCRIPTION' | 'TENANT_RESTRICTION'
  >;
  actorUserId: string | null;
}

export interface TenantAuthorityChange {
  tenantId: string;
  reason: AuthorityRevocationReason;
  actorUserId: string | null;
}

/** Bump one principal's generation in the caller's transaction. */
export async function bumpPrincipalAuthority(
  tx: AuthorityBumpTx,
  change: PrincipalAuthorityChange,
): Promise<bigint> {
  assertReason(change.reason);
  if (TENANT_WIDE_REASONS.has(change.reason)) {
    // Type-level exclusion above; this guards untyped (JS / any) callers.
    throw new Error('A tenant-wide revocation must bump the tenant generation');
  }
  return bumpAndAudit(
    tx,
    change.tenantId,
    'principal',
    change.principalId,
    change.reason,
    change.actorUserId,
  );
}

/**
 * Bump every listed principal (deduplicated, deterministic order so two
 * concurrent multi-principal revocations lock rows in the same order).
 * Bounded by the caller's own bounded change set.
 */
export async function bumpPrincipalsAuthority(
  tx: AuthorityBumpTx,
  change: Omit<PrincipalAuthorityChange, 'principalId'> & {
    principalIds: readonly string[];
  },
): Promise<void> {
  const ids = [
    ...new Set(
      change.principalIds.filter(
        (id) => typeof id === 'string' && id.length > 0,
      ),
    ),
  ].sort();
  for (const principalId of ids) {
    await bumpPrincipalAuthority(tx, { ...change, principalId });
  }
}

/**
 * Bump the tenant generation: every principal of the tenant must re-prove
 * authority at the next protected boundary (subscription status change,
 * tenant restriction, and any change whose affected principals cannot be
 * enumerated inside the transaction, such as a profile permission change that
 * applies to a whole role).
 */
export async function bumpTenantAuthority(
  tx: AuthorityBumpTx,
  change: TenantAuthorityChange,
): Promise<bigint> {
  assertReason(change.reason);
  return bumpAndAudit(
    tx,
    change.tenantId,
    'tenant',
    change.tenantId,
    change.reason,
    change.actorUserId,
  );
}

/** The principal that holds a user_roles row; read BEFORE the row is deleted. */
export async function principalOfRoleRow(
  tx: Pick<Prisma.TransactionClient, 'user_roles'>,
  tenantId: string,
  roleRowId: string,
): Promise<string | null> {
  const row = await tx.user_roles.findFirst({
    where: { id: roleRowId, tenant_id: tenantId },
    select: { user_id: true },
  });
  return row?.user_id ?? null;
}

function assertReason(reason: string): void {
  if (!(AUTHORITY_REVOCATION_REASONS as readonly string[]).includes(reason)) {
    throw new Error(`Unknown authority revocation reason: ${reason}`);
  }
}

async function bumpAndAudit(
  tx: AuthorityBumpTx,
  tenantId: string,
  kind: 'tenant' | 'principal',
  subjectId: string,
  reason: AuthorityRevocationReason,
  actorUserId: string | null,
): Promise<bigint> {
  const generation = await bumpGenerationRow(
    tx as Prisma.TransactionClient,
    tenantId,
    kind,
    subjectId,
    reason,
  );
  await writeLifecycleAudit(tx as Prisma.TransactionClient, {
    tenantId,
    actorUserId,
    action: 'AUTHORITY_GENERATION_BUMP',
    resourceType: 'authority_generation',
    resourceId: subjectId,
    changes: {
      subject_kind: kind,
      reason,
      generation: generation.toString(),
      // FR-005: the custody decision is recorded with the revocation itself.
      ...(kind === 'principal'
        ? { custody: revocationCustodyAuditFact(tenantId, subjectId) }
        : {}),
    },
  });
  countAuthorityMetric('authority_generation_bump_total');
  return generation;
}
