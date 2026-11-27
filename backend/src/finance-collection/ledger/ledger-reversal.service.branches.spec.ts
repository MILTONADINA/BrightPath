import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import * as adj from './ledger-adjustment.helper';
import * as headroom from './ledger-headroom.helper';
import * as rev from './ledger-reversal.helper';
import { writeLedgerAudit } from './ledger-audit.helper';
import { semanticDigest } from '../finance-collection-intent.helper';

jest.mock('../../finance/finance-exact-relation-guard.helper', () => ({
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./ledger-adjustment.helper');
jest.mock('./ledger-headroom.helper');
jest.mock('./ledger-reversal.helper');
jest.mock('./ledger-audit.helper', () => ({
  writeLedgerAudit: jest.fn().mockResolvedValue(undefined),
}));

const T = 't1';
const scope = { tenantWide: false, organizationIds: ['s1'] };
const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    settlement_id: 'st1',
    amount: '5.00',
    currency: 'KES',
    reason: 'dup',
    unwind: [],
    ...over,
  }) as never;
const decision = (over: Record<string, unknown> = {}) =>
  ({ intent_id: 'di1', decision: 'apply', ...over }) as never;
const reversal = (over: Record<string, unknown> = {}) => ({
  id: 'rv1',
  status: 'requested',
  requested_by: 'maker',
  settlement_id: 'st1',
  amount: new Prisma.Decimal('5.00'),
  unwind_plan: [],
  decision_intent_id: null,
  decision_digest: null,
  ...over,
});

const tx = {};
const prisma = {
  $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
};
const svc = () => new FinanceLedgerReversalService(prisma as never);
const m = <T>(f: unknown) => f as jest.Mock<T>;

beforeEach(() => {
  jest.clearAllMocks();
  m(rev.normalizeUnwindPlan).mockReturnValue([]);
  m(rev.reversalDigest).mockReturnValue('rd');
  m(adj.toAdjustmentResponse).mockImplementation(
    (r: any) => ({ id: r.id, status: r.status }) as never,
  );
  m(headroom.rethrowLedgerConstraint).mockImplementation((e: unknown) => {
    throw e;
  });
  m(headroom.loadLedgerSettlement).mockResolvedValue({
    id: 'st1',
    currency: 'KES',
  } as never);
  m(headroom.parseUnwindPlan).mockReturnValue([{ plan: true }] as never);
});

describe('FinanceLedgerReversalService.request', () => {
  it('replays an identical committed intent and refuses a different request under it', async () => {
    m(adj.findAdjustmentByIntent).mockResolvedValue({
      id: 'rv1',
      status: 'requested',
      semantic_digest: 'rd',
    } as never);
    await expect(svc().request(T, scope, 'maker', dto())).resolves.toEqual({
      id: 'rv1',
      status: 'requested',
    });
    expect(adj.findAdjustmentByIntent).toHaveBeenCalledWith(tx, T, scope, 'i1');
    expect(headroom.loadLedgerSettlement).not.toHaveBeenCalled();
    m(adj.findAdjustmentByIntent).mockResolvedValue({
      id: 'rv1',
      semantic_digest: 'other',
    } as never);
    await expect(svc().request(T, scope, 'maker', dto())).rejects.toMatchObject(
      { response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' } },
    );
  });

  it('requests after settlement, currency and conservation checks, then audits', async () => {
    m(adj.findAdjustmentByIntent).mockResolvedValue(null as never);
    m(rev.manualReversalData).mockReturnValue({ data: true } as never);
    const create = jest
      .fn()
      .mockResolvedValue({ id: 'rv9', status: 'requested' });
    (tx as any).ledger_adjustments = { create };
    await expect(svc().request(T, scope, 'maker', dto())).resolves.toEqual({
      id: 'rv9',
      status: 'requested',
    });
    expect(headroom.assertConclusiveSettlement).toHaveBeenCalled();
    expect(rev.assertReversalConserves).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ tenantId: T, plan: [] }),
    );
    expect(create).toHaveBeenCalledWith({ data: { data: true } });
    expect(writeLedgerAudit).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        action: 'finance.reversal.requested',
        resourceType: 'LedgerReversal',
        resourceId: 'rv9',
      }),
    );
  });

  it('refuses a currency mismatch before conserving or writing', async () => {
    m(adj.findAdjustmentByIntent).mockResolvedValue(null as never);
    await expect(
      svc().request(T, scope, 'maker', dto({ currency: 'USD' })),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
    expect(rev.assertReversalConserves).not.toHaveBeenCalled();
  });

  it('routes constraint failures through the ledger constraint mapper', async () => {
    const boom = new Error('constraint');
    m(adj.findAdjustmentByIntent).mockRejectedValue(boom as never);
    await expect(svc().request(T, scope, 'maker', dto())).rejects.toBe(boom);
    expect(headroom.rethrowLedgerConstraint).toHaveBeenCalledWith(boom);
  });
});

