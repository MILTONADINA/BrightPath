import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  derivedIntentId,
  exitDisposition,
  fenceGrants,
} from '../auth/principal-exit-fence.helper';
import {
  createPrismaGrantStore,
  type GrantStore,
} from '../auth/principal-grant.store';
import {
  canonicalPersonId,
  canonicalSchoolId,
  canonicalTenantId,
} from '../auth/canonical-ids.helper';
import { grantorAuthorized } from '../auth/role-grants/role-grant-rules.helper';
import { lockPersonDuties } from '../auth/person-duty-lock.helper';
import { fenceAccessWrites } from '../auth/access-write-fence.helper';
import {
  applyRevocation,
  narrowToPreserved,
} from '../auth/principal-grant-transition.helper';
import {
  appendNominationEnding,
  isApproverNomination,
} from '../approver-grants/approver-grants-ending.helper';
import { liveSchoolRoleGrantRead } from '../auth/role-grants/role-grant.resolver';
import {
  lockSchoolGrants,
  refuse,
} from '../auth/role-grants/role-grant-rules.helper';
import { canonicalErasureSurvivor } from '../gdpr/gdpr-canonical-membership.helper';
import { EXIT_PRESERVED_OPERATIONS } from '../common/capabilities/principal-capabilities.capabilities';

/**
 * FR-019 (features/feature-30-principal-capabilities.md): a staff exit and a
 * user deprovision end the person's access grants at the schools left, inside
 * the caller's transaction. Role grants end by an appended revocation fact and
 * REVOKED event; operation grants, which their readers judge by status, end by
 * the feature-30 transitions and keep the FR-017 preserved operations. Every
 * read and write carries the tenant predicate (service_role bypasses RLS). A
 * failed write throws, so the caller's whole exit rolls back.
 */

const PAGE = 100;
const REASON = 'EXIT_FENCE';

export interface ExitGrantRemoval {
  tenantId: string;
  principalId: string;
  actorId: string;
  /** Schools the person leaves; 'ALL' is every school of the tenant. */
  schools: readonly string[] | 'ALL';
  /** Only a tenant-wide actor may remove tenant-wide authority. */
  includeTenantScope: boolean;
  /** Stable name of this removal, for the deterministic intent ids. */
  flowRef: string;
  now: Date;
}

interface OpenGrant {
  id: string;
  organization_id: string | null;
  role: string | null;
  version: number;
  effective_from: Date;
}

/** Every unrevoked, unexpired grant matching `scope`, scheduled ones included. */
async function openGrants(
  tx: Prisma.TransactionClient,
  input: { tenantId: string; principalId: string; now: Date },
  scope: Prisma.access_grantsWhereInput,
): Promise<OpenGrant[]> {
  const open: OpenGrant[] = [];
  let after: string | null = null;
  for (;;) {
    const page: OpenGrant[] = await tx.access_grants.findMany({
      where: {
        tenant_id: input.tenantId,
        principal_id: input.principalId,
        status: 'ACTIVE',
        AND: [
          {
            OR: [{ effective_to: null }, { effective_to: { gt: input.now } }],
          },
          scope,
        ],
        ...(after ? { id: { gt: after } } : {}),
      },
      select: {
        id: true,
        organization_id: true,
        role: true,
        version: true,
        effective_from: true,
      },
      orderBy: { id: 'asc' },
      take: PAGE,
    });
    if (page.length === 0) return open;
    const revoked = await tx.access_grant_revocations.findMany({
      where: {
        tenant_id: input.tenantId,
        grant_id: { in: page.map((g) => g.id) },
      },
      select: { grant_id: true },
      take: PAGE,
    });
    const gone = new Set(revoked.map((r) => r.grant_id));
    open.push(...page.filter((g) => !gone.has(g.id)));
    if (page.length < PAGE) return open;
    after = page[page.length - 1].id;
  }
}

function leftScope(input: ExitGrantRemoval): Prisma.access_grantsWhereInput {
  const school: Prisma.access_grantsWhereInput = {
    scope_kind: 'SCHOOL',
    ...(input.schools === 'ALL'
      ? {}
      : { organization_id: { in: [...input.schools] } }),
  };
  return input.includeTenantScope
    ? { OR: [school, { scope_kind: 'TENANT', organization_id: null }] }
    : school;
}

/**
 * BP-GRANT-REVOKE-001: a school is never left without a current school
 * administrator. Refuses when `principalId` is the only one at this school.
 */
