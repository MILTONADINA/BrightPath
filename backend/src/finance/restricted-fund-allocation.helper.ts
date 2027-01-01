import {
  lockSourcePayment,
  settlementBalance,
} from '../finance-collection/ledger/ledger-headroom.helper';
import { checkFundWrite } from './restricted-fund-write.helper';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  allocationHeadroom,
  allocationVerdict,
  correctionVerdict,
  ledgerProjection,
  type FundFacts,
  type SettlementFacts,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import {
  type AlumniOecActor,
  type AlumniOecDeps,
  domainError,
  notFound,
  refuse,
  replayOrConflict,
  requestDigest,
} from '../alumni/alumni-onboarding-events-contribution.helper';
import {
  settlementFacts,
  storableCurrency,
} from './restricted-fund-settlement.helper';

/**
 * Feature 48 FR-005 / FR-006 / US-48.3: allocate an exact settled
 * contribution amount to an approved restricted fund.
 *
 * Headroom = settled - (refunds not rejected) - (applied reversals) - (net
 * allocations), read under a FOR UPDATE lock on the settlement (payments) row.
 * `lockRefundPayment` takes the same row lock, so an allocation and a refund
 * on one settlement serialize; neither is clamped. Allocations are
 * append-only: a correction is a linked signed fact on the original fund.
 */

type Tx = Prisma.TransactionClient;
interface LockedSettlement {
  facts: SettlementFacts;
  netAllocatedMinor: bigint;
}

export async function lockSettlement(
  tx: Tx,
  actor: AlumniOecActor,
  settlementId: string,
  contributionFamilyId: string,
): Promise<LockedSettlement | null> {
  const locked = await lockSourcePayment(
    tx,
    actor.tenantId,
    actor.organizationId,
    settlementId,
  );
  if (!locked.length) return null;
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const [payment, family, links] = await Promise.all([
    tx.payments.findFirst({
      where: { ...scope, id: settlementId, deleted_at: null },
      select: { amount: true, currency: true, status: true },
    }),
    tx.alumni_contribution_families.findFirst({
      where: {
        tenant_id: actor.tenantId,
        leaf_organization_id: actor.organizationId,
        id: contributionFamilyId,
        family: 'finance',
        state: 'RECEIVED_SETTLED',
        finance_settlement_id: settlementId,
      },
      select: { id: true },
    }),
    tx.collection_settlements.findMany({
      where: { ...scope, source_payment_id: settlementId },
      select: { id: true, currency: true, amount: true, state: true },
      take: 2,
    }),
  ]);
  if (!payment) return null;
  const link = links[0];
  const facts = settlementFacts(payment, !!family, []);
  if (
    !facts.authentic ||
    links.length > 1 ||
    (link &&
      (link.currency !== facts.currency ||
        !link.amount.eq(payment.amount) ||
        !['captured', 'manual'].includes(link.state)))
  )
    return { facts: { ...facts, authentic: false }, netAllocatedMinor: 0n };
  const balance = await settlementBalance(
    tx,
    {
      ...scope,
      id: link?.id ?? null,
      source_payment_id: settlementId,
      amount: payment.amount,
      currency: facts.currency,
    },
    actor,
  );
  // Present the combined claims once to the existing allocation verdict.
  return {
    facts,
    netAllocatedMinor: facts.settledMinor - balance.remainingMinor,
  };
}

/** SL-3: a close or edit of the fund waits until this decision commits. */
async function lockFund(tx: Tx, actor: AlumniOecActor, fundId: string) {
  await tx.$queryRaw`
    SELECT id FROM restricted_funds
    WHERE id = ${fundId}::uuid
      AND tenant_id = ${actor.tenantId}::uuid
      AND organization_id = ${actor.organizationId}::uuid
    FOR SHARE`;
  return tx.restricted_funds.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      id: fundId,
    },
  });
}

/** The row a request id already has on this settlement, if it is this request. */
async function answeredAllocation(
  client: Pick<Tx, 'alumni_fund_allocations'>,
  actor: AlumniOecActor,
  settlementId: string,
  intentId: string,
  digest: string,
) {
  const prior = await client.alumni_fund_allocations.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      settlement_id: settlementId,
      intent_id: intentId,
    },
  });
  return replayOrConflict(
    prior,
    (row) => row.created_by === actor.userId && row.request_digest === digest,
  );
}

