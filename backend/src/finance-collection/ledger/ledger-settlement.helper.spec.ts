import { ConflictException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { semanticDigest } from '../finance-collection-intent.helper';
import { writeLedgerAudit } from './ledger-audit.helper';
import {
  applyProviderSettlementOutcome,
  mintAuthenticatedProviderSettlementOutcome,
  recordManualLedgerSettlement,
} from './ledger-settlement.helper';

jest.mock('./ledger-audit.helper', () => ({ writeLedgerAudit: jest.fn() }));

const TENANT = 't-1';
const SCHOOL = 's-1';
const base = {
  tenantId: TENANT,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
  actorId: 'actor-1',
  intentId: 'intent-1',
  studentId: 'stu-1',
  payerRef: 'payer-1',
  amount: '10.00',
  currency: 'USD',
  bankReference: 'REF-1',
};
const digestFor = (
  extra: Partial<typeof base> & { src?: string | null } = {},
) =>
  semanticDigest('finance.settlement.manual', {
    student_id: extra.studentId ?? base.studentId,
    payer_ref: base.payerRef,
    amount: extra.amount ?? base.amount,
    currency: base.currency,
    bank_reference: base.bankReference,
    source_payment_id: extra.src ?? null,
  });

function makeTx() {
  return {
    collection_settlements: {
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    students: { findFirst: jest.fn() },
  };
}

describe('recordManualLedgerSettlement', () => {
  beforeEach(() => jest.clearAllMocks());

  it('creates a manual settlement under the learner school and audits it', async () => {
    const tx = makeTx();
    tx.collection_settlements.findFirst.mockResolvedValue(null);
    tx.students.findFirst.mockResolvedValue({
      id: 'stu-1',
      organization_id: SCHOOL,
    });
    tx.collection_settlements.create.mockResolvedValue({ id: 'set-1' });

    const row = await recordManualLedgerSettlement(tx as never, base);

    expect(row).toEqual({ id: 'set-1' });
    expect(tx.collection_settlements.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        intent_id: 'intent-1',
        organization_id: { in: [SCHOOL] },
      },
    });
    expect(tx.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'stu-1',
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL] },
      },
      select: { id: true, organization_id: true },
    });
    const data = tx.collection_settlements.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      state: 'manual',
      origin: 'manual',
      source_payment_id: null,
      recorded_by: 'actor-1',
      semantic_digest: digestFor(),
    });
    expect(String(data.amount)).toBe('10');
    expect(writeLedgerAudit).toHaveBeenCalledWith(tx, {
      tenantId: TENANT,
      actorId: 'actor-1',
      resourceType: 'LedgerSettlement',
      resourceId: 'set-1',
      action: 'finance.settlement.manual_recorded',
    });
  });

  it('omits the school predicate for a tenant-wide actor and keeps the source payment', async () => {
    const tx = makeTx();
    tx.collection_settlements.findFirst.mockResolvedValue(null);
    tx.students.findFirst.mockResolvedValue({
      id: 'stu-1',
      organization_id: SCHOOL,
    });
    tx.collection_settlements.create.mockResolvedValue({ id: 'set-2' });

    await recordManualLedgerSettlement(tx as never, {
      ...base,
      scope: { tenantWide: true, organizationIds: [] },
      sourcePaymentId: 'pay-9',
    });

    expect(tx.collection_settlements.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      intent_id: 'intent-1',
    });
    expect(
      tx.collection_settlements.create.mock.calls[0][0].data.source_payment_id,
    ).toBe('pay-9');
  });

  it('returns the stored row on an exact replay without writing or auditing', async () => {
    const tx = makeTx();
    const stored = { id: 'set-1', semantic_digest: digestFor() };
    tx.collection_settlements.findFirst.mockResolvedValue(stored);

    await expect(recordManualLedgerSettlement(tx as never, base)).resolves.toBe(
      stored,
    );
    expect(tx.students.findFirst).not.toHaveBeenCalled();
    expect(tx.collection_settlements.create).not.toHaveBeenCalled();
    expect(writeLedgerAudit).not.toHaveBeenCalled();
  });

  it('refuses a replay of the intent id with a different request', async () => {
    const tx = makeTx();
    tx.collection_settlements.findFirst.mockResolvedValue({
      id: 'set-1',
      semantic_digest: digestFor({ amount: '99.00' }),
    });
    await expect(
      recordManualLedgerSettlement(tx as never, base),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.collection_settlements.create).not.toHaveBeenCalled();
  });

  it('refuses a learner outside the actor scope and writes nothing', async () => {
    const tx = makeTx();
    tx.collection_settlements.findFirst.mockResolvedValue(null);
    tx.students.findFirst.mockResolvedValue(null);
    await expect(
      recordManualLedgerSettlement(tx as never, base),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.collection_settlements.create).not.toHaveBeenCalled();
    expect(writeLedgerAudit).not.toHaveBeenCalled();
  });

  it('rejects inexact money before touching the database', async () => {
    const tx = makeTx();
    await expect(
      recordManualLedgerSettlement(tx as never, { ...base, amount: '10.5' }),
    ).rejects.toBeDefined();
    expect(tx.collection_settlements.findFirst).not.toHaveBeenCalled();
  });
});

