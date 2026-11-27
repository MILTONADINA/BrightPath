import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { organizationScopeSql } from './finance-organization-scope.helper';
import {
  lockAndAssertInvoiceRelations,
  lockFinanceTenantWriter,
} from './finance-exact-relation-guard.helper';
import { assertPaymentPlanCohortIntegrity } from './payment-plan-list-generation.helper';
import { usageCounterBigInt } from './usage-counter-value.helper';

export type LockedPaymentPlan = {
  id: string;
  status: string;
  invoice_id: string | null;
  student_id: string;
  currency: string;
  organization_id: string | null;
};

/** Lock and prove one plan, its whole schedule, student, and optional invoice. */
export async function lockAndAssertPaymentPlanRelations(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    planId: string;
    context: string;
    actorScope?: ActorOrganizationScope;
  },
): Promise<LockedPaymentPlan> {
  await lockFinanceTenantWriter(tx, args.tenantId);
  const rows = await tx.$queryRaw<
    Array<
      LockedPaymentPlan & {
        plans: unknown;
        students: unknown;
        installments: unknown;
      }
    >
  >(Prisma.sql`
    WITH locked_plan AS MATERIALIZED (
      SELECT plan.id, plan.status, plan.invoice_id, plan.student_id,
             plan.currency
      FROM public.payment_plans AS plan
      WHERE plan.id = ${args.planId}::uuid
        AND plan.tenant_id = ${args.tenantId}::uuid
        AND plan.deleted_at IS NULL
        ${organizationScopeSql(Prisma.sql`plan.student_id`, args.actorScope)}
      FOR UPDATE OF plan
    ),
    locked_student AS MATERIALIZED (
      SELECT student.id, student.organization_id, student.profile_id
      FROM public.students AS student
      JOIN locked_plan AS plan ON plan.student_id = student.id
      FOR UPDATE OF student
    ),
    locked_student_organization AS MATERIALIZED (
      SELECT organization.id
      FROM public.organizations AS organization
      JOIN locked_student AS student
        ON student.organization_id = organization.id
      FOR UPDATE OF organization
    ),
    locked_student_profile AS MATERIALIZED (
      SELECT profile.id
      FROM public.profiles AS profile
      JOIN locked_student AS student ON student.profile_id = profile.id
      FOR UPDATE OF profile
    ),
    locked_installments AS MATERIALIZED (
      SELECT installment.id
      FROM public.payment_installments AS installment
      JOIN locked_plan AS plan ON installment.payment_plan_id = plan.id
      FOR UPDATE OF installment
    )
    SELECT plan.id, plan.status, plan.invoice_id, plan.student_id,
           plan.currency, student.organization_id,
           (SELECT count(*) FROM locked_plan) AS plans,
           (SELECT count(*) FROM locked_student) AS students,
           (SELECT count(*) FROM locked_installments) AS installments
    FROM locked_plan AS plan
    LEFT JOIN locked_student AS student ON student.id = plan.student_id
  `);
  const plan = rows[0];
  if (usageCounterBigInt(plan?.plans ?? 0n) !== 1n) {
    throw new NotFoundException(`Payment plan ${args.planId} not found`);
  }
  if (plan.invoice_id) {
    await lockAndAssertInvoiceRelations(tx, {
      tenantId: args.tenantId,
      invoiceId: plan.invoice_id,
      context: `${args.context} invoice`,
      actorScope: args.actorScope,
    });
  }
  await assertPaymentPlanCohortIntegrity(
    tx,
    args.tenantId,
    args.actorScope,
    args.planId,
  );
  return plan;
}