function project(row: {
  id: string;
  fund_id: string;
  amount_minor: bigint;
  corrects_id: string | null;
  currency: string;
  created_at: Date;
}) {
  return {
    id: row.id,
    fund_id: row.fund_id,
    corrects_id: row.corrects_id,
    currency: row.currency,
    amount_minor: row.amount_minor.toString(),
    created_at: row.created_at.toISOString(),
  };
}

export async function allocateToRestrictedFund(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  body: {
    intent_id: string;
    settlement_id: string;
    contribution_family_id: string;
    fund_id: string;
    fund_version: string;
    purpose_ref: string;
    currency: string;
    amount_minor: string;
  },
) {
  if (!actor.capabilities.has('finance.fund.allocate')) {
    await refuse(deps, actor, 'fund.allocate', {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  }
  const digest = requestDigest(body);
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const answered = async (client: Pick<Tx, 'alumni_fund_allocations'>) =>
    answeredAllocation(
      client,
      actor,
      body.settlement_id,
      body.intent_id,
      digest,
    );
  const replay = await answered(deps.prisma);
  if (replay) return project(replay);
  if (!storableCurrency(body.currency)) {
    await refuse(deps, actor, 'fund.allocate', {
      code: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
    });
  }

  const amountMinor = BigInt(body.amount_minor);
  const outcome = await deps.prisma.$transaction(async (tx) => {
    const settlement = await lockSettlement(
      tx,
      actor,
      body.settlement_id,
      body.contribution_family_id,
    );
    if (!settlement) return { refused: ErrorCode.RESOURCE_NOT_FOUND } as const;
    // The same request may have been answered while this one waited.
    const first = await answered(tx);
    if (first) return { row: first } as const;
    const fund = await lockFund(tx, actor, body.fund_id);
    const verdict = allocationVerdict({
      settlement: settlement.facts,
      fund: fund
        ? ({
            status: fund.status,
            currency: fund.currency,
            purposeRef: fund.purpose_ref,
            version: fund.version,
          } as FundFacts)
        : null,
      netAllocatedMinor: settlement.netAllocatedMinor,
      request: {
        currency: body.currency,
        purposeRef: body.purpose_ref,
        amountMinor,
        fundVersion: Number(body.fund_version), // justified: integer fund_version (restricted_funds.version Int); money is amountMinor bigint
      },
    });
    if (!verdict.ok) return { refused: verdict.code } as const;
    await checkFundWrite(tx, actor, 'finance.fund.allocate');
    const row = await tx.alumni_fund_allocations.create({
      data: {
        ...scope,
        settlement_id: body.settlement_id,
        contribution_family_id: body.contribution_family_id,
        fund_id: body.fund_id,
        currency: body.currency,
        amount_minor: amountMinor,
        catalogue_operation_id: 'finance.fund.allocate',
        intent_id: body.intent_id,
        request_digest: digest,
        fund_version: fund!.version,
        created_by: actor.userId,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'fund.allocation.created',
        resourceId: row.id,
        schoolId: actor.organizationId,
        changes: { amount_minor: body.amount_minor, currency: body.currency },
      },
      { tx },
    );
    return { row } as const;
  });
  // Refusals are audited after the rollback so nothing partial survives.
  if ('refused' in outcome && outcome.refused !== undefined) {
    if (outcome.refused === ErrorCode.RESOURCE_NOT_FOUND) throw notFound();
    return refuse(deps, actor, 'fund.allocate', { code: outcome.refused });
  }
  return project(outcome.row);
}

export async function correctFundAllocation(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  allocationId: string,
  body: { intent_id: string; delta_minor: string; reason: string },
) {
  if (!actor.capabilities.has('finance.fund.correct')) {
    await refuse(deps, actor, 'fund.correct', {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  }
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const original = await deps.prisma.alumni_fund_allocations.findFirst({
    where: { ...scope, id: allocationId, corrects_id: null },
  });
  if (!original) throw notFound();
  const digest = requestDigest({ allocationId, ...body });
  const answered = async (client: Pick<Tx, 'alumni_fund_allocations'>) =>
    answeredAllocation(
      client,
      actor,
      original.settlement_id,
      body.intent_id,
      digest,
    );
  const replay = await answered(deps.prisma);
  if (replay) return project(replay);
  if (!storableCurrency(original.currency)) {
    await refuse(deps, actor, 'fund.correct', {
      code: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
    });
  }

  const deltaMinor = BigInt(body.delta_minor);
  const outcome = await deps.prisma.$transaction(async (tx) => {
    const settlement = await lockSettlement(
      tx,
      actor,
      original.settlement_id,
      original.contribution_family_id,
    );
    if (!settlement || !settlement.facts.authentic)
      return { refused: ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC } as const;
    const first = await answered(tx);
    if (first) return { row: first } as const;
    // SL-6: money is added only to an ACTIVE fund; reductions stay allowed.
    if (deltaMinor > 0n) {
      const fund = await lockFund(tx, actor, original.fund_id);
      if (fund?.status !== 'ACTIVE')
        return { refused: ErrorCode.FINANCE_FUND_MISMATCH } as const;
    }
    const corrections = await tx.alumni_fund_allocations.aggregate({
      where: { ...scope, corrects_id: original.id },
      _sum: { amount_minor: true },
    });
    const verdict = correctionVerdict({
      original: {
        fundId: original.fund_id,
        amountMinor: original.amount_minor,
        netOfCorrectionsMinor:
          original.amount_minor + (corrections._sum.amount_minor ?? 0n),
      },
      deltaMinor,
      headroomMinor: allocationHeadroom(
        settlement.facts,
        settlement.netAllocatedMinor,
      ),
    });
    if (!verdict.ok) return { refused: verdict.code } as const;
    await checkFundWrite(tx, actor, 'finance.fund.correct');
    const row = await tx.alumni_fund_allocations.create({
      data: {
        ...scope,
        settlement_id: original.settlement_id,
        contribution_family_id: original.contribution_family_id,
        // The original restricted purpose stays attributable.
        fund_id: original.fund_id,
        currency: original.currency,
        amount_minor: deltaMinor,
        catalogue_operation_id: 'finance.fund.correct',
        intent_id: body.intent_id,
        request_digest: digest,
        corrects_id: original.id,
        reason: body.reason,
        fund_version: original.fund_version,
        created_by: actor.userId,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'fund.allocation.corrected',
        resourceId: row.id,
        schoolId: actor.organizationId,
        changes: { corrects_id: original.id, delta_minor: body.delta_minor },
      },
      { tx },
    );
    return { row } as const;
  });
  if ('refused' in outcome && outcome.refused !== undefined)
    return refuse(deps, actor, 'fund.correct', { code: outcome.refused });
  return project(outcome.row);
}

export async function allocationHistory(
  tx: Pick<Tx, 'alumni_fund_allocations'>,
  actor: AlumniOecActor,
  fundId: string,
  query: { after?: string; limit?: number },
) {
  const limit = Math.min(query.limit ?? 25, 100);
  const rows = await tx.alumni_fund_allocations.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      fund_id: fundId,
      ...(query.after && { id: { gt: query.after } }),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  return {
    pagination: 'LIVE_KEYSET' as const,
    data: rows.slice(0, limit).map(project),
    next_cursor: rows.length > limit ? rows[limit - 1].id : null,
  };
}

/**
 * The one ledger read that receipts and reports share (SC-004): per-fund net
 * totals for one settlement, derived by `ledgerProjection`.
 */
export async function settlementLedger(
  deps: AlumniOecDeps,
  actor: AlumniOecActor,
  settlementId: string,
) {
  const rows = await deps.prisma.alumni_fund_allocations.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      settlement_id: settlementId,
    },
    orderBy: { created_at: 'asc' },
    take: 1001,
  });
  if (rows.length > 1000)
    throw domainError(ErrorCode.FINANCE_SETTLEMENT_NOT_AUTHENTIC);
  const totals = ledgerProjection(
    rows.map((r) => ({
      id: r.id,
      fundId: r.fund_id,
      amountMinor: r.amount_minor,
      correctsId: r.corrects_id,
    })),
  );
  if (!rows.length) throw domainError(ErrorCode.RESOURCE_NOT_FOUND);
  return [...totals].map(([fund_id, net]) => ({
    fund_id,
    net_minor: net.toString(),
  }));
}
