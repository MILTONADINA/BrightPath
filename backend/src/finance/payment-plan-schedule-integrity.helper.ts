import { Prisma } from '@prisma/client';
import {
  isSupportedCurrencyCode,
  SUPPORTED_ISO_4217_CURRENCIES,
} from '../common/iso-currency';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentPlanOrganizationSql } from './finance-organization-scope.helper';

const PLAN_STATUS_VALUES = ['active', 'completed', 'cancelled'] as const;
const INSTALLMENT_STATUS_VALUES = ['pending', 'paid', 'overdue'] as const;
const FREQUENCY_VALUES = ['monthly', 'weekly', 'termly'] as const;
const PLAN_STATUSES = new Set<string>(PLAN_STATUS_VALUES);
const INSTALLMENT_STATUSES = new Set<string>(INSTALLMENT_STATUS_VALUES);
const FREQUENCIES = new Set<string>(FREQUENCY_VALUES);

type ExactMoney = Prisma.Decimal | string | number;

export type PaymentPlanScheduleIntegrityInput = {
  id: string;
  tenant_id: string;
  total_amount: ExactMoney;
  currency: string;
  installments_count: number;
  frequency: string;
  status: string;
  payment_installments: Array<{
    id: string;
    tenant_id: string | null;
    payment_plan_id: string;
    installment_number: number;
    due_date: Date;
    amount: ExactMoney;
    status: string;
    paid_date?: Date | null;
  }>;
};

export function paymentPlanScheduleIntegrityFailure(planId: string): never {
  throw new DomainException(
    ErrorCode.INTERNAL_ERROR,
    `Payment plan ${planId} cannot be reported: its schedule or vocabulary is inconsistent`,
  );
}

function validDate(value: Date): boolean {
  return value instanceof Date && Number.isFinite(value.getTime());
}

/** Prove the stored plan and its complete ordered schedule before reporting it. */
export function assertPaymentPlanScheduleIntegrity(
  plan: PaymentPlanScheduleIntegrityInput,
): void {
  try {
    const totalAmount = new Prisma.Decimal(plan.total_amount);
    const schedule = plan.payment_installments;
    const ids = new Set(schedule.map((item) => item.id));
    const scheduleTotal = schedule.reduce(
      (sum, item) => sum.plus(new Prisma.Decimal(item.amount)),
      new Prisma.Decimal(0),
    );
    const valid =
      Number.isInteger(plan.installments_count) &&
      plan.installments_count >= 1 &&
      plan.installments_count <= 60 &&
      totalAmount.greaterThan(0) &&
      schedule.length === plan.installments_count &&
      ids.size === schedule.length &&
      schedule.every(
        (item, index) =>
          item.tenant_id === plan.tenant_id &&
          item.payment_plan_id === plan.id &&
          item.installment_number === index + 1 &&
          validDate(item.due_date) &&
          new Prisma.Decimal(item.amount).greaterThan(0) &&
          INSTALLMENT_STATUSES.has(item.status) &&
          (item.status === 'paid'
            ? validDate(item.paid_date as Date)
            : item.paid_date == null),
      ) &&
      scheduleTotal.equals(totalAmount) &&
      PLAN_STATUSES.has(plan.status) &&
      (plan.status !== 'completed' ||
        schedule.every((item) => item.status === 'paid')) &&
      FREQUENCIES.has(plan.frequency) &&
      /^[A-Z]{3}$/.test(plan.currency) &&
      isSupportedCurrencyCode(plan.currency);
    if (!valid) paymentPlanScheduleIntegrityFailure(plan.id);
  } catch (error) {
    if (error instanceof DomainException) throw error;
    paymentPlanScheduleIntegrityFailure(plan.id);
  }
}

/**
 * Detect any scoped plan whose complete stored schedule would fail the same
 * invariants as an emitted row. This executes inside the generation query so
 * a poisoned plan beyond the current page cannot leak false counts/statuses.
 */
