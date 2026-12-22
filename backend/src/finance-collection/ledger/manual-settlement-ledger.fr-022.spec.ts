import { Prisma } from '@prisma/client';
import { FinanceCorrectionsService } from '../../finance-adjustments/finance-corrections.service';
import { FinanceSettlementsService } from '../../finance-adjustments/finance-settlements.service';
import {
  financeAdmissionSnapshot,
  financeFenceFixture,
} from '../../finance-adjustments/finance-effect-fence.spec-helper';
import { SETTLEMENT_NAMESPACE } from '../../finance-adjustments/dto/finance-adjustments-settlement.dto';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import {
  APPROVER,
  INVOICE_A,
  INVOICE_B,
  OTHER_SCHOOL,
  PAYER,
  PREPARER,
  SCHOOL,
  STUDENT,
  TENANT,
  ledgerStore,
  scope,
  uuid,
} from './ledger.spec-helper';

/**
 * F18 FR-021 BP-FIN-MANUAL-SETTLEMENT-001 + F19 FR-022 BP-PAYMENT-ALLOCATE-001
 * + F19 FR-028 BP-PAYMENT-REVERSAL-001: a manual settlement recorded through
 * POST /finance/settlements/manual is allocatable and reversible by its own id,
 * and allocation, F18 correction and F19 reversal draw on ONE settlement
 * headroom. Every service is the real one; only Prisma is an in-memory double
 * serialised like the tenant finance writer lock.
 */
type Row = Record<string, unknown>;
const OTHER_TENANT = '19999999-1111-4111-8111-111111111111';
const intent = (n: number) =>
  `cccccccc-cccc-4ccc-8ccc-${String(n).padStart(12, '0')}`;

function f18(actorId: string, operationId: string, organizationId = SCHOOL) {
  return {
    tenantId: TENANT,
    organizationId,
    actorId,
    operationId,
    authoritySnapshot: financeAdmissionSnapshot({ tenantId: TENANT, actorId }),
  };
}

function harness() {
  const store = ledgerStore();
  store.seedInvoice({ id: INVOICE_A, total: '3000.00' });
  store.seedInvoice({ id: INVOICE_B, total: '4000.00' });
  const ledger: Row[] = [];
  const corrections: Row[] = [];
  const authority = financeFenceFixture(
    f18(PREPARER, 'finance.settlement.record_manual'),
  );
  const pick = (rows: Row[], where: Row) =>
    rows.find((r) =>
      Object.entries(where).every(([k, v]) => v === undefined || r[k] === v),
    ) ?? null;
  const approvedOn = (where: Row) =>
    corrections.filter(
      (c) =>
        c.tenant_id === where.tenant_id &&
        c.organization_id === where.organization_id &&
        c.source_id === where.source_id &&
        (c.decision as Row | null)?.decision === 'approved',
    );
  const extras = {
    ...authority,
    staff: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: PREPARER,
          user_id: PREPARER,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          deleted_at: null,
          employment_status: 'active',
        },
      ]),
    },
    ledger_settlements: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        pick(ledger, where),
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { id: uuid(), created_at: new Date(), ...data };
        ledger.push(row);
        return row;
      }),
    },
    ledger_corrections: {
      rows: corrections,
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        pick(corrections, where),
      ),
      findMany: jest.fn(async ({ where }: { where: Row }) => approvedOn(where)),
      aggregate: jest.fn(async ({ where }: { where: Row }) => ({
        _count: { _all: approvedOn(where).length },
        _sum: {
          amount_minor: approvedOn(where).reduce<bigint | null>(
            (acc, c) => (acc ?? 0n) + (c.amount_minor as bigint),
            null,
          ),
        },
      })),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: uuid(),
          created_at: new Date(),
          decision: null,
          ...data,
        };
        corrections.push(row);
        return row;
      }),
    },
    ledger_correction_decisions: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const d = { id: uuid(), created_at: new Date(), ...data };
        const c = corrections.find((x) => x.id === data.correction_id);
        if (c) c.decision = d;
        return d;
      }),
    },
    finance_approval_policies: { findFirst: jest.fn(async () => null) },
    student_guardians: { findFirst: jest.fn(async () => ({ id: 'g' })) },
    // lockSettlement's row lock reads ledger_settlements by (id, tenant, leaf);
    // the tenant finance writer advisory lock answers `locked`.
    $queryRaw: jest.fn(async (q: unknown, ...values: unknown[]) => {
      if (
        typeof q === 'object' &&
        q !== null &&
        'sql' in q &&
        typeof q.sql === 'string'
      )
        return authority.$queryRaw({ sql: q.sql });
      if (!Array.isArray(q) || !q.join('?').includes('ledger_settlements')) {
        return [{ locked: true }];
      }
      const [id, tenantId, organizationId] = values;
      return ledger.filter(
        (r) =>
          r.id === id &&
          r.tenant_id === tenantId &&
          r.organization_id === organizationId,
      );
    }),
  };
  Object.assign(store.tx, extras);
  Object.assign(store.prisma, extras);
  const prisma = store.prisma as never;
  return {
    store,
    ledger,
    corrections,
    settlements: new FinanceSettlementsService(prisma),
    allocations: new FinanceLedgerAllocationService(prisma),
    reversals: new FinanceLedgerReversalService(prisma),
    correctionsSvc: new FinanceCorrectionsService(prisma),
  };
}

