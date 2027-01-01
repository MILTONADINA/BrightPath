import { lockSettlement } from './restricted-fund-allocation.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { allocationHeadroom } from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import {
  type AlumniOecActor,
  type AlumniOecDeps,
  refuse,
} from '../alumni/alumni-onboarding-events-contribution.helper';
import {
  AUTHENTIC_PAYMENT_STATES,
  storableCurrency,
} from './restricted-fund-settlement.helper';
import type { RestrictedFundSettlementOptionView } from './dto/restricted-fund-settlement.dto';

/**
 * Feature 48 SL-1 / SL-2: the settled donations of one school that still have
 * an unallocated amount. A hint for the picker only: the write reads the
 * remainder again under the settlement row lock.
 */
export async function listAllocatableSettlements(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  query: { after?: string; limit?: number },
): Promise<{
  pagination: 'LIVE_KEYSET';
  data: RestrictedFundSettlementOptionView[];
  next_cursor: string | null;
}> {
  if (!actor.capabilities.has('finance.fund.allocate')) {
    await refuse(deps, actor, 'fund.allocate.settlements', {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  }
  const { tenantId, organizationId } = actor;
  const scope = { tenant_id: tenantId, organization_id: organizationId };
  const limit = Math.min(query.limit ?? 25, 100);
  const families = await deps.prisma.alumni_contribution_families.findMany({
    where: {
      tenant_id: tenantId,
      leaf_organization_id: organizationId,
      family: 'finance',
      state: 'RECEIVED_SETTLED',
      finance_settlement_id: { not: null },
      ...(query.after && { id: { gt: query.after } }),
    },
    select: { id: true, finance_settlement_id: true },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = families.slice(0, limit);
  const ids = page.map((row) => row.finance_settlement_id as string);
  const payments = await deps.prisma.payments.findMany({
    where: {
      ...scope,
      id: { in: ids },
      deleted_at: null,
      status: { in: AUTHENTIC_PAYMENT_STATES },
    },
    select: {
      id: true,
      receipt_number: true,
      payment_date: true,
      currency: true,
    },
    take: 100,
  });
  const paymentOf = new Map(payments.map((row) => [row.id, row]));
  const data: RestrictedFundSettlementOptionView[] = [];
  for (const family of page) {
    const settlementId = family.finance_settlement_id as string;
    const payment = paymentOf.get(settlementId);
    if (!payment) continue;
    const row = {
      settlement_id: settlementId,
      contribution_family_id: family.id,
      receipt_number: payment.receipt_number,
      payment_date: payment.payment_date.toISOString().slice(0, 10),
      currency: payment.currency ?? '',
    };
    // SL-4: no amount is stated for a currency stored short of its digits.
    if (!storableCurrency(row.currency)) {
      data.push({
        ...row,
        settled_minor: null,
        remaining_minor: null,
        blocked: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
      });
      continue;
    }
    const balance = await deps.prisma.$transaction((tx) =>
      lockSettlement(tx, actor, settlementId, family.id),
    );
    if (!balance || balance.facts.currency !== row.currency) continue;
    const { facts, netAllocatedMinor } = balance;
    const remaining = allocationHeadroom(facts, netAllocatedMinor);
    if (!facts.authentic || remaining <= 0n) continue;
    data.push({
      ...row,
      settled_minor: facts.settledMinor.toString(),
      remaining_minor: remaining.toString(),
      blocked: null,
    });
  }
  return {
    pagination: 'LIVE_KEYSET',
    data,
    next_cursor: families.length > limit ? page[page.length - 1].id : null,
  };
}
