import { Prisma } from '@prisma/client';
import { FinanceRefundsLedgerService } from './finance-refunds-ledger.service';
import {
  APPROVER,
  INVOICE_A,
  OTHER_SCHOOL,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  scope,
} from '../finance-collection/ledger/ledger.spec-helper';

/**
 * FR-029 / BP-PAYMENT-REFUND-001 (INV-MONEY-014, INV-MONEY-016..018,
 * INV-MONEY-023): the ledger refund operation. Each block names the acceptance
 * obligation it discharges — one settlement headroom across refunds AND
 * reversals, a distinct approver, the destination and cash custody evidence,
 * a manual refund that never impersonates provider settlement, and one outcome
 * per intent. Every refusal proves nothing was recorded.
 */
const intent = (n: number) =>
  `13131313-1313-4131-8131-${String(n).padStart(12, '0')}`;

function refundDto(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: intent(1),
    settlement_id: SETTLEMENT,
    amount: '120.00',
    currency: 'KES',
    reason: 'Guardian overpaid the term two fee',
    destination_kind: 'cash' as const,
    custody_evidence_ref: 'cash-voucher-17',
    ...overrides,
  };
}

function service(store: ReturnType<typeof ledgerStore>) {
  return new FinanceRefundsLedgerService(store.prisma as never);
}

/**
 * The in-memory store plus transaction rollback: a rejected transaction leaves
 * no fact behind, so an audit failure cannot be read as a committed refund.
 */
function atomicStore() {
  const store = ledgerStore();
  const tables = [
    store.tx.ledger_adjustments.rows,
    store.tx.ledger_allocations.rows,
  ];
  const original = store.prisma.$transaction;
  type TxFn = Parameters<typeof original>[0];
  const atomic = async (fn: TxFn) => {
    const before = tables.map((rows) => rows.length);
    try {
      return await original(fn);
    } catch (error) {
      tables.forEach((rows, index) => {
        rows.length = before[index];
      });
      throw error;
    }
  };
  return {
    ...store,
    prisma: { ...store.prisma, $transaction: atomic },
  };
}

