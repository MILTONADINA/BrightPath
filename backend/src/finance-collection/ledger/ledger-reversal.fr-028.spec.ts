import { Prisma } from '@prisma/client';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceLedgerCreditService } from './ledger-credit.service';
import {
  mintAuthenticatedProviderReversalEvidence,
  recordProviderReversal,
} from './ledger-provider-reversal.seam';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import {
  APPROVER,
  INVOICE_A,
  INVOICE_B,
  OTHER_SCHOOL,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  netAllocated,
  scope,
} from './ledger.spec-helper';

/**
 * FR-028 / BP-PAYMENT-REVERSAL-001: a provider or manual reversal is a new
 * ledger transition against its source settlement with exact amount and
 * currency, distinct authority and allocation-aware unwinding as appended
 * facts; racing refund, credit and reversal never exceed remaining headroom
 * (BP-PAYMENT-REVERSAL-AC-001, BP-BLUEPRINT-0269-R02-AC-001).
 */
const intent = (n: number) =>
  `12121212-1212-4121-8121-${String(n).padStart(12, '0')}`;
const OTHER_TENANT = '19999999-1111-4111-8111-111111111111';

async function allocated(settlementAmount: string) {
  const store = ledgerStore();
  store.seedSettlement({ amount: settlementAmount });
  store.seedInvoice({ id: INVOICE_A, total: '3000.00' });
  store.seedInvoice({ id: INVOICE_B, total: '3000.00' });
  const allocations = new FinanceLedgerAllocationService(store.prisma as never);
  await allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
    intent_id: intent(100),
    currency: 'KES',
    lines: [
      { obligation_id: INVOICE_A, amount: '600.00' },
      { obligation_id: INVOICE_B, amount: '300.00' },
    ],
  });
  return {
    store,
    reversals: new FinanceLedgerReversalService(store.prisma as never),
  };
}

const reversal = (
  n: number,
  amount: string,
  unwind?: Array<[string, string]>,
) => ({
  intent_id: intent(n),
  settlement_id: SETTLEMENT,
  amount,
  currency: 'KES',
  reason: 'Bank recalled the deposit',
  unwind: unwind?.map(([obligation_id, a]) => ({ obligation_id, amount: a })),
});