type Harness = ReturnType<typeof harness>;

async function recordManual(h: Harness, amount = '5000.00') {
  return h.settlements.record(
    f18(PREPARER, 'finance.settlement.record_manual'),
    {
      intent_id: intent(1),
      kind: 'cash',
      reference_namespace: SETTLEMENT_NAMESPACE.cash,
      reference: 'RCPT-M-1',
      student_id: STUDENT,
      payer_ref: PAYER,
      captured_on: '2026-11-20',
      amount,
      currency: 'KES',
      custody_evidence_ref: 'till-7',
      custody_holder_id: PREPARER,
    } as never,
  );
}

const allocate = (
  h: Harness,
  id: string,
  n: number,
  obligation: string,
  amount: string,
) =>
  h.allocations.allocate(id, TENANT, scope, PREPARER, {
    intent_id: intent(n),
    currency: 'KES',
    lines: [{ obligation_id: obligation, amount }],
  });

async function reverse(h: Harness, id: string, n: number, amount: string) {
  const req = await h.reversals.request(TENANT, scope, PREPARER, {
    intent_id: intent(n),
    settlement_id: id,
    amount,
    currency: 'KES',
    reason: 'Cash deposit recalled by the bank',
  } as never);
  return h.reversals.decide(req.id, TENANT, scope, APPROVER, {
    intent_id: intent(n + 1),
    decision: 'apply',
  });
}

async function correct(
  h: Harness,
  id: string,
  n: number,
  amount: string,
  baseVersion: number,
) {
  const prepared = await h.correctionsSvc.prepare(
    f18(PREPARER, 'finance.correction.prepare'),
    {
      intent_id: intent(n),
      source_id: id,
      kind: 'refund',
      amount,
      currency: 'KES',
      base_version: baseVersion,
      reason: 'overpaid',
      evidence_ref: 'ev-1',
      destination_ref: 'dest-1',
    } as never,
  );
  return h.correctionsSvc.decide(
    f18(APPROVER, 'finance.correction.decide'),
    prepared.id,
    {
      intent_id: intent(n + 1),
      decision: 'approved',
    } as never,
  );
}

