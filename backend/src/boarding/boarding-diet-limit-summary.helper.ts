import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { DIET_LIMIT_MIGRATION } from './boarding-diet-limit-authority.helper';
import { boardingOrganizationScopeSql } from './boarding-organization-scope.helper';

/**
 * Feature 06 FR-014 DL-5: distinct live learners per current guardian
 * declaration, letter case ignored. A declaration counts only while the learner
 * is still in the school it was made to. No clinical record is read.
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
  const rows = await requireAppliedSchema(
    'Boarding diet limits',
    DIET_LIMIT_MIGRATION,
    () =>
      prisma.$queryRaw<Array<{ type: string; count: bigint }>>(Prisma.sql`
      SELECT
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
      GROUP BY lower(d.diet_limit)
      ORDER BY count DESC, type ASC
      LIMIT 100
    `),
  );
  return rows.map((r) => ({ type: r.type, count: Number(r.count) }));
}