describe('FR-029 ledger refunds', () => {
  it('FR-029 / BP-PAYMENT-REFUND-001 records one refund fact with its destination and custody evidence, and never touches the settlement', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    const settlementBefore = JSON.stringify(
      store.tx.collection_settlements.rows,
    );
    const req = await service(store).request(
      TENANT,
      scope,
      PREPARER,
      refundDto(),
    );
    expect(req).toMatchObject({
      kind: 'refund',
      origin: 'manual',
      status: 'requested',
      settlement_id: SETTLEMENT,
      amount: '120.00',
      currency: 'KES',
      destination_kind: 'cash',
      custody_evidence_ref: 'cash-voucher-17',
      requested_by: PREPARER,
      is_payment: false,
    });
    const done = await service(store).decide(req.id, TENANT, scope, APPROVER, {
      intent_id: intent(2),
      decision: 'apply',
    });
    expect(done).toMatchObject({ status: 'applied', approved_by: APPROVER });
    expect(JSON.stringify(store.tx.collection_settlements.rows)).toBe(
      settlementBefore,
    );
    expect(store.tx.refunds.rows).toHaveLength(0);
    expect(store.audit.create).toHaveBeenCalledTimes(2);
    expect(
      store.audit.create.mock.calls.map(([arg]) => arg.data.action),
    ).toEqual(['finance.refund.requested', 'finance.refund.applied']);
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 replays the same intent to the one committed fact and refuses a changed body under that intent', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    const first = await service(store).request(
      TENANT,
      scope,
      PREPARER,
      refundDto(),
    );
    const replay = await service(store).request(
      TENANT,
      scope,
      PREPARER,
      refundDto(),
    );
    expect(replay.id).toBe(first.id);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
    await expect(
      service(store).request(
        TENANT,
        scope,
        PREPARER,
        refundDto({ amount: '130.00' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 refuses a refund above the one headroom shared with applied reversals, and never clamps it', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    store.tx.ledger_adjustments.rows.push({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000900',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      kind: 'reversal',
      origin: 'manual',
      settlement_id: SETTLEMENT,
      student_id: '33333333-3333-4333-8333-333333333333',
      amount: new Prisma.Decimal('900.00'),
      currency: 'KES',
      status: 'applied',
      intent_id: intent(90),
      requested_by: PREPARER,
      approved_by: APPROVER,
      version: 2,
    });
    await expect(
      service(store).request(
        TENANT,
        scope,
        PREPARER,
        refundDto({ amount: '200.00' }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
    const allowed = await service(store).request(
      TENANT,
      scope,
      PREPARER,
      refundDto({ intent_id: intent(3), amount: '100.00' }),
    );
    expect(allowed.amount).toBe('100.00');
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 refuses a requester who decides their own refund', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    const req = await service(store).request(
      TENANT,
      scope,
      PREPARER,
      refundDto(),
    );
    await expect(
      service(store).decide(req.id, TENANT, scope, PREPARER, {
        intent_id: intent(2),
        decision: 'apply',
      }),
    ).rejects.toMatchObject({ code: 'FINANCE.SEPARATION_OF_DUTIES' });
    const [row] = store.tx.ledger_adjustments.rows;
    expect(row.status).toBe('requested');
    expect(row.approved_by ?? null).toBeNull();
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 separation of duty: refuses to decide a refund whose requester is not recorded (fail closed), with no fact change', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    const req = await service(store).request(
      TENANT,
      scope,
      PREPARER,
      refundDto(),
    );
    const [row] = store.tx.ledger_adjustments.rows;
    row.requested_by = null;
    const before = store.tx.ledger_adjustments.rows.map((r) => ({ ...r }));
    await expect(
      service(store).decide(req.id, TENANT, scope, APPROVER, {
        intent_id: intent(3),
        decision: 'apply',
      }),
    ).rejects.toMatchObject({ code: 'FINANCE.SEPARATION_OF_DUTIES' });
    expect(store.tx.ledger_adjustments.rows).toEqual(before);
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 refuses a currency other than the source settlement currency', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    await expect(
      service(store).request(
        TENANT,
        scope,
        PREPARER,
        refundDto({ currency: 'USD' }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 refuses a settlement that is not conclusively settled value', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00', state: 'accepted' });
    await expect(
      service(store).request(TENANT, scope, PREPARER, refundDto()),
    ).rejects.toMatchObject({ code: 'FINANCE.SETTLEMENT.NOT_CONCLUSIVE' });
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 refuses a provider-settled capture, which only the provider refund operation may refund', async () => {
    const store = ledgerStore();
    store.seedSettlement({
      amount: '1000.00',
      state: 'captured',
      origin: 'provider',
      provider_account_ref: 'mpesa-0042',
    });
    await expect(
      service(store).request(TENANT, scope, PREPARER, refundDto()),
    ).rejects.toMatchObject({ code: 'FINANCE.PROVIDER.NOT_ADMITTED' });
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 refuses a destination outside cash | bank and cash without custody evidence', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    const svc = service(store);
    for (const dto of [
      refundDto({ destination_kind: 'credit_note' }),
      refundDto({ destination_kind: 'provider_account' }),
      refundDto({ destination_kind: 'cash', custody_evidence_ref: null }),
      refundDto({ destination_kind: 'bank', destination_ref: null }),
    ]) {
      await expect(
        svc.request(TENANT, scope, PREPARER, dto),
      ).rejects.toMatchObject({ code: 'FINANCE.PROVENANCE.REQUIRED' });
    }
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
    const bank = await svc.request(
      TENANT,
      scope,
      PREPARER,
      refundDto({
        intent_id: intent(4),
        destination_kind: 'bank',
        destination_ref: 'stanbic-acc-0042',
        custody_evidence_ref: null,
      }),
    );
    expect(bank).toMatchObject({
      destination_kind: 'bank',
      destination_ref: 'stanbic-acc-0042',
      custody_evidence_ref: null,
    });
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 refuses an amount beyond the unallocated value without an unwind plan, and approval appends exactly the planned unwinds', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    store.tx.ledger_allocations.rows.push({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      settlement_id: SETTLEMENT,
      obligation_id: INVOICE_A,
      student_id: '33333333-3333-4333-8333-333333333333',
      kind: 'allocate',
      amount: new Prisma.Decimal('600.00'),
      currency: 'KES',
      intent_id: intent(91),
      allocated_by: PREPARER,
    });
    await expect(
      service(store).request(
        TENANT,
        scope,
        PREPARER,
        refundDto({ amount: '700.00' }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.REVERSAL.UNWIND_REQUIRED' });
    const req = await service(store).request(
      TENANT,
      scope,
      PREPARER,
      refundDto({
        intent_id: intent(5),
        amount: '700.00',
        unwind: [{ obligation_id: INVOICE_A, amount: '300.00' }],
      }),
    );
    await service(store).decide(req.id, TENANT, scope, APPROVER, {
      intent_id: intent(6),
      decision: 'apply',
    });
    const unwinds = store.tx.ledger_allocations.rows.filter(
      (r) => r.kind === 'unwind',
    );
    expect(unwinds).toHaveLength(1);
    expect(unwinds[0]).toMatchObject({
      obligation_id: INVOICE_A,
      settlement_id: SETTLEMENT,
      currency: 'KES',
      cause_adjustment_id: req.id,
    });
    expect(new Prisma.Decimal(String(unwinds[0].amount)).toFixed(2)).toBe(
      '300.00',
    );
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 holds each pending request against the one headroom and releases exactly its own reservation on rejection', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    const svc = service(store);
    const first = await svc.request(
      TENANT,
      scope,
      PREPARER,
      refundDto({ amount: '600.00' }),
    );
    const second = await svc.request(
      TENANT,
      scope,
      PREPARER,
      refundDto({ intent_id: intent(7), amount: '400.00' }),
    );
    await expect(
      svc.request(
        TENANT,
        scope,
        PREPARER,
        refundDto({ intent_id: intent(8), amount: '100.00' }),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    expect(store.tx.ledger_adjustments.rows).toHaveLength(2);
    const rejected = await svc.decide(second.id, TENANT, scope, APPROVER, {
      intent_id: intent(9),
      decision: 'reject',
    });
    expect(rejected.status).toBe('rejected');
    const third = await svc.request(
      TENANT,
      scope,
      PREPARER,
      refundDto({ intent_id: intent(10), amount: '100.00' }),
    );
    expect(third.status).toBe('requested');
    const applied = await svc.decide(first.id, TENANT, scope, APPROVER, {
      intent_id: intent(11),
      decision: 'apply',
    });
    expect(applied.status).toBe('applied');
    const last = await svc.decide(third.id, TENANT, scope, APPROVER, {
      intent_id: intent(12),
      decision: 'apply',
    });
    expect(last.status).toBe('applied');
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 replays one decision under the same intent and refuses a second decision', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    const svc = service(store);
    const req = await svc.request(TENANT, scope, PREPARER, refundDto());
    const applied = await svc.decide(req.id, TENANT, scope, APPROVER, {
      intent_id: intent(2),
      decision: 'apply',
    });
    const replay = await svc.decide(req.id, TENANT, scope, APPROVER, {
      intent_id: intent(2),
      decision: 'apply',
    });
    expect(replay).toMatchObject({
      id: applied.id,
      status: 'applied',
      approved_by: APPROVER,
    });
    await expect(
      svc.decide(req.id, TENANT, scope, APPROVER, {
        intent_id: intent(3),
        decision: 'reject',
      }),
    ).rejects.toThrow('This refund has already been decided');
    await expect(
      svc.decide(req.id, TENANT, scope, APPROVER, {
        intent_id: intent(2),
        decision: 'reject',
      }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 writes its audit fact inside the money transaction: an audit failure leaves no refund or unwind', async () => {
    const store = atomicStore();
    store.seedSettlement({ amount: '1000.00' });
    store.tx.ledger_allocations.rows.push({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000002',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      settlement_id: SETTLEMENT,
      obligation_id: INVOICE_A,
      student_id: '33333333-3333-4333-8333-333333333333',
      kind: 'allocate',
      amount: new Prisma.Decimal('600.00'),
      currency: 'KES',
      intent_id: intent(92),
      allocated_by: PREPARER,
    });
    store.audit.create.mockRejectedValueOnce(new Error('audit store down'));
    await expect(
      service(store).request(
        TENANT,
        scope,
        PREPARER,
        refundDto({
          amount: '700.00',
          unwind: [{ obligation_id: INVOICE_A, amount: '300.00' }],
        }),
      ),
    ).rejects.toThrow('audit store down');
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
    expect(
      store.tx.ledger_allocations.rows.filter((r) => r.kind === 'unwind'),
    ).toHaveLength(0);
  });

  it('FR-029 / BP-PAYMENT-REFUND-001 lists only refund facts in the caller tenant and school, and cannot see a sibling school', async () => {
    const store = ledgerStore();
    store.seedSettlement({ amount: '1000.00' });
    const svc = service(store);
    await svc.request(TENANT, scope, PREPARER, refundDto());
    store.tx.ledger_adjustments.rows.push({
      id: 'cccccccc-cccc-4ccc-8ccc-000000000001',
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      kind: 'refund',
      origin: 'manual',
      settlement_id: '99999999-9999-4999-8999-999999999999',
      student_id: '33333333-3333-4333-8333-333333333333',
      amount: new Prisma.Decimal('10.00'),
      currency: 'KES',
      status: 'requested',
      destination_kind: 'cash',
      custody_evidence_ref: 'v-1',
      requested_by: PREPARER,
      version: 1,
    });
    const page = await svc.list(TENANT, scope, {});
    expect(page.data).toHaveLength(1);
    expect(page.data[0]).toMatchObject({
      kind: 'refund',
      settlement_id: SETTLEMENT,
      destination_kind: 'cash',
    });
    expect(page.complete).toBe(true);
    expect(page.next_cursor).toBeNull();
    await expect(
      svc.request(
        TENANT,
        { tenantWide: false, organizationIds: [OTHER_SCHOOL] },
        PREPARER,
        refundDto({ intent_id: intent(11) }),
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
