/**
 * Feature 41 FR-009d (PROVISIONAL, ledger BM-126): what GET
 * /me/capabilities may show of an act a role grant admits.
 * Presentation only: the guard decides every request, and both ask the same rule.
 */
import {
  holdsSchoolRole,
  PENDING_SCHOOL_ADMISSIONS,
  type SchoolRoleClient,
} from '../auth/role-grants/pending-route-admissions';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';

const restricted = () => isReleaseRestrictedRuntime(process.env);
const pendingRows = () => Object.values(PENDING_SCHOOL_ADMISSIONS);

/** The pending vocabulary; none in a release-restricted runtime. */
export function pendingVocabulary(): string[] {
  return restricted() ? [] : [...new Set(pendingRows().map((row) => row.id))];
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
  const ids = new Set<string>();
  for (const role of new Set(pendingRows().map((row) => row.role))) {
    if (!(await holdsSchoolRole(client, scope, role))) continue;
    for (const row of pendingRows()) if (row.role === role) ids.add(row.id);
  }
  return [...ids];
}
