import { Prisma } from '@prisma/client';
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
import { lockPersonDuties } from '../auth/person-duty-lock.helper';
import { fenceAccessWrites } from '../auth/access-write-fence.helper';
import {
  applyRevocation,
  narrowToPreserved,
} from '../auth/principal-grant-transition.helper';
import {
  assertMayEndAdministrator,
  assertSchoolKeepsAdministrator,
  endRoleGrants,
  EXIT_REASON as REASON,
  type OpenGrant,
  openGrantPages,
} from '../auth/principal-exit-role-grants.helper';
import {
  appendNominationEnding,
  isApproverNomination,
} from '../approver-grants/approver-grants-ending.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { canonicalErasureSurvivor } from '../gdpr/gdpr-canonical-membership.helper';
import { EXIT_PRESERVED_OPERATIONS } from '../common/capabilities/principal-capabilities.capabilities';

export { assertSchoolKeepsAdministrator };

/**
 * FR-019 (features/feature-30-principal-capabilities.md): a staff exit and a
 * user deprovision end the person's access grants at the schools left, inside
 * the caller's transaction. Role grants end by an appended revocation fact and
 * REVOKED event; operation grants, which their readers judge by status, end by
 * the feature-30 transitions and keep the FR-017 preserved operations. Every
 * read and write carries the tenant predicate (service_role bypasses RLS). A
 * failed write throws, so the caller's whole exit rolls back.
 */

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

/** Whether the leaver holds an administrator grant at a school, and live. */
type Administrator = 'none' | 'scheduled' | 'live';

/** Whether anything is open at the scope, and each school it is open at. */
async function openAtSchools(
  tx: Prisma.TransactionClient,
  input: ExitGrantRemoval,
  scope: Prisma.access_grantsWhereInput,
): Promise<{ open: boolean; schools: Map<string, Administrator> }> {
  let open = false;
  const schools = new Map<string, Administrator>();
  for await (const page of openGrantPages(tx, input, scope)) {
    open = true;
    for (const grant of page) {
      if (!grant.organization_id) continue;
      const known = schools.get(grant.organization_id) ?? 'none';
      const found: Administrator =
        grant.role !== 'school_administrator'
          ? 'none'
          : grant.effective_from <= input.now
            ? 'live'
            : 'scheduled';
      const stronger = known === 'live' || found === 'none' ? known : found;
      schools.set(grant.organization_id, stronger);
    }
  }
  return { open, schools };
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
  const { open, schools } = await openAtSchools(tx, input, scope);
  const ids = [...schools.keys()].sort();
  await holdWriters(tx, input, ids);
  if (!open) return 0;
  const store = createPrismaGrantStore(tx);
  let ended = 0;
  for (const organizationId of ids) {
    const administrator = schools.get(organizationId);
    if (administrator === 'live') {
      await assertSchoolKeepsAdministrator(tx, {
        tenantId: input.tenantId,
        organizationId,
        principalId: input.principalId,
        now: input.now,
      });
    }
    if (administrator !== 'none')
      await assertMayEndAdministrator(tx, {
        tenantId: input.tenantId,
        organizationId,
        actorId: input.actorId,
        now: input.now,
      });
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
  for await (const page of openGrantPages(tx, input, scope)) {
    const roleGrants = page.filter((g) => g.role !== null);
    await endRoleGrants(tx, input, roleGrants);
    ended += roleGrants.length;
    for (const rest of page.filter((g) => g.role === null)) {
      if (await endOperationGrant(tx, store, input, rest)) ended += 1;
    }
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
  for await (const [first] of openGrantPages(tx, input, {
    effective_from: { lte: input.now },
  }))
    return {
      tenant_id: input.tenantId,
      organization_id: first.organization_id,
    };
  return null;
}