export async function assertSchoolKeepsAdministrator(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    principalId: string;
    now: Date;
  },
): Promise<void> {
  const { rows, complete } = await liveSchoolRoleGrantRead(tx, {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    roles: ['school_administrator'],
    now: input.now,
  });
  if (rows.some((g) => g.principal_id !== input.principalId)) return;
  if (complete && rows.length === 0) return;
  refuse(
    ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR,
    'A school must keep at least one current administrator',
  );
}

async function endRoleGrants(
  tx: Prisma.TransactionClient,
  input: ExitGrantRemoval,
  grants: readonly OpenGrant[],
): Promise<void> {
  if (grants.length === 0) return;
  const facts = grants.map((grant) => {
    if (!grant.organization_id) {
      throw new Error('A role grant without a school cannot be revoked');
    }
    const intentId = derivedIntentId(
      'exit',
      input.flowRef,
      grant.id,
      String(grant.version),
    );
    return {
      grant,
      common: {
        tenant_id: input.tenantId,
        organization_id: grant.organization_id,
        grant_id: grant.id,
        intent_id: intentId,
        request_digest: intentId.replace(/-/g, '').padEnd(64, '0'),
        reason: REASON,
      },
    };
  });
  await tx.access_grant_revocations.createMany({
    data: facts.map(({ common }) => ({
      ...common,
      revoked_by: input.actorId,
      revoked_at: input.now,
    })),
  });
  await tx.access_grant_events.createMany({
    data: facts.map(({ grant, common }) => ({
      ...common,
      kind: 'REVOKED',
      from_version: grant.version,
      to_version: grant.version,
      effective_at: input.now,
      actor_id: input.actorId,
    })),
  });
}

/**
 * What fenceGrants leaves: TENANT-scope operation grants, and nominations,
 * which are append-only and end by a record.
 */
async function endOperationGrant(
  tx: Prisma.TransactionClient,
  store: GrantStore,
  input: ExitGrantRemoval,
  open: OpenGrant,
): Promise<boolean> {
  const grant = await store.findGrant(input.tenantId, open.id);
  if (!grant) throw new Error('A grant of this exit disappeared');
  const nomination = isApproverNomination(grant.operations);
  const disposition = exitDisposition(grant);
  if (disposition === 'KEEP') return false;
  const intentId = derivedIntentId(
    'exit',
    input.flowRef,
    grant.id,
    String(grant.version),
  );
  const digest = intentId.replace(/-/g, '').padEnd(64, '0');
  if (nomination) {
    const organization_id = grant.organization_id;
    if (!organization_id) throw new Error('A nomination without a school');
    // endNominations refuses a serializable transaction, which this one is.
    await appendNominationEnding(tx, {
      tenantId: input.tenantId,
      actorId: input.actorId,
      grant: { ...grant, organization_id },
      intentId,
      digest,
      reason: REASON,
      now: input.now,
    });
    return true;
  }
  const transition = {
    tenantId: input.tenantId,
    actorId: input.actorId,
    grant,
    expectedVersion: grant.version,
    intentId,
    digest,
    reason: REASON,
    now: input.now,
  };
  if (disposition === 'NARROW') {
    await narrowToPreserved(
      store,
      transition,
      grant.operations.filter((o) => EXIT_PRESERVED_OPERATIONS.has(o)),
    );
  } else {
    await applyRevocation(store, transition, input.now);
  }
  return true;
}

/**
 * BP-GRANT-ISSUE-001 ceiling: a removal ends a school_administrator grant, live
 * or scheduled, only for someone who may revoke it. A legacy label is not one.
 */
async function assertMayEndAdministrator(
  tx: Prisma.TransactionClient,
  input: ExitGrantRemoval,
  organizationId: string,
): Promise<void> {
  const grantor = await grantorAuthorized(tx, {
    actorId: input.actorId,
    role: 'school_administrator',
    tenantId: input.tenantId,
    organizationId,
    sessionTenantId: input.tenantId,
    now: input.now,
  });
  if (!grantor)
    refuse(
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
      'This grant exceeds your own authority',
    );
}

/** The same ceiling, asked before an exit of one school is recorded (FR-008). */
export async function assertExitWithinCeiling(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    principalId: string;
    actorId: string;
    now: Date;
  },
): Promise<void> {
  const removal: ExitGrantRemoval = {
    tenantId: canonicalTenantId(input.tenantId),
    principalId: canonicalPersonId(input.principalId),
    actorId: canonicalPersonId(input.actorId),
    schools: [canonicalSchoolId(input.organizationId)],
    includeTenantScope: false,
    flowRef: 'preflight',
    now: input.now,
  };
  const open = await openGrants(tx, removal, leftScope(removal));
  if (open.some((g) => g.role === 'school_administrator'))
    await assertMayEndAdministrator(
      tx,
      removal,
      canonicalSchoolId(input.organizationId),
    );
}

