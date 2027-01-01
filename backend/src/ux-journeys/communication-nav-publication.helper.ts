/**
 * Feature 09 J010 (PROVISIONAL b1229): the ids the portal asks for its audience
 * and quiet-hours entries, on the staging projection only. Presentation only:
 * the routes' guards and services decide every request.
 */
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { NAMED_SIGNER_SCREENS } from '../auth/role-grants/pending-route-admissions';
import type { SchoolCapabilityClient } from '../auth/role-grants/school-capability-grants.helper';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type { PrismaService } from '../prisma/prisma.service';

const DRAFTER_CAPABILITY = 'communication.dispatch';
const DRAFT_IDS = [
  'BP-COMMS-AUDIENCE-DRAFT-001',
  'BP-COMMS-QUIET-HOURS-DRAFT-001',
];
const SIGNER_IDS = (
  Object.keys(NAMED_SIGNER_SCREENS) as (keyof typeof NAMED_SIGNER_SCREENS)[]
).map((family) => ({ family, id: NAMED_SIGNER_SCREENS[family].id }));

export function communicationNavVocabulary(): string[] {
  return isReleaseRestrictedRuntime(process.env)
    ? []
    : [...DRAFT_IDS, ...SIGNER_IDS.map((signer) => signer.id)];
}

/** `named` are the capabilities the caller holds by name at the acting school. */
export async function communicationNavOf(
  client: SchoolCapabilityClient,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
  named: readonly string[],
): Promise<string[]> {
  if (!actingSchoolId || isReleaseRestrictedRuntime(process.env)) return [];
  const approvers = new NamedApproverService(client as PrismaService, {
    user: { tenant_id: tenantId },
  });
  const ids = named.includes(DRAFTER_CAPABILITY) ? [...DRAFT_IDS] : [];
  for (const { family, id } of SIGNER_IDS)
    if (await approvers.isNamedApprover(actingSchoolId, family, actorId))
      ids.push(id);
  return ids;
}
