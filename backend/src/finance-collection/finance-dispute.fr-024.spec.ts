import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceDisputeService } from './finance-dispute.service';

/**
 * FR-024 / BP-PAYMENT-DISPUTE-AC-001 / US-19.9: a dispute is versioned, holds
 * exact headroom against its settlement, is resolved by a different actor and
 * never edits settlement truth.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const PAYMENT = '33333333-3333-4333-8333-333333333333';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const OPENER = '55555555-5555-4555-8555-555555555555';
const RESOLVER = '66666666-6666-4666-8666-666666666666';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

function harness(
  opts: { status?: string; refunded?: string; disputed?: string } = {},
) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    payments: {
      findFirst: jest.fn().mockResolvedValue({
        id: PAYMENT,
        student_id: STUDENT,
        amount: new Prisma.Decimal('1000.00'),
        currency: 'KES',
        status: opts.status ?? 'completed',
        students: { organization_id: SCHOOL },
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    refunds: {
      aggregate: jest.fn().mockResolvedValue({
        _sum: {
          amount: opts.refunded ? new Prisma.Decimal(opts.refunded) : null,
        },
      }),
    },
    // US-19.9: no linked ledger settlement in these cases.
    collection_settlements: { findFirst: jest.fn().mockResolvedValue(null) },
    finance_payment_disputes: {
      findFirst: jest.fn().mockResolvedValue(null),
      aggregate: jest.fn().mockResolvedValue({
        _sum: {
          amount: opts.disputed ? new Prisma.Decimal(opts.disputed) : null,
        },
      }),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'd1', version: 1, ...data }),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    finance_payment_dispute_events: { create: jest.fn().mockResolvedValue({}) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    ...auditFactsFake(),
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    finance_payment_disputes: { findMany: jest.fn().mockResolvedValue([]) },
  };
  return { service: new FinanceDisputeService(prisma as never), tx, prisma };
}

const open = {
  intent_id: '77777777-7777-4777-8777-777777777777',
  payment_id: PAYMENT,
  amount: '600.00',
  currency: 'KES',
  reason: 'Payer reports duplicate bank debit',
  response_deadline: '2026-12-01',
};

const openRow = {
  id: 'd1',
  payment_id: PAYMENT,
  organization_id: SCHOOL,
  amount: new Prisma.Decimal('600.00'),
  currency: 'KES',
  status: 'open',
  version: 1,
  opened_by: OPENER,
  response_deadline: new Date('2026-12-01T00:00:00.000Z'),
  resolution_intent_id: null,
};

describe('FR-024 payment disputes', () => {
  it('opens a versioned dispute without editing the payment', async () => {
    const h = harness();
    const out = await h.service.open(TENANT, scope, OPENER, open);
    expect(out).toMatchObject({
      status: 'open',
      version: 1,
      response_deadline: '2026-12-01',
      settlement_unchanged: true,
    });
    expect(h.tx.payments.update).not.toHaveBeenCalled();
    expect(h.tx.payments.updateMany).not.toHaveBeenCalled();
    expect(h.tx.finance_payment_dispute_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version: 1, kind: 'opened' }),
    });
    expect(h.tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a dispute exceeding headroom left by refunds and open disputes', async () => {
    const h = harness({ refunded: '300.00', disputed: '200.00' });
    await expect(
      h.service.open(TENANT, scope, OPENER, { ...open, amount: '500.01' }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.HEADROOM.EXCEEDED' },
    });
  });

  it('refuses a dispute on an unsettled payment', async () => {
    const h = harness({ status: 'pending' });
    await expect(
      h.service.open(TENANT, scope, OPENER, open),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('refuses resolution by the opener', async () => {
    const h = harness();
    h.tx.finance_payment_disputes.findFirst.mockResolvedValueOnce(openRow);
    await expect(
      h.service.resolve('d1', TENANT, scope, OPENER, {
        intent_id: '88888888-8888-4888-8888-888888888888',
        outcome: 'upheld',
        reason: 'Bank confirmed duplicate',
        expected_version: 1,
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });
  });

  it('refuses a stale version', async () => {
    const h = harness();
    h.tx.finance_payment_disputes.findFirst.mockResolvedValueOnce(openRow);
    await expect(
      h.service.resolve('d1', TENANT, scope, RESOLVER, {
        intent_id: '88888888-8888-4888-8888-888888888888',
        outcome: 'rejected',
        reason: 'No duplicate found',
        expected_version: 2,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('resolves by a different actor, bumps the version and appends an event', async () => {
    const h = harness();
    h.tx.finance_payment_disputes.findFirst.mockResolvedValueOnce(openRow);
    const out = await h.service.resolve('d1', TENANT, scope, RESOLVER, {
      intent_id: '88888888-8888-4888-8888-888888888888',
      outcome: 'rejected',
      reason: 'No duplicate found',
      expected_version: 1,
    });
    expect(out).toMatchObject({
      status: 'rejected',
      version: 2,
      settlement_unchanged: true,
    });
    expect(h.tx.finance_payment_dispute_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version: 2, kind: 'rejected' }),
    });
    expect(h.tx.payments.update).not.toHaveBeenCalled();
  });

  it('lists only within the capability schools with a bounded page', async () => {
    const h = harness();
    await h.service.list(TENANT, scope, {});
    expect(h.prisma.finance_payment_disputes.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 51,
        where: expect.objectContaining({ organization_id: { in: [SCHOOL] } }),
      }),
    );
  });
});

describe('BP-PAYMENT-DISPUTE-001 FR-024 open and resolve one payment dispute without altering settlement truth', () => {
  const resolveBody = (
    intent: string,
    outcome: 'upheld' | 'rejected' | 'withdrawn',
  ) => ({
    intent_id: intent,
    outcome,
    reason: 'Reviewed with the bank statement',
    expected_version: 1,
  });

  it('BP-PAYMENT-DISPUTE-001 FR-024 the opener may only withdraw, a replayed resolution appends nothing, an already resolved dispute conflicts and every lookup is predicated on tenant and capability schools', async () => {
    const h = harness();
    h.tx.finance_payment_disputes.findFirst.mockResolvedValueOnce(openRow);
    const withdrawn = await h.service.resolve(
      'd1',
      TENANT,
      scope,
      OPENER,
      resolveBody('88888888-8888-4888-8888-888888888801', 'withdrawn'),
    );
    expect(withdrawn).toMatchObject({
      status: 'withdrawn',
      version: 2,
      settlement_unchanged: true,
    });
    expect(h.tx.finance_payment_dispute_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: 2,
        kind: 'withdrawn',
        actor_id: OPENER,
      }),
    });
    expect(
      h.tx.finance_payment_disputes.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'd1',
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
    expect(
      h.tx.finance_payment_disputes.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      status: 'open',
      version: 1,
    });

    // The same resolution intent replays the stored answer and appends no event.
    const replay = harness();
    const intentId = '88888888-8888-4888-8888-888888888801';
    replay.tx.finance_payment_disputes.findFirst.mockResolvedValueOnce(openRow);
    await replay.service.resolve(
      'd1',
      TENANT,
      scope,
      RESOLVER,
      resolveBody(intentId, 'rejected'),
    );
    const resolvedRow =
      replay.tx.finance_payment_disputes.updateMany.mock.calls[0][0].data;
    replay.tx.finance_payment_dispute_events.create.mockClear();
    replay.tx.finance_payment_disputes.findFirst.mockResolvedValueOnce({
      ...openRow,
      status: 'rejected',
      version: 2,
      resolution_intent_id: intentId,
      resolution_digest: resolvedRow.resolution_digest,
    });
    const again = await replay.service.resolve(
      'd1',
      TENANT,
      scope,
      RESOLVER,
      resolveBody(intentId, 'rejected'),
    );
    expect(again).toMatchObject({ status: 'rejected', version: 2 });
    expect(
      replay.tx.finance_payment_dispute_events.create,
    ).not.toHaveBeenCalled();

    // A different intent against an already resolved dispute is a conflict.
    const done = harness();
    done.tx.finance_payment_disputes.findFirst.mockResolvedValueOnce({
      ...openRow,
      status: 'upheld',
      version: 2,
      resolution_intent_id: 'other-intent',
    });
    await expect(
      done.service.resolve(
        'd1',
        TENANT,
        scope,
        RESOLVER,
        resolveBody('88888888-8888-4888-8888-888888888802', 'rejected'),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      done.tx.finance_payment_dispute_events.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-002 FR-003 appends one chained MUTATION fact for open and resolve, with ids only', async () => {
    const h = harness();
    const opened = await h.service.open(TENANT, scope, OPENER, open);
    h.tx.finance_payment_disputes.findFirst.mockResolvedValueOnce(openRow);
    await h.service.resolve('d1', TENANT, scope, RESOLVER, {
      intent_id: '88888888-8888-4888-8888-888888888888',
      outcome: 'rejected',
      reason: 'No duplicate found',
      expected_version: 1,
    });
    const facts = h.tx.audit_facts.create.mock.calls.map(
      ([arg]: [{ data: Record<string, unknown> }]) => arg.data,
    );
    expect(
      facts.map((f: Record<string, unknown>) => [
        f.catalogue_operation_id,
        f.target_ref,
      ]),
    ).toEqual([
      ['finance.dispute.open', `FinancePaymentDispute:${opened.id}`],
      ['finance.dispute.resolve', 'FinancePaymentDispute:d1'],
    ]);
    for (const fact of facts) {
      expect(fact).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        fact_class: 'MUTATION',
      });
      const text = JSON.stringify(fact, (_k, v: unknown) =>
        typeof v === 'bigint' ? v.toString() : v,
      );
      expect(text).not.toContain('600.00');
      expect(text).not.toContain('duplicate');
    }
  });

  it('FR-003 a failed chained fact fails the dispute open', async () => {
    const h = harness();
    h.tx.audit_facts.create.mockRejectedValueOnce(new Error('fact down'));
    await expect(
      h.service.open(TENANT, scope, OPENER, open),
    ).rejects.toMatchObject({ response: { code: 'AUDIT.WRITE.FAILED' } });
  });
});
