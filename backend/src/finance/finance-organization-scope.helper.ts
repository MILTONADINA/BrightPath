import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * Finance records carry their school on invoices/payments, while refunds
 * inherit it through their immutable payment relation. Undefined is retained
 * only for non-HTTP/internal compatibility callers; guarded HTTP routes always
 * pass the scope produced from the rows that authorized that route.
 */
export function invoiceOrganizationWhere(
  scope?: ActorOrganizationScope,
): Prisma.invoicesWhereInput {
  if (!scope || scope.tenantWide) return {};
  return {
    AND: [
      {
        OR: [
          { organization_id: { in: scope.organizationIds } },
          {
            organization_id: null,
            students: {
              is: { organization_id: { in: scope.organizationIds } },
            },
          },
        ],
      },
    ],
  };
}

export function paymentOrganizationWhere(
  scope?: ActorOrganizationScope,
): Prisma.paymentsWhereInput {
  if (!scope || scope.tenantWide) return {};
  return {
    AND: [
      {
        OR: [
          { organization_id: { in: scope.organizationIds } },
          {
            organization_id: null,
            students: {
              is: { organization_id: { in: scope.organizationIds } },
            },
          },
        ],
      },
    ],
  };
}

export function studentOrganizationWhere(
  scope?: ActorOrganizationScope,
): Prisma.studentsWhereInput {
  if (!scope || scope.tenantWide) return {};
  return { organization_id: { in: scope.organizationIds } };
}

export function paymentPlanOrganizationWhere(
  scope?: ActorOrganizationScope,
): Prisma.payment_plansWhereInput {
  const studentWhere = studentOrganizationWhere(scope);
  return Object.keys(studentWhere).length
    ? { students: { is: studentWhere } }
    : {};
}

export function refundOrganizationWhere(
  scope?: ActorOrganizationScope,
): Prisma.refundsWhereInput {
  const paymentWhere = paymentOrganizationWhere(scope);
  return Object.keys(paymentWhere).length
    ? { payments: { is: paymentWhere } }
    : {};
}

function organizationScopeSql(
  organizationColumn: Prisma.Sql,
  studentIdColumn: Prisma.Sql,
  scope?: ActorOrganizationScope,
): Prisma.Sql {
  if (!scope || scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  const ids = scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`);
  return Prisma.sql`AND (
    ${organizationColumn} IN (${Prisma.join(ids)})
    OR (
      ${organizationColumn} IS NULL
      AND EXISTS (
        SELECT 1 FROM students scope_student
        WHERE scope_student.id = ${studentIdColumn}
          AND scope_student.organization_id IN (${Prisma.join(ids)})
      )
    )
  )`;
}

/** Scope a raw-query row whose organization id is already authoritative. */
export function organizationIdScopeSql(
  organizationColumn: Prisma.Sql,
  scope?: ActorOrganizationScope,
): Prisma.Sql {
  if (!scope || scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  const ids = scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`);
  return Prisma.sql`AND ${organizationColumn} IN (${Prisma.join(ids)})`;
}

/** Scope a payment-plan raw query through its authoritative student school. */
export function paymentPlanOrganizationSql(
  scope?: ActorOrganizationScope,
): Prisma.Sql {
  if (!scope || scope.tenantWide) return Prisma.empty;
  return Prisma.sql`AND EXISTS (
    SELECT 1 FROM students scope_plan_student
    WHERE scope_plan_student.id = p.student_id
      AND scope_plan_student.tenant_id = p.tenant_id
      ${organizationIdScopeSql(
        Prisma.sql`scope_plan_student.organization_id`,
        scope,
      )}
  )`;
}

/** Raw-query counterparts for the few locked/aggregate reads using SQL. */
export function invoiceOrganizationSql(
  scope?: ActorOrganizationScope,
): Prisma.Sql {
  return organizationScopeSql(
    Prisma.sql`i.organization_id`,
    Prisma.sql`i.student_id`,
    scope,
  );
}

export function paymentOrganizationSql(
  scope?: ActorOrganizationScope,
): Prisma.Sql {
  return organizationScopeSql(
    Prisma.sql`p.organization_id`,
    Prisma.sql`p.student_id`,
    scope,
  );
}
