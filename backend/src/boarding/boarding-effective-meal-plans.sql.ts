import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * A view row needs an identity distinct from its physical source row. One
 * global default is materialized once per authorized school, so `meal.id`
 * alone is deliberately not unique in a multi-school response.
 */
function effectiveMealIdentitySql(
  effectiveOrganizationId: Prisma.Sql,
): Prisma.Sql {
  return Prisma.sql`
    meal.id AS source_id,
    CASE WHEN meal.organization_id IS NULL
      THEN 'global_default' ELSE 'school_override' END AS source_kind,
    concat(
      CASE WHEN meal.organization_id IS NULL
        THEN 'global_default' ELSE 'school_override' END,
      ':', meal.id::text, ':',
      COALESCE((${effectiveOrganizationId})::text, 'tenant')
    ) AS effective_id
  `;
}

/**
 * Effective meal plans for a caller's immutable organization scope.
 *
 * A nullable row is one default per authorized school. A school-owned row with
 * the same (date, meal_type) replaces that school's copy only. Tenant-wide
 * administrators see physical rows, with ownership/default provenance intact.
 */
export function effectiveMealPlansSql(
  tenantId: string,
  scope: ActorOrganizationScope,
  schoolOverridesTable: Prisma.Sql,
): Prisma.Sql {
  const sources = Prisma.sql`
    SELECT global_plan.* FROM public.meal_plans global_plan
    UNION ALL
    SELECT * FROM ${schoolOverridesTable}
  `;
  if (scope.tenantWide) {
    return Prisma.sql`
      SELECT meal.*,
        ${effectiveMealIdentitySql(Prisma.sql`meal.organization_id`)},
        meal.organization_id AS effective_organization_id,
        (meal.organization_id IS NULL) AS is_global_default
      FROM (${sources}) meal
      WHERE meal.tenant_id = ${tenantId}::uuid
    `;
  }
  if (scope.organizationIds.length === 0) {
    return Prisma.sql`
      SELECT meal.*,
        ${effectiveMealIdentitySql(Prisma.sql`NULL::uuid`)},
        NULL::uuid AS effective_organization_id,
        false AS is_global_default
      FROM (${sources}) meal
      WHERE meal.tenant_id = ${tenantId}::uuid AND FALSE
    `;
  }

  const organizations = Prisma.join(scope.organizationIds);
  return Prisma.sql`
    SELECT meal.*,
      ${effectiveMealIdentitySql(Prisma.sql`meal.organization_id`)},
      meal.organization_id AS effective_organization_id,
      false AS is_global_default
    FROM (${sources}) meal
    WHERE meal.tenant_id = ${tenantId}::uuid
      AND meal.organization_id = ANY(ARRAY[${organizations}]::uuid[])

    UNION ALL

    SELECT meal.*,
      ${effectiveMealIdentitySql(Prisma.sql`authorized.organization_id`)},
      authorized.organization_id AS effective_organization_id,
      true AS is_global_default
    FROM (${sources}) meal
    CROSS JOIN unnest(ARRAY[${organizations}]::uuid[])
      AS authorized(organization_id)
    WHERE meal.tenant_id = ${tenantId}::uuid
      AND meal.organization_id IS NULL
      AND NOT EXISTS (
        SELECT 1
        FROM (${sources}) school_override
        WHERE school_override.tenant_id = meal.tenant_id
          AND school_override.organization_id = authorized.organization_id
          AND school_override.date = meal.date
          AND school_override.meal_type = meal.meal_type
      )
  `;
}
