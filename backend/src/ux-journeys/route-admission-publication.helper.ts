/**
 * Feature 41 FR-009d (PROVISIONAL, ledger BM-126): what GET
 * /me/capabilities may show of an act a role grant admits.
 * Presentation only: the guard decides every request, and both ask the same rule.
 */
import {
  holdsSchoolRole,
  PENDING_SCHOOL_ADMISSIONS,
  PENDING_SCREEN_ENTRIES,
  type SchoolRoleClient,
} from '../auth/role-grants/pending-route-admissions';
import { isStaffMemberOfSchool } from '../auth/role-grants/school-capability-holding.helper';
import { approverOperation } from '../approver-grants/approver-families';
import {
  nominations,
  type ApproverClient,
} from '../approver-grants/approver-grants-read.helper';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';

const restricted = () => isReleaseRestrictedRuntime(process.env);
const pendingRows = () => Object.values(PENDING_SCHOOL_ADMISSIONS);
const screenRows = () => Object.values(PENDING_SCREEN_ENTRIES);

type ScreenFamily =
  (typeof PENDING_SCREEN_ENTRIES)[keyof typeof PENDING_SCREEN_ENTRIES]['families'][number];

interface ScreenScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

type ScreenEntryClient = SchoolRoleClient &
  Pick<ApproverClient, 'access_grants' | 'access_grant_revocations'>;

/** A live approver nomination of one of the families, at this school. */
async function namedFor(
  client: ScreenEntryClient,
  scope: ScreenScope,
  families: readonly ScreenFamily[],
): Promise<boolean> {
  const { tenantId, organizationId, actorId } = scope;
  // Most people hold no nomination: one read answers them.
  const candidate = await client.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      principal_id: actorId,
      role: null,
      OR: families.map((family) => ({
        operations: { has: approverOperation(family) },
      })),
    },
    select: { id: true },
    take: 1,
  });
  if (candidate.length === 0) return false;
  const at = new Date();
  // A nomination outlives a departure; the entry does not.
  if (
    !(await isStaffMemberOfSchool(
      tenantId,
      organizationId,
      actorId,
      at,
      client,
    ))
  )
    return false;
  for (const family of families) {
    const live = await nominations(client, {
      tenantId,
      organizationId,
      family,
      at,
      personId: actorId,
    });
    if (live.length > 0) return true;
  }
  return false;
}

/** Page entries for a stored drafter grant or a live approver nomination. */
async function screenEntries(
  client: ScreenEntryClient,
  scope: ScreenScope,
  held: readonly string[],
): Promise<string[]> {
  const ids: string[] = [];
  for (const row of screenRows()) {
    if (
      row.capabilities.some((capability) => held.includes(capability)) ||
      (await namedFor(client, scope, row.families))
    )
      ids.push(row.id);
  }
  return ids;
}

/** The pending vocabulary; none in a release-restricted runtime. */
export function pendingVocabulary(): string[] {
  return restricted()
    ? []
    : [...new Set([...pendingRows(), ...screenRows()].map((row) => row.id))];
}

/** The pending ids the person is answered at the school the session acts in. */
export async function pendingPublishedTo(
  client: ScreenEntryClient,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
  /** The catalogued capabilities the adapter already reads at that school. */
  held: readonly string[] = [],
): Promise<string[]> {
  if (!actingSchoolId || restricted()) return [];
  const scope = { tenantId, organizationId: actingSchoolId, actorId };
  const ids = new Set<string>();
  for (const role of new Set(pendingRows().map((row) => row.role))) {
    if (!(await holdsSchoolRole(client, scope, role))) continue;
    for (const row of pendingRows()) if (row.role === role) ids.add(row.id);
  }
  return [...ids, ...(await screenEntries(client, scope, held))];
}
