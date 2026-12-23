import { ConflictException, ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createPrismaGrantStore } from '../auth/principal-grant.store';
import { APPROVER_OPERATION_PREFIX } from './approver-families';
import {
  canonicalPersonId,
  canonicalSchoolId,
  canonicalTenantId,
} from '../auth/canonical-ids.helper';
import { requireId, requirePresent } from './approver-grants-ids.helper';
import {
  databaseNow,
  lockApproverSchool,
} from './approver-grants-clock.helper';
import { schoolGrant, type SchoolGrant } from './approver-grants-read.helper';

/** True for a row the database keeps append-only: never update or delete it. */
export function isApproverNomination(operations: readonly string[]): boolean {
  return operations.some((op) => op.startsWith(APPROVER_OPERATION_PREFIX));
}

export interface EndingFacts {
  tenantId: string;
  actorId: string;
  grant: SchoolGrant;
  intentId: string;
  digest: string;
  reason: string;
  now: Date;
}

/** THE history path for ending a nomination: revocation, event and audit row,
 * in the caller's transaction. The grant row itself is never written.
 */
export async function appendNominationEnding(
  tx: Prisma.TransactionClient,
  facts: EndingFacts,
): Promise<void> {
  const { grant } = facts;
  await tx.access_grant_revocations.create({
    data: {
      tenant_id: facts.tenantId,
      organization_id: grant.organization_id,
      grant_id: grant.id,
      revoked_by: facts.actorId,
      revoked_at: facts.now,
      intent_id: facts.intentId,
      request_digest: facts.digest,
      reason: facts.reason,
    },
  });
  await createPrismaGrantStore(tx).appendEvent({
    tenant_id: facts.tenantId,
    organization_id: grant.organization_id,
    grant_id: grant.id,
    kind: 'REVOKED',
    from_version: grant.version,
    to_version: grant.version,
    effective_at: facts.now,
    actor_id: facts.actorId,
    intent_id: facts.intentId,
    request_digest: facts.digest,
    reason: facts.reason,
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: facts.tenantId,
      user_id: facts.actorId,
      school_id: grant.organization_id,
      action: 'access.named_approver.revoked',
      resource_type: 'access_grant',
      resource_id: grant.id,
      status: 'success',
      changes: {
        reason: facts.reason,
        operations: grant.operations,
        parent_grant_id: grant.parent_grant_id,
      },
    },
  });
}

export interface NominationEnding {
  tenantId: string;
  /** The person who leaves or is erased. */
  personId: string;
  /** Who performs the exit or erasure; never the person themself. */
  actorId: string;
  /** The exit's school. Omitted by erasure: every school of the tenant. */
  organizationId?: string;
  reason: 'EXIT_FENCE' | 'gdpr_erasure';
  /** The adapter's own intent identity, so its resume checks keep working. */
  intent: (grant: { id: string; version: number }) => {
    intentId: string;
    digest: string;
  };
}

const PAGE = 200;

/** Unended nominations of the person, scheduled and expired ones included, one
 * keyset page at a time: a path that removes access has no ceiling to stop at,
 * and holds no more than a page (feature-30 FR-036, INV-TRUTH-006).
 * Without a school this is the erasure read: every school of the one tenant.
 */
async function* unendedPages(
  tx: Prisma.TransactionClient,
  input: NominationEnding,
): AsyncGenerator<SchoolGrant[]> {
  let after: string | undefined;
  for (;;) {
    const rows = await tx.access_grants.findMany({
      where: {
        tenant_id: input.tenantId,
        principal_id: input.personId,
        ...(input.organizationId
          ? { organization_id: input.organizationId }
          : {}),
        scope_kind: 'SCHOOL',
        role: null,
        status: 'ACTIVE',
        ...(after ? { id: { gt: after } } : {}),
      },
      orderBy: { id: 'asc' },
      take: PAGE,
    });
    if (rows.length === 0) return;
    // By operation, not by the family list: the database keeps every
    // nomination append-only, listed today or not.
    const grants = rows
      .filter((row) => isApproverNomination(row.operations))
      .map(schoolGrant);
    const ended = await tx.access_grant_revocations.findMany({
      where: {
        tenant_id: input.tenantId,
        organization_id: {
          in: [...new Set(grants.map((grant) => grant.organization_id))],
        },
        grant_id: { in: grants.map((grant) => grant.id) },
      },
      select: { grant_id: true },
      take: PAGE,
    });
    const gone = new Set(ended.map((row) => row.grant_id));
    yield grants.filter((grant) => !gone.has(grant.id));
    after = rows[rows.length - 1].id;
    if (rows.length < PAGE) return;
  }
}

function incomplete(): never {
  throw new ConflictException({ code: 'APPROVER_ENDING_INCOMPLETE' });
}

/** The ending the exit and data-erasure adapters call inside their own
 * transaction (feature-30 FR-025), in place of any row update. School locks are
 * taken in ascending id order, then the database clock, then the rows are read
 * again. A nomination that already ended is left alone.
 */
export async function endNominations(
  tx: Prisma.TransactionClient,
  request: NominationEnding,
): Promise<{ ended: number }> {
  // Checked before any read: an absent id drops a predicate, and an exit
  // without its school would end the nominations of every school (FR-034).
  const input: NominationEnding = {
    ...request,
    tenantId: requirePresent(request.tenantId, canonicalTenantId),
    personId: requirePresent(request.personId, canonicalPersonId),
    actorId: requirePresent(request.actorId, canonicalPersonId),
    organizationId:
      request.organizationId === undefined && request.reason !== 'EXIT_FENCE'
        ? undefined
        : requireId(request.organizationId, canonicalSchoolId),
  };
  const schools = input.organizationId
    ? [input.organizationId]
    : await schoolsOf(tx, input);
  if (schools.length === 0) return { ended: 0 };
  for (const school of schools)
    await lockApproverSchool(tx, input.tenantId, school);
  const now = (await databaseNow(tx)) ?? incomplete();
  const locked = new Set(schools.map(canonicalSchoolId));
  let ended = 0;
  for await (const grants of unendedPages(tx, input)) {
    if (grants.some((g) => !locked.has(canonicalSchoolId(g.organization_id))))
      incomplete();
    if (grants.length > 0 && input.actorId === input.personId) {
      new Logger('ApproverGrants').warn('nomination ending denied: self');
      throw new ForbiddenException({ code: 'APPROVER_SELF_NAMING' });
    }
    for (const grant of grants)
      await appendNominationEnding(tx, {
        tenantId: input.tenantId,
        actorId: input.actorId,
        grant,
        ...input.intent(grant),
        reason: input.reason,
        now,
      });
    ended += grants.length;
  }
  return { ended };
}

/** The schools an erasure has to lock, in ascending id order. */
async function schoolsOf(
  tx: Prisma.TransactionClient,
  input: NominationEnding,
): Promise<string[]> {
  const schools = new Set<string>();
  for await (const grants of unendedPages(tx, input))
    for (const grant of grants) schools.add(grant.organization_id);
  return [...schools].sort();
}
