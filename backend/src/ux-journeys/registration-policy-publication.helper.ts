/**
 * J152-J159: what GET /me/capabilities shows a holder of a stored registration
 * policy grant, so the screen has a way in. Presentation only: every route
 * asks the stored grant itself. None in a release-restricted runtime, and the
 * id is PENDING REGISTRATION (ledger BM-242).
 */
import type { Prisma } from '@prisma/client';
import {
  APPROVER_FAMILIES,
  approverOperation,
} from '../approver-grants/approver-families';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';

export const REGISTRATION_POLICY_SCREEN_ID =
  'BP-TERTIARY-REGPOLICY-DRAFTLIST-001';

const restricted = () => isReleaseRestrictedRuntime(process.env);

export function registrationPolicyVocabulary(): string[] {
  return restricted() ? [] : [REGISTRATION_POLICY_SCREEN_ID];
}

const OPERATIONS = APPROVER_FAMILIES.filter((family) =>
  family.startsWith('tertiary.policy.'),
).map((family) => approverOperation(family));

type GrantReader = Pick<
  Prisma.TransactionClient,
  'access_grants' | 'access_grant_revocations'
>;

/** `held` are the school capabilities already answered at the acting school. */
export async function registrationPolicyPublishedTo(
  client: GrantReader,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
  held: readonly string[],
): Promise<string[]> {
  if (!actingSchoolId || !tenantId || !actorId || restricted()) return [];
  if (held.includes('tertiary.policy.publish'))
    return [REGISTRATION_POLICY_SCREEN_ID];
  const now = new Date();
  const school = { tenant_id: tenantId, organization_id: actingSchoolId };
  // A capped read can only hide the entry, never add it.
  const rows = await client.access_grants.findMany({
    where: {
      ...school,
      principal_id: actorId,
      scope_kind: 'SCHOOL',
      role: null,
      status: 'ACTIVE',
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { id: true, operations: true },
    take: 100,
  });
  const named = rows.filter((row) =>
    row.operations?.some((operation) => OPERATIONS.includes(operation)),
  );
  if (named.length === 0) return [];
  const revoked = await client.access_grant_revocations.findMany({
    where: { ...school, grant_id: { in: named.map((row) => row.id) } },
    select: { grant_id: true },
    take: 100,
  });
  const ended = new Set(revoked.map((row) => row.grant_id));
  return named.some((row) => !ended.has(row.id))
    ? [REGISTRATION_POLICY_SCREEN_ID]
    : [];
}
