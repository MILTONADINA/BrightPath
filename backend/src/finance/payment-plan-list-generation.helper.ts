import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  organizationScopeSql,
  paymentPlanInvoiceRelationMismatchSql,
  paymentPlanOrganizationSql,
} from './finance-organization-scope.helper';
import { paymentInvoiceRelationIntegrityFailure } from './payment-invoice-relation-identity.helper';
import {
  paymentPlanScheduleIntegrityFailure,
  paymentPlanSchedulePoisonExistsSql,
} from './payment-plan-schedule-integrity.helper';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw'>;

const EMPTY_GENERATION = 'd41d8cd98f00b204e9800998ecf8427e';

function relationPoisonExistsSql(
  tenantId: string,
  actorScope?: ActorOrganizationScope,
  planId?: string,
  studentId?: string,
): Prisma.Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM payment_plans p
    WHERE p.tenant_id = ${tenantId}::uuid
      AND p.deleted_at IS NULL
      ${planId ? Prisma.sql`AND p.id = ${planId}::uuid` : Prisma.empty}
      ${studentId ? Prisma.sql`AND p.student_id = ${studentId}::uuid` : Prisma.empty}
      ${organizationScopeSql(Prisma.sql`p.student_id`, actorScope)}
      ${paymentPlanInvoiceRelationMismatchSql(actorScope, tenantId)}
  )`;
}

function assertPaymentPlanCohortResult(row?: {
  poisoned_invoice_relation: boolean;
  poisoned_schedule: boolean;
}): void {
  if (row?.poisoned_invoice_relation) {
    paymentInvoiceRelationIntegrityFailure();
  }
  if (row?.poisoned_schedule) {
    paymentPlanScheduleIntegrityFailure('cohort');
  }
}

/** Guard complete/summary reads and any read-triggered reconciliation writes. */
export async function assertPaymentPlanCohortIntegrity(
  tx: QueryClient,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
  planId?: string,
  studentId?: string,
): Promise<void> {
  const rows = await tx.$queryRaw<
    Array<{
      poisoned_invoice_relation: boolean;
      poisoned_schedule: boolean;
    }>
  >(Prisma.sql`
    SELECT
      ${relationPoisonExistsSql(
        tenantId,
        actorScope,
        planId,
        studentId,
      )} AS poisoned_invoice_relation,
      ${paymentPlanSchedulePoisonExistsSql(
        tenantId,
        actorScope,
        planId,
        studentId,
      )} AS poisoned_schedule
  `);
  assertPaymentPlanCohortResult(rows[0]);
}

/** Fingerprint every value emitted by the detailed plan list and its schedule. */
export async function paymentPlanListGeneration(
  tx: QueryClient,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
): Promise<string> {
  const rows = await tx.$queryRaw<
    Array<{
      generation: string;
      poisoned_invoice_relation: boolean;
      poisoned_schedule: boolean;
    }>
  >(Prisma.sql`
    SELECT md5(COALESCE(string_agg(
      jsonb_build_array(
        p.id, p.total_amount::text, p.currency, p.status,
        p.installments_count, p.frequency,
        p.student_id, p.created_at::text, p.updated_at::text,
        plan_student.first_name, plan_student.last_name,
        plan_student.admission_number,
        COALESCE(plan_schedule.rows, '[]'::jsonb)
      )::text,
      E'\n' ORDER BY p.created_at DESC, p.id DESC
    ), '')) AS generation,
    ${relationPoisonExistsSql(
      tenantId,
      actorScope,
    )} AS poisoned_invoice_relation,
    ${paymentPlanSchedulePoisonExistsSql(
      tenantId,
      actorScope,
    )} AS poisoned_schedule
    FROM payment_plans p
    JOIN students plan_student
      ON plan_student.id = p.student_id
      AND plan_student.tenant_id = p.tenant_id
    LEFT JOIN LATERAL (
      SELECT jsonb_agg(
        jsonb_build_array(
          installment.id, installment.installment_number,
          installment.amount::text, installment.due_date::text,
          installment.status, installment.paid_date::text,
          installment.paid_amount::text, installment.payment_id
        ) ORDER BY installment.installment_number, installment.id
      ) AS rows
      FROM payment_installments installment
      WHERE installment.payment_plan_id = p.id
        AND installment.tenant_id = p.tenant_id
        AND installment.deleted_at IS NULL
    ) plan_schedule ON TRUE
    WHERE p.tenant_id = ${tenantId}::uuid
      AND p.deleted_at IS NULL
      ${paymentPlanOrganizationSql(actorScope, tenantId)}
  `);
  assertPaymentPlanCohortResult(rows[0]);
  return rows[0]?.generation ?? EMPTY_GENERATION;
}

export { EMPTY_GENERATION as EMPTY_PAYMENT_PLAN_GENERATION };