describe('F18 FR-021 / F19 FR-022 / FR-028 a recorded manual settlement shares one ledger', () => {
  it('BP-FIN-MANUAL-SETTLEMENT-001 FR-021: recording writes the collection-ledger fact atomically under the same id', async () => {
    const h = harness();
    const res = await recordManual(h);
    const facts = h.store.tx.collection_settlements.rows;
    expect(facts).toHaveLength(1);
    expect(facts[0]).toMatchObject({
      id: res.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      origin: 'manual',
      state: 'manual',
      currency: 'KES',
      recorded_by: PREPARER,
      intent_id: intent(1),
    });
    expect((facts[0].amount as Prisma.Decimal).toFixed(2)).toBe('5000.00');
    // A replay of the same intent writes neither fact twice.
    await recordManual(h);
    expect(h.ledger).toHaveLength(1);
    expect(facts).toHaveLength(1);
  });

  it('BP-PAYMENT-ALLOCATE-001 FR-022: a manual settlement is allocated to an obligation by its recorded id', async () => {
    const h = harness();
    const { id } = await recordManual(h);
    const res = await allocate(h, id, 10, INVOICE_A, '1200.00');
    expect(res.replayed).toBe(false);
    expect(res.allocations).toHaveLength(1);
    expect(res.settlement).toMatchObject({
      is_settled: true,
      allocated: '1200.00',
      unallocated: '3800.00',
    });
    expect(h.store.tx.ledger_allocations.rows[0]).toMatchObject({
      settlement_id: id,
      obligation_id: INVOICE_A,
      organization_id: SCHOOL,
      kind: 'allocate',
    });
  });

  it('BP-FIN-MANUAL-SETTLEMENT-001 FR-021: reading a manual settlement after allocation reports the real unapplied remainder, not the whole amount', async () => {
    const h = harness();
    const { id } = await recordManual(h);
    const before = await h.settlements.get(
      f18(PREPARER, 'finance.settlement.get'),
      id,
    );
    expect(before.unallocated.amount).toBe('5000.00');
    await allocate(h, id, 10, INVOICE_A, '1200.00');
    const after = await h.settlements.get(
      f18(PREPARER, 'finance.settlement.get'),
      id,
    );
    expect(after.money.amount).toBe('5000.00');
    expect(after.unallocated.amount).toBe('3800.00');
    expect(after.unallocated.amount_minor).toBe('380000');
  });

  it('BP-PAYMENT-REVERSAL-001 FR-028: a manual settlement is reversed by its recorded id as an appended transition', async () => {
    const h = harness();
    const { id } = await recordManual(h);
    const before = JSON.stringify(h.store.tx.collection_settlements.rows);
    const done = await reverse(h, id, 20, '700.00');
    expect(done).toMatchObject({ kind: 'reversal', status: 'applied' });
    expect(h.store.tx.ledger_adjustments.rows[0]).toMatchObject({
      settlement_id: id,
      kind: 'reversal',
      status: 'applied',
    });
    expect(JSON.stringify(h.store.tx.collection_settlements.rows)).toBe(before);
    expect(h.ledger).toHaveLength(1);
  });

  it('INV-MONEY headroom F18 SC-002: allocation + correction + reversal share one headroom and never exceed the settled amount', async () => {
    const h = harness();
    const { id } = await recordManual(h, '5000.00');
    await allocate(h, id, 30, INVOICE_A, '3000.00');
    await reverse(h, id, 31, '1000.00');
    // 1000.00 remains: a correction above it is refused, the exact rest passes.
    await expect(correct(h, id, 33, '1000.01', 0)).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    await correct(h, id, 35, '1000.00', 0);
    // Nothing remains for any of the three draws.
    await expect(allocate(h, id, 37, INVOICE_B, '0.01')).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    await expect(correct(h, id, 38, '0.01', 1)).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    await expect(reverse(h, id, 40, '0.01')).rejects.toMatchObject({
      code: 'FINANCE.REVERSAL.UNWIND_REQUIRED',
    });
    const allocated = h.store.tx.ledger_allocations.rows
      .filter((r) => r.settlement_id === id && r.kind === 'allocate')
      .reduce(
        (a, r) => a.plus(r.amount as Prisma.Decimal),
        new Prisma.Decimal(0),
      );
    const reversed = h.store.tx.ledger_adjustments.rows
      .filter((r) => r.settlement_id === id && r.status === 'applied')
      .reduce(
        (a, r) => a.plus(r.amount as Prisma.Decimal),
        new Prisma.Decimal(0),
      );
    const corrected = h.corrections
      .filter((c) => (c.decision as Row | null)?.decision === 'approved')
      .reduce((a, c) => a + (c.amount_minor as bigint), 0n);
    expect(allocated.plus(reversed).toFixed(2)).toBe('4000.00');
    expect(corrected).toBe(100000n);
  });

  it('INV-MONEY headroom F18 SC-002: an approved correction is spent before allocation, so allocation cannot re-spend it', async () => {
    const h = harness();
    const { id } = await recordManual(h, '5000.00');
    await correct(h, id, 50, '4500.00', 0);
    await expect(
      allocate(h, id, 52, INVOICE_A, '501.00'),
    ).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    const ok = await allocate(h, id, 53, INVOICE_A, '500.00');
    expect(ok.settlement.unallocated).toBe('0.00');
    expect(h.store.tx.ledger_allocations.rows).toHaveLength(1);
  });

  it('BP-GLOBAL-AC-003 FR-001: a manual settlement in another school or tenant still answers 404 for allocation, reversal and correction', async () => {
    const h = harness();
    const { id } = await recordManual(h);
    const otherSchool = { tenantWide: false, organizationIds: [OTHER_SCHOOL] };
    const line = {
      intent_id: intent(60),
      currency: 'KES',
      lines: [{ obligation_id: INVOICE_A, amount: '1.00' }],
    };
    await expect(
      h.allocations.allocate(id, TENANT, otherSchool, PREPARER, line),
    ).rejects.toMatchObject({ status: 404, message: 'Settlement not found' });
    await expect(
      h.allocations.allocate(id, OTHER_TENANT, scope, PREPARER, line),
    ).rejects.toMatchObject({ status: 404, message: 'Settlement not found' });
    const rev = {
      intent_id: intent(61),
      settlement_id: id,
      amount: '1.00',
      currency: 'KES',
      reason: 'Cash deposit recalled by the bank',
    } as never;
    await expect(
      h.reversals.request(TENANT, otherSchool, PREPARER, rev),
    ).rejects.toMatchObject({ status: 404, message: 'Settlement not found' });
    await expect(
      h.reversals.request(OTHER_TENANT, scope, PREPARER, rev),
    ).rejects.toMatchObject({ status: 404, message: 'Settlement not found' });
    await expect(
      h.correctionsSvc.prepare(
        f18(PREPARER, 'finance.correction.prepare', OTHER_SCHOOL),
        {
          intent_id: intent(62),
          source_id: id,
          kind: 'refund',
          amount: '1.00',
          currency: 'KES',
          base_version: 0,
          reason: 'overpaid',
          evidence_ref: 'ev-1',
        } as never,
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(h.store.tx.ledger_allocations.rows).toHaveLength(0);
    expect(h.store.tx.ledger_adjustments.rows).toHaveLength(0);
    expect(h.corrections).toHaveLength(0);
  });

  it('FR-009 exact money: an amount the collection ledger cannot hold exactly is refused and nothing is written', async () => {
    const h = harness();
    await expect(
      h.settlements.record(f18(PREPARER, 'finance.settlement.record_manual'), {
        intent_id: intent(70),
        kind: 'cash',
        reference_namespace: SETTLEMENT_NAMESPACE.cash,
        reference: 'RCPT-LYD',
        student_id: STUDENT,
        payer_ref: PAYER,
        captured_on: '2026-11-20',
        amount: '10.125',
        currency: 'LYD',
        custody_evidence_ref: 'till-7',
        custody_holder_id: PREPARER,
      } as never),
    ).rejects.toMatchObject({ code: 'FINANCE.AMOUNT.NOT_REPRESENTABLE' });
    expect(h.ledger).toHaveLength(0);
    expect(h.store.tx.collection_settlements.rows).toHaveLength(0);
  });
});