/**
 * Holds off the grant writers of the schools left and of the person, and makes
 * one that committed after this transaction's snapshot abort it, so the retry
 * ends what was written. A person with no grant yet is held too. Every
 * advisory lock comes before the first fence row, schools before the person.
 */
async function holdWriters(
  tx: Prisma.TransactionClient,
  input: ExitGrantRemoval,
  schools: readonly string[],
): Promise<void> {
  for (const organizationId of schools)
    await lockSchoolGrants(tx, input.tenantId, organizationId);
  await lockPersonDuties(tx, input.tenantId, input.principalId);
  for (const organizationId of schools)
    await fenceAccessWrites(tx, input.tenantId, 'school', organizationId);
  await fenceAccessWrites(tx, input.tenantId, 'person', input.principalId);
}

/** Ends every live or scheduled grant at the scope left; returns how many. */
export async function endExitGrants(
  tx: Prisma.TransactionClient,
  given: ExitGrantRemoval,
): Promise<number> {
  // One spelling before any comparison (feature-30 FR-034).
  const input: ExitGrantRemoval = {
    ...given,
    tenantId: canonicalTenantId(given.tenantId),
    principalId: canonicalPersonId(given.principalId),
    actorId: canonicalPersonId(given.actorId),
    schools:
      given.schools === 'ALL' ? 'ALL' : given.schools.map(canonicalSchoolId),
  };
  const scope = leftScope(input);
  const before = await openGrants(tx, input, scope);
  const schools = [
    ...new Set(before.flatMap((g) => g.organization_id ?? [])),
  ].sort();
  await holdWriters(tx, input, schools);
  if (before.length === 0) return 0;
  const store = createPrismaGrantStore(tx);
  let ended = 0;
  for (const organizationId of schools) {
    const administers = before.some(
      (g) =>
        g.organization_id === organizationId &&
        g.role === 'school_administrator' &&
        g.effective_from <= input.now,
    );
    if (administers) {
      await assertSchoolKeepsAdministrator(tx, {
        tenantId: input.tenantId,
        organizationId,
        principalId: input.principalId,
        now: input.now,
      });
    }
    const endsAdministrator = before.some(
      (g) =>
        g.organization_id === organizationId &&
        g.role === 'school_administrator',
    );
    if (endsAdministrator)
      await assertMayEndAdministrator(tx, input, organizationId);
    // Operation grants of this school, scheduled ones included. A role grant
    // ends by an appended fact below, never by rewriting its row.
    ended += await fenceGrants(
      store,
      {
        id: input.flowRef,
        tenant_id: input.tenantId,
        organization_id: organizationId,
        principal_id: input.principalId,
        created_by: input.actorId,
      },
      input.now,
      (grant) => !grant.role,
    );
  }
  const rest = await openGrants(tx, input, scope);
  const roleGrants = rest.filter((g) => g.role !== null);
  await endRoleGrants(tx, input, roleGrants);
  ended += roleGrants.length;
  for (const open of rest.filter((g) => g.role === null)) {
    if (await endOperationGrant(tx, store, input, open)) ended += 1;
  }
  return ended;
}

/**
 * The grant step of a due exit transition: ends the grants at its school, and
 * answers (on demand) whether a current grant still keeps the identity.
 */
export async function endDueGrants(
  tx: Prisma.TransactionClient,
  transition: {
    id: string;
    tenant_id: string;
    organization_id: string;
    actor_id: string;
  },
  principalId: string,
  scope: { tenantWide: boolean },
  now: Date,
): Promise<{ ended: number; survives: () => Promise<boolean> }> {
  const ended = await endExitGrants(tx, {
    tenantId: transition.tenant_id,
    principalId,
    actorId: transition.actor_id,
    schools: [transition.organization_id],
    includeTenantScope: scope.tenantWide,
    flowRef: transition.id,
    now,
  });
  return {
    ended,
    survives: async () =>
      (await canonicalErasureSurvivor(tx, principalId)) !== null,
  };
}

/** A current grant of this tenant the person still holds, or null. */
export async function survivingTenantGrant(
  tx: Prisma.TransactionClient,
  input: { tenantId: string; principalId: string; now: Date },
): Promise<{ tenant_id: string; organization_id: string | null } | null> {
  const [first] = await openGrants(tx, input, {
    effective_from: { lte: input.now },
  });
  return first
    ? { tenant_id: input.tenantId, organization_id: first.organization_id }
    : null;
}
