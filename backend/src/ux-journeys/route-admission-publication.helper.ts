/**
 * Feature 41 FR-009d and FR-009e (PROVISIONAL, ledger BM-126): what GET
 * /me/capabilities may show of an act a role grant or a nomination admits.
 * Presentation only: the guard decides every request, and both ask the same rule.
 */
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import {
  APPROVER_DUTY_FAMILIES,
  holdsSchoolRole,
  PENDING_SCHOOL_ADMISSIONS,
  type SchoolRoleClient,
} from '../auth/role-grants/pending-route-admissions';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type { PrismaService } from '../prisma/prisma.service';

const restricted = () => isReleaseRestrictedRuntime(process.env);
const pendingRows = () => Object.values(PENDING_SCHOOL_ADMISSIONS);

/** The pending vocabulary; none in a release-restricted runtime. */
export function pendingVocabulary(): string[] {
  return restricted() ? [] : pendingRows().map((row) => row.id);
}

/** The pending ids the person is answered at the school the session acts in. */
export async function pendingPublishedTo(
  client: SchoolRoleClient,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
): Promise<string[]> {
  if (!actingSchoolId || restricted()) return [];
  const scope = { tenantId, organizationId: actingSchoolId, actorId };
  const ids: string[] = [];
  for (const role of new Set(pendingRows().map((row) => row.role))) {
    if (!(await holdsSchoolRole(client, scope, role))) continue;
    ids.push(...pendingRows().flatMap((r) => (r.role === role ? [r.id] : [])));
  }
  return ids;
}

const families = () => Object.entries(APPROVER_DUTY_FAMILIES);

/** The approve duty of each family whose requirement row is listed. */
export function approverDutyVocabulary(
  listed: (row: RoleCapability) => boolean,
): [RoleCapability, RoleCapability][] {
  return families().flatMap(([, row]) =>
    listed(row) ? [[row, `${row}:APPROVE` as const]] : [],
  );
}

/**
 * The approve duties of a person the school has named, asked of the same
 * service the approval routes ask: live, unwithdrawn, a member of that school,
 * holding no duty the school forbids beside it.
 */
export async function approverDutiesOf(
  client: SchoolRoleClient,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
  listed: (row: RoleCapability) => boolean,
): Promise<RoleCapability[]> {
  if (!actingSchoolId) return [];
  const approvers = new NamedApproverService(client as PrismaService, {
    user: { tenant_id: tenantId },
  });
  const duties: RoleCapability[] = [];
  for (const [family, row] of families()) {
    if (!listed(row)) continue;
    if (await approvers.isNamedApprover(actingSchoolId, family, actorId))
      duties.push(`${row}:APPROVE`);
  }
  return duties;
}

/** The staging manifest path: nothing at all in a release-restricted runtime. */
export function stagingDutyVocabulary(
  projection: ReadonlySet<RoleCapability>,
): RoleCapability[] {
  if (restricted()) return [];
  return approverDutyVocabulary((row) => projection.has(row)).map((d) => d[1]);
}

export function stagingDutiesOf(
  client: SchoolRoleClient,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
  projection: ReadonlySet<RoleCapability>,
): Promise<RoleCapability[]> {
  if (restricted()) return Promise.resolve([]);
  return approverDutiesOf(client, tenantId, actingSchoolId, actorId, (row) =>
    projection.has(row),
  );
}