describe('provider settlement outcome', () => {
  beforeEach(() => jest.clearAllMocks());
  const fields = {
    tenantId: TENANT,
    organizationId: SCHOOL,
    settlementId: 'set-1',
    providerAccountRef: 'acct-1',
    providerEventId: 'evt-1',
    outcome: 'captured' as const,
  };

  it('mints a frozen outcome', () => {
    const minted = mintAuthenticatedProviderSettlementOutcome(fields);
    expect(minted).toEqual(fields);
    expect(Object.isFrozen(minted)).toBe(true);
    expect(minted).not.toBe(fields);
  });

  it('refuses an outcome that was not minted from authenticated evidence', async () => {
    const tx = makeTx();
    const err = await applyProviderSettlementOutcome(tx as never, {
      ...fields,
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect(tx.collection_settlements.findFirst).not.toHaveBeenCalled();
  });

  it('looks the settlement up by tenant, school, provider origin and account', async () => {
    const tx = makeTx();
    tx.collection_settlements.findFirst.mockResolvedValue(null);
    await expect(
      applyProviderSettlementOutcome(
        tx as never,
        mintAuthenticatedProviderSettlementOutcome(fields),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.collection_settlements.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'set-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        origin: 'provider',
        provider_account_ref: 'acct-1',
      },
    });
  });

  it('is idempotent when the settlement is already in the reported state', async () => {
    const tx = makeTx();
    const row = { id: 'set-1', state: 'captured', version: 3 };
    tx.collection_settlements.findFirst.mockResolvedValue(row);
    await expect(
      applyProviderSettlementOutcome(
        tx as never,
        mintAuthenticatedProviderSettlementOutcome(fields),
      ),
    ).resolves.toBe(row);
    expect(tx.collection_settlements.updateMany).not.toHaveBeenCalled();
    expect(writeLedgerAudit).not.toHaveBeenCalled();
  });

  it.each(['manual', 'failed', 'captured'])(
    'refuses to move a settlement already conclusive as %s',
    async (state) => {
      const tx = makeTx();
      tx.collection_settlements.findFirst.mockResolvedValue({
        id: 'set-1',
        state,
        version: 1,
      });
      const outcome = mintAuthenticatedProviderSettlementOutcome({
        ...fields,
        outcome: 'indeterminate',
      });
      await expect(
        applyProviderSettlementOutcome(tx as never, outcome),
      ).rejects.toMatchObject({
        code: ErrorCode.FINANCE_SETTLEMENT_NOT_CONCLUSIVE,
      });
      expect(tx.collection_settlements.updateMany).not.toHaveBeenCalled();
    },
  );

  it.each(['accepted', 'indeterminate'])(
    'moves %s to captured by compare-and-set on version and audits',
    async (state) => {
      const tx = makeTx();
      tx.collection_settlements.findFirst.mockResolvedValue({
        id: 'set-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state,
        version: 4,
      });
      tx.collection_settlements.updateMany.mockResolvedValue({ count: 1 });

      const result = await applyProviderSettlementOutcome(
        tx as never,
        mintAuthenticatedProviderSettlementOutcome(fields),
      );

      expect(result).toMatchObject({ state: 'captured', version: 5 });
      const call = tx.collection_settlements.updateMany.mock.calls[0][0];
      expect(call.where).toEqual({
        id: 'set-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 4,
      });
      expect(call.data).toMatchObject({
        state: 'captured',
        evidence_ref: 'evt-1',
        version: { increment: 1 },
      });
      expect(writeLedgerAudit).toHaveBeenCalledWith(tx, {
        tenantId: TENANT,
        actorId: null,
        resourceType: 'LedgerSettlement',
        resourceId: 'set-1',
        action: 'finance.settlement.provider_captured',
      });
    },
  );

  it('fails closed without audit when the version moved concurrently', async () => {
    const tx = makeTx();
    tx.collection_settlements.findFirst.mockResolvedValue({
      id: 'set-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      state: 'accepted',
      version: 4,
    });
    tx.collection_settlements.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      applyProviderSettlementOutcome(
        tx as never,
        mintAuthenticatedProviderSettlementOutcome(fields),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_HEADROOM_EXCEEDED });
    expect(writeLedgerAudit).not.toHaveBeenCalled();
  });
});
