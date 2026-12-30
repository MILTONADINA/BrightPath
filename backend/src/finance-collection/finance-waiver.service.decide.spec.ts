import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { FinanceWaiverService } from './finance-waiver.service';
import { loadWaiverObligation } from './finance-waiver-ledger.helper';
import { semanticDigest } from './finance-collection-intent.helper';

jest.mock('../finance/finance-exact-relation-guard.helper', () => ({
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-waiver-ledger.helper', () => ({
  ...jest.requireActual('./finance-waiver-ledger.helper'),
  loadWaiverObligation: jest.fn(),
}));

const T = 't1';
const scope = { tenantWide: false, organizationIds: ['s1'] };
const dto = (over: Record<string, unknown> = {}) =>
  ({ intent_id: 'd-int', decision: 'apply', note: 'ok', ...over }) as never;
const digestFor = (decision = 'apply', note: string | undefined = 'ok') =>
  semanticDigest('finance.waiver.decide', { waiver_id: 'w1', decision, note });
const waiver = (over: Record<string, unknown> = {}) => ({
  id: 'w1',
  tenant_id: T,
  organization_id: 's1',
  invoice_id: 'inv1',
  amount: new Prisma.Decimal('5.00'),
  currency: 'KES',
  status: 'requested',
  version: 1,
  requested_by: 'maker',
  decision_intent_id: null,
  decision_digest: null,
  ...over,
});

function setup() {
  const tx = {
    finance_waivers: {
      findFirst: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    ...auditFactsFake(),
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, svc: new FinanceWaiverService(prisma as never) };
}

beforeEach(() => {
  jest.clearAllMocks();
  (loadWaiverObligation as jest.Mock).mockResolvedValue({
    currency: 'KES',
    headroom: new Prisma.Decimal('50.00'),
  });
});

describe('FinanceWaiverService.decide', () => {
  it('is not found outside the tenant and the caller schools', async () => {
    const { tx, svc } = setup();
    await expect(
      svc.decide('w1', T, scope, 'checker', dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.finance_waivers.findFirst.mock.calls[0][0].where).toEqual({
      id: 'w1',
      tenant_id: T,
      organization_id: { in: ['s1'] },
    });
  });

  it('replays the same decision intent and refuses a changed decision under it', async () => {
    const { tx, svc } = setup();
    tx.finance_waivers.findFirst.mockResolvedValue(
      waiver({
        status: 'applied',
        decision_intent_id: 'd-int',
        decision_digest: digestFor(),
      }),
    );
    await expect(
      svc.decide('w1', T, scope, 'checker', dto()),
    ).resolves.toMatchObject({ id: 'w1', status: 'applied', kind: 'waiver' });
    expect(tx.finance_waivers.updateMany).not.toHaveBeenCalled();
    await expect(
      svc.decide('w1', T, scope, 'checker', dto({ decision: 'reject' })),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('refuses a waiver that was already decided under another intent', async () => {
    const { tx, svc } = setup();
    tx.finance_waivers.findFirst.mockResolvedValue(
      waiver({ status: 'applied', decision_intent_id: 'other' }),
    );
    await expect(svc.decide('w1', T, scope, 'checker', dto())).rejects.toThrow(
      'already been decided',
    );
  });

  it('separates duties: the requester cannot decide', async () => {
    const { tx, svc } = setup();
    tx.finance_waivers.findFirst.mockResolvedValue(waiver());
    await expect(
      svc.decide('w1', T, scope, 'maker', dto()),
    ).rejects.toMatchObject({ code: expect.stringContaining('SEPARATION') });
    expect(tx.finance_waivers.updateMany).not.toHaveBeenCalled();
  });

  it('applying checks currency and headroom against the invoice before claiming', async () => {
    const { tx, svc } = setup();
    tx.finance_waivers.findFirst.mockResolvedValue(waiver());
    (loadWaiverObligation as jest.Mock).mockResolvedValueOnce({
      currency: 'USD',
      headroom: new Prisma.Decimal('50.00'),
    });
    await expect(
      svc.decide('w1', T, scope, 'checker', dto()),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
    (loadWaiverObligation as jest.Mock).mockResolvedValueOnce({
      currency: 'KES',
      headroom: new Prisma.Decimal('4.99'),
    });
    await expect(
      svc.decide('w1', T, scope, 'checker', dto()),
    ).rejects.toMatchObject({ code: expect.stringContaining('HEADROOM') });
    expect(tx.finance_waivers.updateMany).not.toHaveBeenCalled();
    expect((loadWaiverObligation as jest.Mock).mock.calls[0][1]).toMatchObject({
      tenantId: T,
      invoiceId: 'inv1',
      includeRequested: false,
      excludeWaiverId: 'w1',
    });
  });

  it('applies by compare-and-set on status and version, with an audit row', async () => {
    const { tx, svc } = setup();
    tx.finance_waivers.findFirst.mockResolvedValue(waiver());
    tx.finance_waivers.updateMany.mockResolvedValue({ count: 1 });
    await expect(
      svc.decide('w1', T, scope, 'checker', dto()),
    ).resolves.toMatchObject({ status: 'applied', version: 2 });
    expect(tx.finance_waivers.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        id: 'w1',
        tenant_id: T,
        organization_id: 's1',
        status: 'requested',
        version: 1,
      },
      data: {
        status: 'applied',
        decided_by: 'checker',
        decision_intent_id: 'd-int',
        decision_note: 'ok',
        version: { increment: 1 },
      },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'finance.waiver.applied',
      resource_type: 'FinanceWaiver',
      resource_id: 'w1',
    });
  });

  it('rejecting skips the headroom check and stores a null note when none is given', async () => {
    const { tx, svc } = setup();
    tx.finance_waivers.findFirst.mockResolvedValue(waiver());
    tx.finance_waivers.updateMany.mockResolvedValue({ count: 1 });
    await expect(
      svc.decide(
        'w1',
        T,
        scope,
        'checker',
        dto({ decision: 'reject', note: undefined }),
      ),
    ).resolves.toMatchObject({ status: 'rejected', version: 2 });
    expect(loadWaiverObligation).not.toHaveBeenCalled();
    expect(
      tx.finance_waivers.updateMany.mock.calls[0][0].data.decision_note,
    ).toBeNull();
  });

  it('refuses when a concurrent decision wins the claim, without auditing', async () => {
    const { tx, svc } = setup();
    tx.finance_waivers.findFirst.mockResolvedValue(waiver());
    tx.finance_waivers.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      svc.decide('w1', T, scope, 'checker', dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