describe('FinanceLedgerReversalService.decide', () => {
  const digest = semanticDigest('finance.reversal.decide', {
    reversal_id: 'rv1',
    decision: 'apply',
  });

  it('replays the same decision intent and refuses a changed decision', async () => {
    m(adj.loadAdjustment).mockResolvedValue(
      reversal({
        status: 'applied',
        decision_intent_id: 'di1',
        decision_digest: digest,
      }) as never,
    );
    await expect(
      svc().decide('rv1', T, scope, 'checker', decision()),
    ).resolves.toEqual({ id: 'rv1', status: 'applied' });
    expect(adj.loadAdjustment).toHaveBeenCalledWith(
      tx,
      T,
      scope,
      'rv1',
      'reversal',
    );
    expect(adj.claimAdjustmentDecision).not.toHaveBeenCalled();
    await expect(
      svc().decide(
        'rv1',
        T,
        scope,
        'checker',
        decision({ decision: 'reject' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('refuses an already decided reversal and enforces separation of duties', async () => {
    m(adj.loadAdjustment).mockResolvedValue(
      reversal({ status: 'applied', decision_intent_id: 'other' }) as never,
    );
    await expect(
      svc().decide('rv1', T, scope, 'checker', decision()),
    ).rejects.toBeInstanceOf(ConflictException);
    m(adj.loadAdjustment).mockResolvedValue(reversal() as never);
    await expect(
      svc().decide('rv1', T, scope, 'maker', decision()),
    ).rejects.toMatchObject({ code: expect.stringContaining('SEPARATION') });
    expect(adj.claimAdjustmentDecision).not.toHaveBeenCalled();
  });

  it('applying re-checks conservation, appends the planned unwinds, then claims and audits', async () => {
    m(adj.loadAdjustment).mockResolvedValue(reversal() as never);
    m(adj.claimAdjustmentDecision).mockResolvedValue({
      id: 'rv1',
      status: 'applied',
    } as never);
    await expect(
      svc().decide('rv1', T, scope, 'checker', decision()),
    ).resolves.toEqual({ id: 'rv1', status: 'applied' });
    expect(headroom.loadLedgerSettlement).toHaveBeenCalledWith(tx, {
      tenantId: T,
      settlementId: 'st1',
      scope,
      excludeAdjustmentId: 'rv1',
    });
    expect(rev.assertReversalConserves).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ plan: [{ plan: true }] }),
    );
    expect(rev.appendReversalUnwinds).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        reversalId: 'rv1',
        decisionIntentId: 'di1',
        decisionDigest: digest,
        actorId: 'checker',
      }),
    );
    expect(adj.claimAdjustmentDecision).toHaveBeenCalledWith(
      tx,
      expect.anything(),
      {
        status: 'applied',
        approverId: 'checker',
        decisionIntentId: 'di1',
        decisionDigest: digest,
      },
    );
    expect(writeLedgerAudit).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ action: 'finance.reversal.applied' }),
    );
  });

  it('rejecting appends nothing and loads no settlement', async () => {
    m(adj.loadAdjustment).mockResolvedValue(reversal() as never);
    m(adj.claimAdjustmentDecision).mockResolvedValue({
      id: 'rv1',
      status: 'rejected',
    } as never);
    await svc().decide(
      'rv1',
      T,
      scope,
      'checker',
      decision({ decision: 'reject' }),
    );
    expect(rev.appendReversalUnwinds).not.toHaveBeenCalled();
    expect(headroom.loadLedgerSettlement).not.toHaveBeenCalled();
    expect(writeLedgerAudit).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ action: 'finance.reversal.rejected' }),
    );
  });

  it('routes failures through the constraint mapper', async () => {
    const boom = new Error('x');
    m(adj.loadAdjustment).mockRejectedValue(boom as never);
    await expect(
      svc().decide('rv1', T, scope, 'checker', decision()),
    ).rejects.toBe(boom);
  });
});

describe('FinanceLedgerReversalService.list', () => {
  it('lists reversals of the caller schools', async () => {
    m(adj.listAdjustments).mockResolvedValue({ data: [] } as never);
    const q = { limit: 5 } as never;
    await expect(svc().list(T, scope, q)).resolves.toEqual({ data: [] });
    expect(adj.listAdjustments).toHaveBeenCalledWith(
      prisma,
      T,
      scope,
      'reversal',
      q,
    );
  });
});
