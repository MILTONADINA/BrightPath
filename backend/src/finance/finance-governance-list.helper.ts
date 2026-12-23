import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  type CreatedAtCursor,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { organizationIdScopeSql } from './finance-organization-scope.helper';
import { procurementOrganizationWhere } from './procurement-organization-scope.helper';
import type { GovernanceDraft } from './finance-governance-contract.helper';
import {
  type FinanceGovernanceDb,
  type FinanceGovernanceReader,
  readableDraftSql,
} from './finance-governance-store.helper';

type ListedDraft = GovernanceDraft & {
  organization_id: string;
  created_at: Date;
};

function afterCursor(tenantId: string, cursor: CreatedAtCursor): Prisma.Sql {
  const row = Prisma.sql`(SELECT c.created_at, c.id
    FROM public.finance_governance_drafts c
    WHERE c.tenant_id = ${tenantId}::uuid AND c.id = ${cursor.id}::uuid)`;
  return cursor.inclusive
    ? Prisma.sql`AND (d.created_at, d.id) <= ${row}`
    : Prisma.sql`AND (d.created_at, d.id) < ${row}`;
}

/** At most 100 drafts per page, newest first, inside the caller's schools and
 * only the families the reader holds a school grant for. */
export async function listGovernanceDrafts(
  db: FinanceGovernanceDb,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  query: { limit?: number; after?: string },
  reader: FinanceGovernanceReader,
  now: Date = new Date(),
) {
  procurementOrganizationWhere(scope); // refuses an absent scope
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
  const cursor = decodeCreatedAtCursor(query.after);
  const inScope = Prisma.sql`FROM public.finance_governance_drafts d
    WHERE d.tenant_id = ${tenantId}::uuid
      ${organizationIdScopeSql(Prisma.sql`d.organization_id`, scope)}
      ${readableDraftSql(tenantId, reader, now)}`;
  const [total, rows] = await Promise.all([
    db.$queryRaw<{ total: number }[]>(
      Prisma.sql`SELECT COUNT(*)::int AS total ${inScope}`,
    ),
    db.$queryRaw<ListedDraft[]>(Prisma.sql`
      SELECT d.id, d.organization_id, d.family, d.subject_ref, d.content,
             d.created_by, d.created_at ${inScope}
      ${cursor ? afterCursor(tenantId, cursor) : Prisma.empty}
      ORDER BY d.created_at DESC, d.id DESC LIMIT ${limit + 1}`),
  ]);
  const page = toCursorPage(rows, limit, total[0]?.total ?? 0);
  return { ...page, pagination: 'LIVE_KEYSET' as const };
}
