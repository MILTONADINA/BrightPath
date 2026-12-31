/**
 * J150, J151, J155, J156: what GET /me/capabilities shows a person the school
 * named for a qualification family, so the screen has a way in. Presentation
 * only: every route asks the stored nomination itself. None in a
 * release-restricted runtime; the id is PENDING REGISTRATION (ledger BM-242).
 */
import type { Prisma } from '@prisma/client';
import { approverOperation } from '../approver-grants/approver-families';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { QUALIFICATION_APPROVERS } from '../university/qualifications/qualification-contract';

export const QUALIFICATION_SCREEN_ID = 'BP-TERTIARY-QUAL-DRAFTLIST-001';

const restricted = () => isReleaseRestrictedRuntime(process.env);

export function qualificationRecordVocabulary(): string[] {
  return restricted() ? [] : [QUALIFICATION_SCREEN_ID];
}

const OPERATIONS = Object.values(QUALIFICATION_APPROVERS).map((family) =>
  approverOperation(family),
);

type GrantReader = Pick<
  Prisma.TransactionClient,
  'access_grants' | 'access_grant_revocations'
>;

export async function qualificationRecordPublishedTo(
  client: GrantReader,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
): Promise<string[]> {
  if (!actingSchoolId || !tenantId || !actorId || restricted()) return [];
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
    ? [QUALIFICATION_SCREEN_ID]
    : [];
}
