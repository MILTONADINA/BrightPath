import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceLedgerCreditService } from './ledger-credit.service';
import * as adj from './ledger-adjustment.helper';
import * as headroom from './ledger-headroom.helper';
import { writeLedgerAudit } from './ledger-audit.helper';
import { semanticDigest } from '../finance-collection-intent.helper';

jest.mock('../../finance/finance-exact-relation-guard.helper', () => ({
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./ledger-adjustment.helper');
jest.mock('./ledger-headroom.helper');
jest.mock('./ledger-audit.helper', () => ({
  writeLedgerAudit: jest.fn().mockResolvedValue(undefined),
}));

const T = 't1';
const scope = { tenantWide: false, organizationIds: ['s1'] };
const decision = (over: Record<string, unknown> = {}) =>
  ({ intent_id: 'di1', decision: 'apply', ...over }) as never;
const credit = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  status: 'requested',
  requested_by: 'maker',
  obligation_id: 'ob1',
  currency: 'KES',
  payer_ref: 'p1',
  amount: new Prisma.Decimal('5.00'),
  decision_intent_id: null,
  decision_digest: null,
  ...over,
});
const tx = {};
const prisma = {
  $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
};
const svc = () => new FinanceLedgerCreditService(prisma as never);
const m = (f: unknown) => f as jest.Mock;
const digest = semanticDigest('finance.credit.decide', {
  credit_id: 'c1',
  decision: 'apply',
});

beforeEach(() => {
  jest.clearAllMocks();
  m(adj.toAdjustmentResponse).mockImplementation((r: any) => ({
    id: r.id,
    status: r.status,
  }));
  m(headroom.rethrowLedgerConstraint).mockImplementation((e: unknown) => {
    throw e;
  });
  m(headroom.loadLedgerObligation).mockResolvedValue({
    currency: 'KES',
    payerRef: 'p1',
    headroom: new Prisma.Decimal('50.00'),
  });
});

describe('FinanceLedgerCreditService.decide', () => {
  it('replays the same decision intent and refuses a different decision under it', async () => {
    m(adj.loadAdjustment).mockResolvedValue(
      credit({
        status: 'applied',
        decision_intent_id: 'di1',
        decision_digest: digest,
      }),
    );
    await expect(
      svc().decide('c1', T, scope, 'checker', decision()),
    ).resolves.toEqual({ id: 'c1', status: 'applied' });
    expect(adj.loadAdjustment).toHaveBeenCalledWith(
      tx,
      T,
      scope,
      'c1',
      'credit',
    );
    expect(adj.claimAdjustmentDecision).not.toHaveBeenCalled();
    await expect(
      svc().decide('c1', T, scope, 'checker', decision({ decision: 'reject' })),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('refuses a credit decided under another intent and enforces separation of duties', async () => {
    m(adj.loadAdjustment).mockResolvedValue(
      credit({ status: 'rejected', decision_intent_id: 'other' }),
    );
    await expect(
      svc().decide('c1', T, scope, 'checker', decision()),
    ).rejects.toBeInstanceOf(ConflictException);
    m(adj.loadAdjustment).mockResolvedValue(credit());
    await expect(
      svc().decide('c1', T, scope, 'maker', decision()),
    ).rejects.toMatchObject({ code: expect.stringContaining('SEPARATION') });
  });

  it('applying checks currency, payer and headroom, then claims and audits', async () => {
    m(adj.loadAdjustment).mockResolvedValue(credit());
    m(adj.claimAdjustmentDecision).mockResolvedValue({
      id: 'c1',
      status: 'applied',
    });
    await expect(
      svc().decide('c1', T, scope, 'checker', decision()),
    ).resolves.toEqual({ id: 'c1', status: 'applied' });
    expect(headroom.loadLedgerObligation).toHaveBeenCalledWith(tx, {
      tenantId: T,
      obligationId: 'ob1',
      scope,
      excludeAdjustmentId: 'c1',
    });
    expect(headroom.assertSamePayer).toHaveBeenCalledWith('p1', 'p1');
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
      expect.objectContaining({
        action: 'finance.credit.applied',
        resourceType: 'LedgerCredit',
        resourceId: 'c1',
      }),
    );
  });

  it('refuses an applied credit over the headroom or in another currency, before claiming', async () => {
    m(adj.loadAdjustment).mockResolvedValue(credit());
    m(headroom.loadLedgerObligation).mockResolvedValueOnce({
      currency: 'KES',
      payerRef: 'p1',
      headroom: new Prisma.Decimal('4.99'),
    });
    await expect(
      svc().decide('c1', T, scope, 'checker', decision()),
    ).rejects.toMatchObject({ code: expect.stringContaining('HEADROOM') });
    m(headroom.loadLedgerObligation).mockResolvedValueOnce({
      currency: 'USD',
      payerRef: 'p1',
      headroom: new Prisma.Decimal('50.00'),
    });
    await expect(
      svc().decide('c1', T, scope, 'checker', decision()),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
    expect(adj.claimAdjustmentDecision).not.toHaveBeenCalled();
  });

  it('rejecting skips the obligation checks', async () => {
    m(adj.loadAdjustment).mockResolvedValue(credit());
    m(adj.claimAdjustmentDecision).mockResolvedValue({
      id: 'c1',
      status: 'rejected',
    });
    await svc().decide(
      'c1',
      T,
      scope,
      'checker',
      decision({ decision: 'reject' }),
    );
    expect(headroom.loadLedgerObligation).not.toHaveBeenCalled();
    expect(writeLedgerAudit).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ action: 'finance.credit.rejected' }),
    );
  });

  it('routes failures through the constraint mapper', async () => {
    const boom = new Error('x');
    m(adj.loadAdjustment).mockRejectedValue(boom);
    await expect(
      svc().decide('c1', T, scope, 'checker', decision()),
    ).rejects.toBe(boom);
    expect(headroom.rethrowLedgerConstraint).toHaveBeenCalledWith(boom);
  });
});

describe('FinanceLedgerCreditService.list', () => {
  it('lists credits of the caller schools', async () => {
    m(adj.listAdjustments).mockResolvedValue({ data: [] });
    const q = { limit: 2 } as never;
    await expect(svc().list(T, scope, q)).resolves.toEqual({ data: [] });
    expect(adj.listAdjustments).toHaveBeenCalledWith(
      prisma,
      T,
      scope,
      'credit',
      q,
    );
  });
});