export function paymentPlanSchedulePoisonExistsSql(
  tenantId: string,
  actorScope?: ActorOrganizationScope,
  planId?: string,
  studentId?: string,
): Prisma.Sql {
  const currencies = SUPPORTED_ISO_4217_CURRENCIES.map(
    (currency) => Prisma.sql`${currency}`,
  );
  return Prisma.sql`EXISTS (
    SELECT 1 FROM payment_plans p
    WHERE p.tenant_id = ${tenantId}::uuid
      AND p.deleted_at IS NULL
      ${planId ? Prisma.sql`AND p.id = ${planId}::uuid` : Prisma.empty}
      ${studentId ? Prisma.sql`AND p.student_id = ${studentId}::uuid` : Prisma.empty}
      ${paymentPlanOrganizationSql(actorScope, tenantId)}
      AND (
        p.installments_count NOT BETWEEN 1 AND 60
        OR p.total_amount <= 0
        OR p.status NOT IN (${Prisma.join([...PLAN_STATUS_VALUES])})
        OR (
          p.status = 'completed'
          AND EXISTS (
            SELECT 1 FROM payment_installments integrity_installment
            WHERE integrity_installment.payment_plan_id = p.id
              AND integrity_installment.tenant_id = p.tenant_id
              AND integrity_installment.deleted_at IS NULL
              AND integrity_installment.status IS DISTINCT FROM 'paid'
          )
        )
        OR p.frequency NOT IN (${Prisma.join([...FREQUENCY_VALUES])})
        OR p.currency NOT IN (${Prisma.join(currencies)})
        OR EXISTS (
          SELECT 1 FROM payment_installments integrity_installment
          WHERE integrity_installment.payment_plan_id = p.id
            AND integrity_installment.deleted_at IS NULL
            AND integrity_installment.tenant_id IS DISTINCT FROM p.tenant_id
        )
        OR (
          SELECT COUNT(*)::int
          FROM payment_installments integrity_installment
          WHERE integrity_installment.payment_plan_id = p.id
            AND integrity_installment.tenant_id = p.tenant_id
            AND integrity_installment.deleted_at IS NULL
        ) <> p.installments_count
        OR EXISTS (
          SELECT 1 FROM payment_installments integrity_installment
          WHERE integrity_installment.payment_plan_id = p.id
            AND integrity_installment.tenant_id = p.tenant_id
            AND integrity_installment.deleted_at IS NULL
            AND (
              integrity_installment.amount <= 0
              OR integrity_installment.status NOT IN (${Prisma.join([
                ...INSTALLMENT_STATUS_VALUES,
              ])})
              OR (
                integrity_installment.status = 'paid'
                AND integrity_installment.paid_date IS NULL
              )
              OR (
                integrity_installment.status <> 'paid'
                AND integrity_installment.paid_date IS NOT NULL
              )
            )
        )
        OR (
          SELECT COUNT(DISTINCT integrity_installment.installment_number)::int
          FROM payment_installments integrity_installment
          WHERE integrity_installment.payment_plan_id = p.id
            AND integrity_installment.tenant_id = p.tenant_id
            AND integrity_installment.deleted_at IS NULL
        ) <> p.installments_count
        OR (
          SELECT COALESCE(MIN(integrity_installment.installment_number), 0)
          FROM payment_installments integrity_installment
          WHERE integrity_installment.payment_plan_id = p.id
            AND integrity_installment.tenant_id = p.tenant_id
            AND integrity_installment.deleted_at IS NULL
        ) <> 1
        OR (
          SELECT COALESCE(MAX(integrity_installment.installment_number), 0)
          FROM payment_installments integrity_installment
          WHERE integrity_installment.payment_plan_id = p.id
            AND integrity_installment.tenant_id = p.tenant_id
            AND integrity_installment.deleted_at IS NULL
        ) <> p.installments_count
        OR (
          SELECT COALESCE(SUM(integrity_installment.amount), 0)
          FROM payment_installments integrity_installment
          WHERE integrity_installment.payment_plan_id = p.id
            AND integrity_installment.tenant_id = p.tenant_id
            AND integrity_installment.deleted_at IS NULL
        ) <> p.total_amount
      )
  )`;
}
