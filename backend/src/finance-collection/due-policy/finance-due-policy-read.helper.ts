import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isValidIanaTimezone } from '../../common/decorators/is-iana-timezone.decorator';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { TERMINAL_CREDIT_STATUSES } from '../../finance/invoice-status';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  evaluateDuePolicy,
  missingDecisions,
  type FinanceSettlementState,
} from './finance-due-policy-evaluator';
import type {
  FinanceDueEvaluationResponseDto,
  FinanceDuePolicyResponseDto,
} from './finance-due-policy.dto';

/** Payment states whose outcome is not yet known (never treated as failed or paid). */
const INDETERMINATE_PAYMENT_STATUSES = ['pending', 'processing', 'initiated'];
/** Upper bound of payments read per obligation; over it, the value is indeterminate. */
const PAYMENT_READ_CEILING = 200;

export function toDuePolicyResponse(row: {
  id: string;
  organization_id: string;
  policy_key: string;
  version: number;
  status: string;
  grace_days: number | null;
  notice_days: number | null;
  fairness_rule_ref: string | null;
  partial_value_rule_ref: string | null;
  dispute_rule_ref: string | null;
  appeal_rule_ref: string | null;
  allowed_consequences: string[];
  approval_reference: string;
}): FinanceDuePolicyResponseDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    policy_key: row.policy_key,
    version: row.version,
    status: row.status,
    grace_days: row.grace_days,
    notice_days: row.notice_days,
    fairness_rule_ref: row.fairness_rule_ref,
    partial_value_rule_ref: row.partial_value_rule_ref,
    dispute_rule_ref: row.dispute_rule_ref,
    appeal_rule_ref: row.appeal_rule_ref,
    allowed_consequences: row.allowed_consequences,
    approval_reference: row.approval_reference,
    missing_decisions: missingDecisions(row),
  };
}

export function currentDuePolicy(
  db: Pick<Prisma.TransactionClient, 'finance_due_policies'>,
  tenantId: string,
  organizationId: string,
) {
  return db.finance_due_policies.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'current',
    },
  });
}

/**
 * The settlement state that gates any consequence. Anything that is not
 * plainly unsettled (partial, disputed, a payment of unknown outcome, a
 * missing currency or too many payments to read completely) is never
 * "unsettled", so it cannot trigger a consequence (FR-017).
 */
async function settlementState(
  prisma: PrismaService,
  tenantId: string,
  invoice: {
    id: string;
    organization_id: string;
    status: string;
    currency: string | null;
    total_amount: Prisma.Decimal;
    amount_paid: Prisma.Decimal | null;
  },
): Promise<FinanceSettlementState> {
  if (TERMINAL_CREDIT_STATUSES.includes(invoice.status)) return 'settled';
  if (!invoice.currency) return 'indeterminate';
  const payments = await prisma.payments.findMany({
    // FR-001: tenant AND the invoice's school; a legacy payment row that never
    // recorded its school (nullable column) still belongs to this invoice.
    where: {
      tenant_id: tenantId,
      invoice_id: invoice.id,
      deleted_at: null,
      OR: [
        { organization_id: invoice.organization_id },
        { organization_id: null },
      ],
    },
    select: { id: true, status: true },
    take: PAYMENT_READ_CEILING + 1,
  });
  if (payments.length > PAYMENT_READ_CEILING) return 'indeterminate';
  if (payments.length > 0) {
    const disputed = await prisma.finance_payment_disputes.count({
      where: {
        tenant_id: tenantId,
        organization_id: invoice.organization_id,
        payment_id: { in: payments.map((p) => p.id) },
        status: 'open',
      },
    });
    if (disputed > 0) return 'disputed';
  }
  if (payments.some((p) => INDETERMINATE_PAYMENT_STATUSES.includes(p.status))) {
    return 'indeterminate';
  }
  const paid = new Prisma.Decimal(invoice.amount_paid ?? 0);
  const total = new Prisma.Decimal(invoice.total_amount);
  if (paid.gte(total)) return 'settled';
  return paid.gt(0) ? 'partial' : 'unsettled';
}

/** The school's authoritative timezone: the tenant's, only when it is a valid IANA zone. */
async function schoolTimezone(
  prisma: PrismaService,
  tenantId: string,
): Promise<string | null> {
  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { timezone: true },
  });
  return isValidIanaTimezone(tenant?.timezone) ? tenant.timezone : null;
}

export async function evaluateObligation(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  invoiceId: string,
  now: Date,
): Promise<FinanceDueEvaluationResponseDto> {
  const invoice = await prisma.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      organization_id: { in: scope.organizationIds },
      deleted_at: null,
    },
    select: {
      id: true,
      organization_id: true,
      status: true,
      currency: true,
      due_date: true,
      total_amount: true,
      amount_paid: true,
    },
  });
  if (!invoice?.organization_id) throw new NotFoundException('Not found');
  const [policy, timezone, settlement] = await Promise.all([
    currentDuePolicy(prisma, tenantId, invoice.organization_id),
    schoolTimezone(prisma, tenantId),
    settlementState(prisma, tenantId, {
      ...invoice,
      organization_id: invoice.organization_id,
    }),
  ]);
  const result = evaluateDuePolicy({
    policy,
    dueDate: invoice.due_date.toISOString().slice(0, 10),
    timezone,
    now,
    settlement,
    // No appeal record source exists yet: an unknown appeal state never
    // permits a reminder (open question O-G1-4).
    appealOpen: null,
  });
  return { invoice_id: invoice.id, ...result, restrictions: [] };
}
