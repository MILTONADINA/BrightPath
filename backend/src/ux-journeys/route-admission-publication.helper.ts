/**
 * Feature 41 FR-009d (PROVISIONAL, ledger BM-126): what GET
 * /me/capabilities may show of an act a role grant admits.
 * Presentation only: the guard decides every request, and both ask the same rule.
 *
 * Feature 41 FR-009e (PROVISIONAL, ledger BM-126): what GET /me/capabilities may
 * show of an approval a school nomination admits. Presentation only: the guard
 * decides every request, and both ask the same rule.
 */
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  APPROVER_DUTY_FAMILIES,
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
import type { SchoolCapabilityClient } from '../auth/role-grants/school-capability-grants.helper';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type { PrismaService } from '../prisma/prisma.service';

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

type DutyFamily = keyof typeof APPROVER_DUTY_FAMILIES;
/** Typed keys, so the approver family census can read what is asked (FR-029). */
const families = () =>
  (Object.keys(APPROVER_DUTY_FAMILIES) as DutyFamily[]).map((family) => ({
    family,
    id: APPROVER_DUTY_FAMILIES[family].id,
  }));
const dutyOf = (id: string) => `${id}:APPROVE`;

/** Each family's row and approve duty, where the row is listed. */
export function approverDutyVocabulary(
  listed: (row: string) => boolean,
): [string, string][] {
  return families().flatMap(({ id }) => (listed(id) ? [[id, dutyOf(id)]] : []));
}

/**
 * The approve duties of a person the school has named, asked of the same
 * service the approval routes ask: live, unwithdrawn, a member of that school,
 * holding no duty the school forbids beside it.
 */
export async function approverDutiesOf(
  client: SchoolCapabilityClient,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
  listed: (row: string) => boolean,
): Promise<string[]> {
  if (!actingSchoolId) return [];
  const approvers = new NamedApproverService(client as PrismaService, {
    user: { tenant_id: tenantId },
  });
  const duties: string[] = [];
  for (const { family, id } of families()) {
    if (!listed(id)) continue;
    if (await approvers.isNamedApprover(actingSchoolId, family, actorId))
      duties.push(dutyOf(id));
  }
  return duties;
}

/**
 * The staging path: the id is pending registration, so no manifest can name it.
 * Nothing at all in a release-restricted runtime.
 */
export function stagingDutyVocabulary(): string[] {
  return isReleaseRestrictedRuntime(process.env)
    ? []
    : approverDutyVocabulary(() => true).map(([, duty]) => duty);
}

export function stagingDutiesOf(
  client: SchoolCapabilityClient,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
): Promise<string[]> {
  if (isReleaseRestrictedRuntime(process.env)) return Promise.resolve([]);
  return approverDutiesOf(
    client,
    tenantId,
    actingSchoolId,
    actorId,
    () => true,
  );
}
