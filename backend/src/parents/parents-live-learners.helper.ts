import type { Prisma } from '@prisma/client';
import {
  identityRelationshipsEnabled,
  resolveLiveLearnerSet,
  resolvePrincipalParties,
} from '../identity/learner-relationship-live-set.helper';
import type { RelationshipPurpose } from '../identity/learner-relationship.rules';
import {
  resolvePayerObligationItems,
  type PayerItemsReader,
  type PayerObligationView,
} from '../identity/learner-relationship-payer-items.helper';

/**
 * Feature 21 rollout step 5 on the parent read paths (FR-012, FR-018,
 * US-21.8): children, linked-students, children/active and the
 * guardian-derived payment read.
 *
 * Flag identity.relationships OFF (default): every function here returns the
 * legacy answer unchanged, so the legacy student_guardians behaviour is
 * byte-for-byte what it was.
 *
 * Flag ON: the live learner_relationships set for the parent principal is
 * resolved at request time and intersected with the legacy links. The new
 * table can therefore only REMOVE a learner (revoked, expired, disputed or
 * never backfilled) and never add one while student_guardians remains the
 * projection source, which keeps step 5 reversible by flag. A revocation is
 * observed by the next request on each path; nothing is cached.
 */

type LiveReader = Pick<
  Prisma.TransactionClient,
  'learner_relationships' | 'guardians' | 'organizations'
>;

/** Leaf schools of one tenant enumerated for a self-access parent read. */
const MAX_TENANT_ORGANIZATIONS = 500;

/**
 * The parent's own read carries no school list (it is not an admin bypass);
 * the explicit school predicate is then the tenant's own organizations, read
 * with a tenant predicate. Admin reads pass their accepted school list.
 */
export async function parentReadOrganizationIds(
  reader: Pick<Prisma.TransactionClient, 'organizations'>,
  tenantId: string,
  organizationIds: readonly string[] | undefined,
): Promise<string[]> {
  if (organizationIds) return [...organizationIds];
  const rows = await reader.organizations.findMany({
    where: { tenant_id: tenantId },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: MAX_TENANT_ORGANIZATIONS,
  });
  return rows.map((r) => r.id);
}

/** Live learner ids for the parent principal and one purpose, now. */
export async function liveParentLearnerIds(
  reader: LiveReader,
  tenantId: string,
  parentUserId: string,
  organizationIds: readonly string[] | undefined,
  purpose: RelationshipPurpose,
  at: Date = new Date(),
): Promise<string[]> {
  const [parties, orgs] = await Promise.all([
    resolvePrincipalParties(reader, tenantId, parentUserId),
    parentReadOrganizationIds(reader, tenantId, organizationIds),
  ]);
  return resolveLiveLearnerSet(reader, {
    tenantId,
    organizationIds: orgs,
    parties,
    purpose,
    at,
  });
}

/**
 * Prisma `where` fragment for a student_guardians read. Flag off: `{}` (no
 * change). Flag on: `student_id IN (live guardian-purpose learners)`; an empty
 * live set matches nothing.
 */
export async function liveGuardianLinkWhere(
  reader: LiveReader,
  tenantId: string,
  parentUserId: string,
  organizationIds: readonly string[] | undefined,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<{ student_id?: { in: string[] } }> {
  if (!identityRelationshipsEnabled(env)) return {};
  const ids = await liveParentLearnerIds(
    reader,
    tenantId,
    parentUserId,
    organizationIds,
    'guardian',
  );
  return { student_id: { in: ids } };
}

/**
 * Guardian-derived payment read (financial-child-scope.helper childStudentIds
 * and payments-scope.util resolveAccessibleStudentIds): narrow ONLY the
 * guardian-derived learner ids to those the principal holds a live `payer`
 * relationship for (PURPOSE_PROJECTIONS: delegated_obligations belongs to the
 * payer purpose; a guardian relationship unlocks only the learner summary).
 * The caller's own student rows are not guardian-derived and are untouched by
 * the caller. Flag off: the input is returned unchanged.
 */
export async function narrowGuardianDerivedPaymentStudentIds(
  reader: LiveReader,
  tenantId: string,
  userId: string,
  guardianDerivedStudentIds: readonly string[],
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<string[]> {
  if (!identityRelationshipsEnabled(env)) return [...guardianDerivedStudentIds];
  if (guardianDerivedStudentIds.length === 0) return [];
  const live = new Set(
    await liveParentLearnerIds(reader, tenantId, userId, undefined, 'payer'),
  );
  return guardianDerivedStudentIds.filter((id) => live.has(id));
}

/**
 * FR-021 / US-21.9 payer per-item read for one signed-in principal: resolves
 * the principal's own party records and the tenant's leaf schools on the
 * server, then answers each obligation item with the item or a visible
 * per-item refusal. Flag off: null (callers keep the legacy read unchanged).
 */
export async function parentPayerObligationView(
  reader: LiveReader & PayerItemsReader,
  tenantId: string,
  userId: string,
  organizationIds: readonly string[] | undefined,
  options: { invoiceIds?: readonly string[]; cursor?: string; at?: Date } = {},
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<PayerObligationView | null> {
  if (!identityRelationshipsEnabled(env)) return null;
  const [parties, orgs] = await Promise.all([
    resolvePrincipalParties(reader, tenantId, userId),
    parentReadOrganizationIds(reader, tenantId, organizationIds),
  ]);
  return resolvePayerObligationItems(
    reader,
    {
      tenantId,
      organizationIds: orgs,
      parties,
      invoiceIds: options.invoiceIds,
      cursor: options.cursor,
      at: options.at,
    },
    env,
  );
}