describe('FR-028 ledger reversals', () => {
  it('records a reversal within unallocated value as a new transition; the settlement is untouched', async () => {
    const { store, reversals } = await allocated('1000.00');
    const settlementBefore = JSON.stringify(
      store.tx.collection_settlements.rows,
    );
    const req = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      reversal(1, '100.00'),
    );
    expect(req).toMatchObject({
      kind: 'reversal',
      status: 'requested',
      is_payment: false,
    });
    const done = await reversals.decide(req.id, TENANT, scope, APPROVER, {
      intent_id: intent(2),
      decision: 'apply',
    });
    expect(done.status).toBe('applied');
    expect(JSON.stringify(store.tx.collection_settlements.rows)).toBe(
      settlementBefore,
    );
    expect(netAllocated(store.tx.ledger_allocations.rows).toFixed(2)).toBe(
      '900.00',
    );
  });

  it('a reversal beyond unallocated value requires an explicit unwind plan', async () => {
    const { reversals } = await allocated('1000.00');
    await expect(
      reversals.request(TENANT, scope, PREPARER, reversal(3, '400.00')),
    ).rejects.toMatchObject({ code: 'FINANCE.REVERSAL.UNWIND_REQUIRED' });
  });

  it('approval unwinds exactly the planned allocations as appended facts and conserves value', async () => {
    const { store, reversals } = await allocated('1000.00');
    const req = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      reversal(4, '400.00', [[INVOICE_B, '300.00']]),
    );
    await reversals.decide(req.id, TENANT, scope, APPROVER, {
      intent_id: intent(5),
      decision: 'apply',
    });
    const rows = store.tx.ledger_allocations.rows;
    expect(rows.filter((r) => r.kind === 'unwind')).toHaveLength(1);
    expect(rows.filter((r) => r.kind === 'allocate')).toHaveLength(2);
    const net = netAllocated(rows);
    expect(net.toFixed(2)).toBe('600.00');
    expect(
      net.plus(new Prisma.Decimal('400.00')).lte(new Prisma.Decimal('1000.00')),
    ).toBe(true);
  });

  it('refuses an unwind larger than the allocation it names', async () => {
    const { reversals } = await allocated('1000.00');
    await expect(
      reversals.request(
        TENANT,
        scope,
        PREPARER,
        reversal(6, '400.00', [[INVOICE_B, '301.00']]),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
  });

  it('refuses a reversal above the settlement amount and a wrong currency', async () => {
    const { reversals } = await allocated('1000.00');
    await expect(
      reversals.request(
        TENANT,
        scope,
        PREPARER,
        reversal(7, '1000.01', [
          [INVOICE_A, '600.00'],
          [INVOICE_B, '300.00'],
        ]),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    await expect(
      reversals.request(TENANT, scope, PREPARER, {
        ...reversal(8, '10.00'),
        currency: 'USD',
      }),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
  });

  it('the requester cannot approve their own reversal', async () => {
    const { reversals } = await allocated('1000.00');
    const req = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      reversal(9, '50.00'),
    );
    await expect(
      reversals.decide(req.id, TENANT, scope, PREPARER, {
        intent_id: intent(10),
        decision: 'apply',
      }),
    ).rejects.toMatchObject({ code: 'FINANCE.SEPARATION_OF_DUTIES' });
  });

  it('racing a reversal and an allocation never exceeds remaining headroom', async () => {
    const { store, reversals } = await allocated('1000.00');
    const allocations = new FinanceLedgerAllocationService(
      store.prisma as never,
    );
    const results = await Promise.allSettled([
      reversals.request(TENANT, scope, PREPARER, reversal(11, '100.00')),
      allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
        intent_id: intent(12),
        currency: 'KES',
        lines: [{ obligation_id: INVOICE_A, amount: '100.00' }],
      }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('a credit on the obligation does not consume settlement reversal headroom', async () => {
    const { store, reversals } = await allocated('1000.00');
    const credits = new FinanceLedgerCreditService(store.prisma as never);
    await credits.request(TENANT, scope, PREPARER, {
      intent_id: intent(13),
      obligation_id: INVOICE_A,
      amount: '100.00',
      currency: 'KES',
      reason: 'Goodwill credit',
    });
    await expect(
      reversals.request(TENANT, scope, PREPARER, reversal(14, '100.00')),
    ).resolves.toMatchObject({
      status: 'requested',
    });
  });

  it('a provider reversal is refused without authenticated evidence', async () => {
    const { store } = await allocated('1000.00');
    await expect(
      recordProviderReversal(store.prisma as never, {
        tenantId: TENANT,
        organizationId: SCHOOL,
        settlementId: SETTLEMENT,
        providerAccountRef: 'acct-1',
        providerEventId: 'evt-1',
        amount: '10.00',
        currency: 'KES',
      }),
    ).rejects.toMatchObject({ code: 'FINANCE.PROVIDER_EVIDENCE.REQUIRED' });
  });

  it('a provider reversal from evidence is bound to the settlement account and replays once', async () => {
    const store = ledgerStore();
    store.seedSettlement({
      amount: '500.00',
      state: 'captured',
      origin: 'provider',
      provider_account_ref: 'acct-1',
    });
    const evidence = mintAuthenticatedProviderReversalEvidence({
      tenantId: TENANT,
      organizationId: SCHOOL,
      settlementId: SETTLEMENT,
      providerAccountRef: 'acct-1',
      providerEventId: 'evt-9',
      amount: '200.00',
      currency: 'KES',
    });
    const first = await recordProviderReversal(store.prisma as never, evidence);
    const again = await recordProviderReversal(store.prisma as never, evidence);
    expect(first).toMatchObject({ origin: 'provider', status: 'applied' });
    expect(again.id).toBe(first.id);
    const wrongAccount = mintAuthenticatedProviderReversalEvidence({
      ...evidence,
      providerAccountRef: 'acct-2',
      providerEventId: 'evt-10',
    });
    await expect(
      recordProviderReversal(store.prisma as never, wrongAccount),
    ).rejects.toMatchObject({
      code: 'FINANCE.PROVIDER_EVIDENCE.REQUIRED',
    });
    // FR-001: evidence routed to another school never reaches this settlement.
    const otherSchool = mintAuthenticatedProviderReversalEvidence({
      ...evidence,
      organizationId: OTHER_SCHOOL,
      providerEventId: 'evt-11',
    });
    await expect(
      recordProviderReversal(store.prisma as never, otherSchool),
    ).rejects.toThrow('Settlement not found');
  });
});

describe('BP-PAYMENT-REVERSAL-001 FR-028 record one reversal as a new ledger transition', () => {
  it('BP-PAYMENT-REVERSAL-001 FR-028 a replayed request and a replayed approval each return the one stored fact, a sibling school cannot reach the settlement, and a rejected reversal releases its headroom', async () => {
    const { store, reversals } = await allocated('1000.00');
    const req = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      reversal(61, '100.00'),
    );
    const again = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      reversal(61, '100.00'),
    );
    expect(again.id).toBe(req.id);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
    // The one remaining cent beyond the request is not reversible: 100 unallocated is held.
    await expect(
      reversals.request(TENANT, scope, PREPARER, reversal(62, '0.01')),
    ).rejects.toMatchObject({ code: expect.stringMatching(/^FINANCE\./) });
    await expect(
      reversals.request(
        TENANT,
        { tenantWide: false, organizationIds: [OTHER_SCHOOL] },
        PREPARER,
        reversal(63, '1.00'),
      ),
    ).rejects.toBeDefined();
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);

    const decision = {
      intent_id: intent(64),
      decision: 'reject',
      reason: 'Bank retracted',
    } as never;
    const rejected = await reversals.decide(
      req.id,
      TENANT,
      scope,
      APPROVER,
      decision,
    );
    expect(rejected.status).toBe('rejected');
    const replay = await reversals.decide(
      req.id,
      TENANT,
      scope,
      APPROVER,
      decision,
    );
    expect(replay.id).toBe(req.id);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
    // The headroom is free again, and the settlement and allocations are untouched.
    const next = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      reversal(65, '100.00'),
    );
    expect(next.status).toBe('requested');
    expect(netAllocated(store.tx.ledger_allocations.rows).toFixed(2)).toBe(
      '900.00',
    );
    expect(store.tx.collection_settlements.rows).toHaveLength(1);
  });

  it('BP-PAYMENT-REVERSAL-001 FR-028 the approver queue lists only the caller tenant and school, and the requested state once decided', async () => {
    const { store, reversals } = await allocated('1000.00');
    const req = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      reversal(66, '100.00'),
    );
    const own = await reversals.list(TENANT, scope, {
      status: 'requested',
      limit: 100,
    });
    expect(own.data.map((r) => r.id)).toEqual([req.id]);
    const sibling = await reversals.list(
      TENANT,
      { tenantWide: false, organizationIds: [OTHER_SCHOOL] },
      { status: 'requested' },
    );
    expect(sibling.data).toEqual([]);
    const otherTenant = await reversals.list(OTHER_TENANT, scope, {});
    expect(otherTenant.data).toEqual([]);
    await reversals.decide(req.id, TENANT, scope, APPROVER, {
      intent_id: intent(67),
      decision: 'reject',
    });
    const queue = await reversals.list(TENANT, scope, { status: 'requested' });
    expect(queue.data).toEqual([]);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
  });
});
