import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { DIET_LIMIT_MIGRATION } from './boarding-diet-limit-authority.helper';
import { boardingOrganizationScopeSql } from './boarding-organization-scope.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

const PAGE_SIZE = 100;

/**
 * Feature 06 FR-014 DL-5: distinct live learners per current guardian
 * declaration, letter case ignored. A declaration counts only while the learner
 * is still in the school it was made to. No clinical record is read.
 *
 * Every limit is returned: the read pages by the lower-cased text until a short
 * page, and a failed page fails the whole read. A cut list would hide a limit,
 * an allergy among them, from the kitchen.
 */
export async function summariseDeclaredDietLimits(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const organizationScope = boardingOrganizationScopeSql(
    Prisma.sql`s.organization_id`,
    scope,
  );
  const limits: Array<{ type: string; count: number }> = [];
  let after: string | undefined;
  for (;;) {
    const cursor =
      after === undefined
        ? Prisma.empty
        : Prisma.sql`AND lower(d.diet_limit) > ${after}`;
    const rows = await requireAppliedSchema(
      'Boarding diet limits',
      DIET_LIMIT_MIGRATION,
      () =>
        prisma.$queryRaw<
          Array<{ key: string; type: string; count: bigint }>
        >(Prisma.sql`
      SELECT
        lower(d.diet_limit) AS key,
        min(d.diet_limit) AS type,
        count(DISTINCT d.student_id) AS count
      FROM public.boarding_diet_limits d
      JOIN public.students s
        ON s.id = d.student_id
       AND s.tenant_id = ${tenantId}::uuid
       AND s.organization_id = d.organization_id
       AND s.deleted_at IS NULL
      WHERE d.tenant_id = ${tenantId}::uuid
        ${organizationScope}
        AND d.withdrawn_at IS NULL
        ${cursor}
      GROUP BY lower(d.diet_limit)
      ORDER BY key ASC
      LIMIT ${PAGE_SIZE}
    `),
    );
    assertMaterializationWithinLimit(
      limits.length,
      rows.length,
      'Boarding diet limits',
    );
    for (const row of rows) {
      limits.push({ type: row.type, count: Number(row.count) });
    }
    if (rows.length < PAGE_SIZE) break;
    after = rows[rows.length - 1].key;
  }
  // Most learners first; the sort is stable, so ties keep the database order.
  return limits.sort((a, b) => b.count - a.count);
}
