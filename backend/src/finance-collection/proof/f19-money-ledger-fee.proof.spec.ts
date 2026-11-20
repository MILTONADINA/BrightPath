/**
 * Feature 19 proof rows FR-009, FR-010, FR-014, FR-018, FR-020 and FR-021.
 * Real services and helpers run against the in-memory ledger store or a
 * Prisma transaction double; only the database boundary is simulated.
 */
import 'reflect-metadata';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { FinanceFeeItemCreateDto } from '../fee-policy/finance-fee-item.dto';
import { FinanceFeeItemService } from '../fee-policy/finance-fee-item.service';
import { exactMoney } from '../finance-collection-intent.helper';
import { FinanceWaiverService } from '../finance-waiver.service';
import {
  evaluateDuePolicy,
  type FinanceDueEvaluationInput,
  type FinanceDuePolicyDecisions,
} from '../due-policy/finance-due-policy-evaluator';
import { FinanceLedgerAllocationService } from '../ledger/ledger-allocation.service';
import { FinanceLedgerCreditService } from '../ledger/ledger-credit.service';
import { FinanceLedgerReadModelService } from '../ledger/ledger-read-model.service';
import {
  APPROVER,
  INVOICE_A,
  PAYER,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  STUDENT,
  TENANT,
  ledgerStore,
  scope,
} from '../ledger/ledger.spec-helper';
import {
  harness,
  intentDto,
  ACTOR,
  TENANT as PROVIDER_TENANT,
} from '../provider/provider.spec-harness';
import {
  requireExplicitCurrency,
  sameExplicitCurrency,
} from '../../finance/currency-default';

const uid = (prefix: number, n: number) =>
  `${String(prefix).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const money = (v: unknown) => (v as Prisma.Decimal).toFixed(2);

const credit = (
  n: number,
  amount: string,
  extra: Record<string, unknown> = {},
) =>
  ({
    intent_id: uid(18, n),
    obligation_id: INVOICE_A,
    amount,
    currency: 'KES',
    reason: 'Fee correction after board decision',
    ...extra,
  }) as never;

const waiver = (
  n: number,
  amount: string,
  extra: Record<string, unknown> = {},
) =>
  ({
    intent_id: uid(20, n),
    invoice_id: INVOICE_A,
    amount,
    currency: 'KES',
    reason: 'Bursary committee decision',
    policy_reference: 'school-waiver-policy-v1',
    ...extra,
  }) as never;

function ledger(total = '1000.00', paid?: string) {
  const store = ledgerStore();
  store.seedInvoice({ id: INVOICE_A, total, paid });
  return {
    store,
    credits: new FinanceLedgerCreditService(store.prisma as never),
    waivers: new FinanceWaiverService(store.prisma as never),
    readModel: new FinanceLedgerReadModelService(store.prisma as never),
  };
}

describe('BP-GLOBAL-AC-006 FR-009 money is exact and carries one explicit ISO 4217 currency', () => {
  it('BP-GLOBAL-AC-006 FR-009 exact money refuses floats, exponents, negatives, zero and more than two places', () => {
    for (const bad of [
      '10',
      '10.5',
      '10.555',
      '1e3',
      '-5.00',
      '0.00',
      '1,000.00',
      ' 10.00',
      '10.00 ',
    ]) {
      expect(() => exactMoney(bad)).toThrow(DomainException);
    }
    expect(exactMoney('0.01').toFixed(2)).toBe('0.01');
    expect(exactMoney('9007199254740.99').toFixed(2)).toBe('9007199254740.99');
    expect(() => exactMoney('90071992547409.99')).toThrow(DomainException);
    expect(exactMoney('0.10').plus(exactMoney('0.20')).toFixed(2)).toBe('0.30');
  });

  it('BP-GLOBAL-AC-006 FR-009 a missing or unsupported currency is refused and never replaced by a default', () => {
    for (const bad of [null, undefined, '', 'ZZZ', 'KE', 'kesh']) {
      let thrown: unknown;
      try {
        requireExplicitCurrency(bad as string | null, 'invoice');
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).code).toBe(
        ErrorCode.FINANCE_CURRENCY_UNRESOLVED,
      );
    }
    expect(requireExplicitCurrency('ugx', 'invoice')).toBe('UGX');
    expect(sameExplicitCurrency(null, null)).toBe(false);
    expect(sameExplicitCurrency('KES', 'UGX')).toBe(false);
  });

  it('BP-GLOBAL-AC-006 FR-009 an invoice has no schema default for currency', () => {
    const schema = readFileSync(
      path.resolve(__dirname, '../../../prisma/schema.prisma'),
      'utf8',
    );
    const model = /^model invoices \{[\s\S]*?^\}/m.exec(schema)?.[0] ?? '';
    const column = /^\s*currency\s.*$/m.exec(model)?.[0] ?? '';
    expect(column).toContain('currency');
    expect(column).not.toMatch(/@default/);
  });

  // The canonical backend-only mount lacks supabase/migrations; skip visibly there.
  const migrationsDir = path.resolve(
    __dirname,
    '../../../../supabase/migrations',
  );
  const itWhereRepoMounted = existsSync(migrationsDir) ? it : it.skip;
  itWhereRepoMounted(
    'BP-GLOBAL-AC-006 FR-009 the migrations drop the invoice currency default and add a database insert guard',
    () => {
      const dir = migrationsDir;
      const guard = readdirSync(dir)
        .filter((f) => f.endsWith('.sql'))
        .sort()
        .map((f) => readFileSync(path.join(dir, f), 'utf8'))
        .join('\n');
      expect(guard).toMatch(
        /ALTER TABLE public\.invoices ALTER COLUMN currency DROP DEFAULT/,
      );
      expect(guard).toMatch(
        /BEFORE INSERT ON public\.invoices[\s\S]*invoices_require_explicit_currency/,
      );
      expect(guard).toMatch(
        /NEW\.currency IS NULL OR NEW\.currency !~ '\^\[A-Z\]\{3\}\$'/,
      );
    },
  );

  it('BP-GLOBAL-AC-006 FR-009 a settlement, credit or waiver in another currency is refused, and a null-currency obligation accepts nothing', async () => {
    const { store, credits, waivers } = ledger('1000.00');
    store.seedSettlement({ amount: '1000.00' });
    const allocations = new FinanceLedgerAllocationService(
      store.prisma as never,
    );
    await expect(
      allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
        intent_id: uid(9, 1),
        currency: 'UGX',
        lines: [{ obligation_id: INVOICE_A, amount: '10.00' }],
      } as never),
    ).rejects.toMatchObject({ code: 'FINANCE.CURRENCY.MISMATCH' });
    await expect(
      credits.request(
        TENANT,
        scope,
        PREPARER,
        credit(1, '10.00', { currency: 'USD' }),
      ),
    ).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.MISMATCH',
    });
    await expect(
      waivers.request(
        TENANT,
        scope,
        PREPARER,
        waiver(1, '10.00', { currency: 'EUR' }),
      ),
    ).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.MISMATCH',
    });
    const unresolved = ledger('100.00');
    const nullStore = ledgerStore();
    nullStore.seedInvoice({ id: INVOICE_A, total: '100.00', currency: null });
    const nullCredits = new FinanceLedgerCreditService(
      nullStore.prisma as never,
    );
    await expect(
      nullCredits.request(TENANT, scope, PREPARER, credit(2, '10.00')),
    ).rejects.toBeInstanceOf(DomainException);
    expect(nullStore.tx.ledger_adjustments.rows).toHaveLength(0);
    expect(unresolved.store.tx.ledger_adjustments.rows).toHaveLength(0);
    expect(store.tx.ledger_allocations.rows).toHaveLength(0);
  });

  it('BP-GLOBAL-AC-006 FR-009 the provider reservation is the server-derived exact amount in the invoice currency, not a client value', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      PROVIDER_TENANT,
      h.scope,
      ACTOR,
      'key-proof-0009',
      intentDto(),
    );
    expect(res.reserved_amount).toBe('1500.00');
    expect(res.currency).toBe('KES');
    const wrongCurrency = harness({ invoice: { currency: 'UGX' } });
    await expect(
      wrongCurrency.intents.initiate(
        PROVIDER_TENANT,
        wrongCurrency.scope,
        ACTOR,
        'key-proof-0010',
        intentDto(),
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(wrongCurrency.initiateSpy).not.toHaveBeenCalled();
  });
});

describe('BP-CAND-0476 FR-010 policy, obligation, settlement, allocation, adjustment and dispute are separate states', () => {
  it('BP-CAND-0476 FR-010 a credit and a waiver discharge an obligation without ever reading as settled', async () => {
    const { store, credits, waivers, readModel } = ledger('1000.00');
    const c = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(10, '400.00'),
    );
    await credits.decide(c.id, TENANT, scope, APPROVER, {
      intent_id: uid(18, 11),
      decision: 'apply',
    } as never);
    const w = await waivers.request(
      TENANT,
      scope,
      PREPARER,
      waiver(10, '600.00'),
    );
    await waivers.decide(w.id, TENANT, scope, APPROVER, {
      intent_id: uid(20, 11),
      decision: 'apply',
    } as never);
    expect(await readModel.balance(INVOICE_A, TENANT, scope)).toMatchObject({
      credited: '400.00',
      waived: '600.00',
      settled_allocated: '0.00',
      outstanding: '0.00',
      settlement_state: 'discharged_without_payment',
    });
    expect(store.tx.collection_settlements.rows).toHaveLength(0);
  });

  it('BP-CAND-0476 FR-010 an indeterminate, failed or accepted provider settlement is never a settled receipt', async () => {
    const store = ledgerStore();
    store.seedInvoice({ id: INVOICE_A, total: '300.00' });
    const readModel = new FinanceLedgerReadModelService(store.prisma as never);
    for (const state of ['accepted', 'indeterminate', 'failed', 'pending']) {
      store.tx.collection_settlements.rows.length = 0;
      store.seedSettlement({
        amount: '300.00',
        state,
        origin: 'provider',
        provider_account_ref: 'acct-1',
      });
      const receipt = await readModel.receipt(SETTLEMENT, TENANT, scope);
      expect({ state, settled: receipt.is_settled }).toEqual({
        state,
        settled: false,
      });
      expect(
        (await readModel.balance(INVOICE_A, TENANT, scope)).settlement_state,
      ).toBe('unsettled');
    }
  });

  it('BP-CAND-0476 FR-010 an allocation correction appends history and the balance follows it without erasing the settlement', async () => {
    const store = ledgerStore();
    store.seedInvoice({ id: INVOICE_A, total: '500.00' });
    store.seedSettlement({ amount: '500.00' });
    const allocations = new FinanceLedgerAllocationService(
      store.prisma as never,
    );
    const readModel = new FinanceLedgerReadModelService(store.prisma as never);
    await allocations.allocate(SETTLEMENT, TENANT, scope, PREPARER, {
      intent_id: uid(10, 1),
      currency: 'KES',
      lines: [{ obligation_id: INVOICE_A, amount: '200.00' }],
    } as never);
    expect(await readModel.balance(INVOICE_A, TENANT, scope)).toMatchObject({
      settled_allocated: '200.00',
      outstanding: '300.00',
      settlement_state: 'partially_settled',
    });
    expect(store.tx.collection_settlements.rows).toHaveLength(1);
    expect(money(store.tx.collection_settlements.rows[0].amount)).toBe(
      '500.00',
    );
  });

  it('BP-CAND-0476 FR-010 the reconciliation never adds two currencies and keeps the non-settled value apart', async () => {
    const store = ledgerStore();
    const base = {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      origin: 'manual',
      state: 'manual',
    };
    store.tx.collection_settlements.rows.push(
      {
        ...base,
        id: 'r1',
        currency: 'GHS',
        amount: new Prisma.Decimal('10.00'),
      },
      {
        ...base,
        id: 'r2',
        currency: 'NGN',
        amount: new Prisma.Decimal('20.00'),
      },
      {
        ...base,
        id: 'r3',
        currency: 'GHS',
        state: 'indeterminate',
        origin: 'provider',
        amount: new Prisma.Decimal('5.00'),
      },
    );
    const report = await new FinanceLedgerReadModelService(
      store.prisma as never,
    ).reconciliation(TENANT, scope, {});
    const byCurrency = Object.fromEntries(
      report.currencies.map((c) => [c.currency, c]),
    );
    expect(Object.keys(byCurrency).sort()).toEqual(['GHS', 'NGN']);
    expect(byCurrency.GHS).toMatchObject({
      settled: '10.00',
      not_settled: '5.00',
    });
    expect(byCurrency.NGN).toMatchObject({
      settled: '20.00',
      not_settled: '0.00',
    });
  });
});

describe('BP-FEE-ITEM-001 FR-014 create or supersede one fee item with exact currency, applicability and due rule', () => {
  const YEAR = uid(14, 1);
  const GRADE = uid(14, 2);
  const OTHER_GRADE = uid(14, 3);
  const ITEM = uid(14, 4);
  const SIBLING = uid(14, 5);
  const createBody = {
    intent_id: uid(14, 6),
    organization_id: SCHOOL,
    academic_year_id: YEAR,
    cohort_grade_level_id: GRADE,
    name: 'Tuition',
    category: 'tuition',
    amount: '1500.00',
    currency: 'KES',
    due_rule: 'days_after_issue' as const,
    due_offset: 30,
  };
  const row = (over: Record<string, unknown> = {}) => ({
    id: ITEM,
    item_key: ITEM,
    version: 3,
    status: 'current',
    organization_id: SCHOOL,
    academic_year_id: YEAR,
    term_id: null,
    cohort_grade_level_id: GRADE,
    name: 'Tuition',
    category: 'tuition',
    amount: new Prisma.Decimal('1500.00'),
    currency: 'KES',
    due_rule: 'days_after_issue',
    due_offset: 30,
    semantic_digest: 'x'.repeat(64),
    ...over,
  });
  function fees(opts: { inUse?: number } = {}) {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      academic_years: { findFirst: jest.fn().mockResolvedValue({ id: YEAR }) },
      terms: { findFirst: jest.fn().mockResolvedValue({ id: 't' }) },
      grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: GRADE }) },
      finance_fee_items: {
        findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
          Promise.resolve(
            where.intent_id ? null : where.id === ITEM ? row() : null,
          ),
        ),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ ...row(), ...data }),
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      finance_obligation_batch_items: {
        count: jest.fn().mockResolvedValue(opts.inUse ?? 0),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { service: new FinanceFeeItemService(prisma as never), tx, prisma };
  }
  const supersede = (over: Record<string, unknown> = {}) => ({
    intent_id: uid(14, 7),
    expected_version: 3,
    organization_id: SCHOOL,
    cohort_grade_level_id: GRADE,
    currency: 'KES',
    name: 'Tuition',
    category: 'tuition',
    amount: '1700.00',
    due_rule: 'days_after_issue' as const,
    due_offset: 30,
    ...over,
  });
  const fixed = { tenantId: TENANT, actorId: PREPARER };

  it('BP-FEE-ITEM-001 FR-014 a stale version, a changed currency or cohort and an in-use item each refuse and leave the prior version untouched', async () => {
    const stale = fees();
    await expect(
      stale.service.supersede(
        ITEM,
        fixed.tenantId,
        scope,
        fixed.actorId,
        supersede({ expected_version: 2 }) as never,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_ITEM_VERSION_CONFLICT,
    });
    const currency = fees();
    await expect(
      currency.service.supersede(
        ITEM,
        fixed.tenantId,
        scope,
        fixed.actorId,
        supersede({ currency: 'TZS' }) as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_CURRENCY_MISMATCH });
    const cohort = fees();
    await expect(
      cohort.service.supersede(
        ITEM,
        fixed.tenantId,
        scope,
        fixed.actorId,
        supersede({ cohort_grade_level_id: OTHER_GRADE }) as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SCOPE_INVALID });
    const inUse = fees({ inUse: 2 });
    await expect(
      inUse.service.supersede(
        ITEM,
        fixed.tenantId,
        scope,
        fixed.actorId,
        supersede() as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_FEE_ITEM_IN_USE });
    for (const h of [stale, currency, cohort, inUse]) {
      expect(h.tx.finance_fee_items.updateMany).not.toHaveBeenCalled();
      expect(h.tx.finance_fee_items.create).not.toHaveBeenCalled();
    }
  });

  it('BP-FEE-ITEM-001 FR-014 a supersede appends the next version by compare-and-set and never edits the amount in place', async () => {
    const h = fees();
    const next = await h.service.supersede(
      ITEM,
      TENANT,
      scope,
      PREPARER,
      supersede() as never,
    );
    const update = h.tx.finance_fee_items.updateMany.mock.calls[0][0];
    expect(update.where).toMatchObject({
      id: ITEM,
      tenant_id: TENANT,
      status: 'current',
      version: 3,
    });
    expect(update.data).not.toHaveProperty('amount');
    expect(h.tx.finance_fee_items.create.mock.calls[0][0].data).toMatchObject({
      supersedes_id: ITEM,
      version: 4,
      currency: 'KES',
      organization_id: SCHOOL,
    });
    expect(next.amount).toBe('1700.00');
  });

  it('BP-FEE-ITEM-001 FR-014 a fee item for a sibling school the preparer does not hold is refused before any transaction', async () => {
    const h = fees();
    await expect(
      h.service.create(TENANT, scope, PREPARER, {
        ...createBody,
        organization_id: SIBLING,
        currency: 'UGX',
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-FEE-ITEM-001 FR-014 a fee item needs a cohort and an ISO currency, an exact amount and no discount field', async () => {
    const check = async (
      over: Record<string, unknown>,
      omit: string[] = [],
    ) => {
      const body: Record<string, unknown> = { ...createBody, ...over };
      for (const k of omit) delete body[k];
      const errors = await validate(
        plainToInstance(FinanceFeeItemCreateDto, body),
        {
          whitelist: true,
          forbidNonWhitelisted: true,
        },
      );
      return errors.map((e) => e.property).sort();
    };
    expect(await check({}, ['cohort_grade_level_id'])).toEqual([
      'cohort_grade_level_id',
    ]);
    expect(await check({}, ['currency'])).toEqual(['currency']);
    expect(await check({ amount: '15.5' })).toEqual(['amount']);
    expect(
      await check({ staff_child_discount: '10.00', discount_percent: 50 }),
    ).toEqual(['discount_percent', 'staff_child_discount']);
  });

  it('BP-FEE-ITEM-001 FR-014 a well-formed but non-ISO currency code is refused instead of being stored', async () => {
    const h = fees();
    await expect(
      h.service.create(TENANT, scope, PREPARER, {
        ...createBody,
        currency: 'ZZZ',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_CURRENCY_UNRESOLVED });
    expect(h.tx.finance_fee_items.create).not.toHaveBeenCalled();
    await expect(
      h.service.create(TENANT, scope, PREPARER, {
        ...createBody,
        currency: 'UGX',
      } as never),
    ).resolves.toMatchObject({
      currency: 'UGX',
    });
  });
});

describe('BP-INVOICE-CREDIT-001 FR-018 apply one authorized exact credit to eligible obligations', () => {
  it('BP-INVOICE-CREDIT-001 FR-018 excess, cross-currency and cross-payer credit each refuse and reserve no headroom', async () => {
    const { store, credits } = ledger('250.00');
    await expect(
      credits.request(TENANT, scope, PREPARER, credit(20, '250.01')),
    ).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    await expect(
      credits.request(
        TENANT,
        scope,
        PREPARER,
        credit(21, '1.00', { currency: 'GHS' }),
      ),
    ).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.MISMATCH',
    });
    await expect(
      credits.request(
        TENANT,
        scope,
        PREPARER,
        credit(22, '1.00', { payer_ref: PAYER }),
      ),
    ).rejects.toMatchObject({
      code: 'FINANCE.PAYER.MISMATCH',
    });
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('BP-INVOICE-CREDIT-001 FR-018 racing credits and a rejected credit conserve exactly one remaining headroom', async () => {
    const { credits } = ledger('1000.00');
    const outcomes = await Promise.allSettled([
      credits.request(TENANT, scope, PREPARER, credit(30, '600.00')),
      credits.request(TENANT, scope, PREPARER, credit(31, '600.00')),
    ]);
    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter((o) => o.status === 'rejected')).toHaveLength(1);
    const winner = (
      outcomes.find((o) => o.status === 'fulfilled') as PromiseFulfilledResult<{
        id: string;
      }>
    ).value;
    await expect(
      credits.request(TENANT, scope, PREPARER, credit(32, '400.01')),
    ).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
    await credits.decide(winner.id, TENANT, scope, APPROVER, {
      intent_id: uid(18, 33),
      decision: 'reject',
    } as never);
    const full = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(34, '1000.00'),
    );
    expect(full.status).toBe('requested');
  });

  it('BP-INVOICE-CREDIT-001 FR-018 a replayed credit request returns the one stored fact and provenance names the requester', async () => {
    const { store, credits } = ledger('100.00');
    const first = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(40, '30.00'),
    );
    const again = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(40, '30.00'),
    );
    expect(again.id).toBe(first.id);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
    expect(store.tx.ledger_adjustments.rows[0]).toMatchObject({
      requested_by: PREPARER,
      kind: 'credit',
      obligation_id: INVOICE_A,
      tenant_id: TENANT,
      status: 'requested',
    });
  });

  it('BP-INVOICE-CREDIT-001 FR-018 a correction after partial settlement is a linked credit; the invoice and the payment record are never modified', async () => {
    const { store, credits, readModel } = ledger('1000.00', '300.00');
    const requested = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(50, '200.00', { correction_of: uid(18, 99) }),
    );
    await credits.decide(requested.id, TENANT, scope, APPROVER, {
      intent_id: uid(18, 51),
      decision: 'apply',
    } as never);
    expect(store.tx.ledger_adjustments.rows[0]).toMatchObject({
      correction_of: uid(18, 99),
      status: 'applied',
    });
    for (const writer of [
      store.tx.invoices.update,
      store.tx.invoices.updateMany,
      store.tx.payments.create,
      store.tx.payments.update,
      store.tx.payments.updateMany,
    ]) {
      expect(writer).not.toHaveBeenCalled();
    }
    expect(await readModel.balance(INVOICE_A, TENANT, scope)).toMatchObject({
      total: '1000.00',
      legacy_recorded_paid: '300.00',
      credited: '200.00',
      outstanding: '500.00',
    });
  });

  it('BP-INVOICE-CREDIT-001 FR-018 a credit cannot be decided by its requester', async () => {
    const { credits } = ledger('100.00');
    const requested = await credits.request(
      TENANT,
      scope,
      PREPARER,
      credit(60, '10.00'),
    );
    await expect(
      credits.decide(requested.id, TENANT, scope, PREPARER, {
        intent_id: uid(18, 61),
        decision: 'apply',
      } as never),
    ).rejects.toMatchObject({ code: 'FINANCE.SEPARATION_OF_DUTIES' });
  });
});

describe('BP-INVOICE-WAIVER-001 FR-020 apply one authorized exact waiver under its own policy and headroom', () => {
  it('BP-INVOICE-WAIVER-001 FR-020 a waiver names its own policy and reason; a body without them is refused at validation', async () => {
    const { FinanceWaiverRequestDto } =
      await import('../dto/finance-waiver.dto');
    const good = waiver(1, '10.00') as Record<string, unknown>;
    const errorsFor = async (
      over: Record<string, unknown>,
      omit: string[] = [],
    ) => {
      const body = { ...good, ...over };
      for (const k of omit) delete body[k];
      return (await validate(plainToInstance(FinanceWaiverRequestDto, body)))
        .map((e) => e.property)
        .sort();
    };
    expect(await errorsFor({})).toEqual([]);
    expect(await errorsFor({}, ['policy_reference'])).toEqual([
      'policy_reference',
    ]);
    expect(await errorsFor({ reason: 'x' })).toEqual(['reason']);
    expect(await errorsFor({ amount: '10' })).toEqual(['amount']);
  });

  it('BP-INVOICE-WAIVER-001 FR-020 a waiver never impersonates cash: it creates no settlement, allocation or payment and leaves the obligation unedited', async () => {
    const { store, waivers, readModel } = ledger('800.00');
    const w = await waivers.request(
      TENANT,
      scope,
      PREPARER,
      waiver(2, '300.00'),
    );
    const applied = await waivers.decide(w.id, TENANT, scope, APPROVER, {
      intent_id: uid(20, 3),
      decision: 'apply',
    } as never);
    expect(applied).toMatchObject({ kind: 'waiver', status: 'applied' });
    expect(store.tx.collection_settlements.rows).toHaveLength(0);
    expect(store.tx.ledger_allocations.rows).toHaveLength(0);
    expect(store.tx.invoices.update).not.toHaveBeenCalled();
    expect(store.tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(await readModel.balance(INVOICE_A, TENANT, scope)).toMatchObject({
      waived: '300.00',
      settled_allocated: '0.00',
      outstanding: '500.00',
      settlement_state: 'unsettled',
    });
  });

  it('BP-INVOICE-WAIVER-001 FR-020 racing waivers and a credit conserve the exact outstanding value', async () => {
    const { store, credits, waivers } = ledger('1000.00', '400.00');
    const results = await Promise.allSettled([
      waivers.request(TENANT, scope, PREPARER, waiver(4, '400.00')),
      waivers.request(TENANT, scope, PREPARER, waiver(5, '400.00')),
      credits.request(TENANT, scope, PREPARER, credit(70, '400.00')),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const held = [
      ...store.tx.ledger_adjustments.rows,
      ...store.tx.finance_waivers.rows,
    ].reduce(
      (acc, r) => acc.plus(r.amount as Prisma.Decimal),
      new Prisma.Decimal(0),
    );
    expect(held.toFixed(2)).toBe('400.00');
    await expect(
      waivers.request(TENANT, scope, PREPARER, waiver(6, '200.01')),
    ).rejects.toMatchObject({
      code: 'FINANCE.HEADROOM.EXCEEDED',
    });
  });

  it('BP-INVOICE-WAIVER-001 FR-020 the credit decision path cannot apply a waiver', async () => {
    const { store, credits, waivers } = ledger('500.00');
    const w = await waivers.request(
      TENANT,
      scope,
      PREPARER,
      waiver(7, '50.00'),
    );
    await expect(
      credits.decide(w.id, TENANT, scope, APPROVER, {
        intent_id: uid(18, 71),
        decision: 'apply',
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.tx.finance_waivers.rows[0].status).toBe('requested');
  });
});

describe('BP-PAYMENT-ACCESSIBLE-UX-001 FR-021 payment outcomes stay honest and prior payment timing never restricts a learner', () => {
  const complete: FinanceDuePolicyDecisions = {
    grace_days: 3,
    notice_days: 7,
    fairness_rule_ref: 'fair-v1',
    partial_value_rule_ref: 'partial-v1',
    dispute_rule_ref: 'dispute-v1',
    appeal_rule_ref: 'appeal-v1',
    allowed_consequences: ['overdue_label', 'reminder'],
  };
  const base = (
    over: Partial<FinanceDueEvaluationInput>,
  ): FinanceDueEvaluationInput => ({
    policy: complete,
    dueDate: '2026-11-01',
    timezone: 'Africa/Accra',
    now: new Date('2026-12-30T12:00:00.000Z'),
    settlement: 'unsettled',
    appealOpen: false,
    ...over,
  });

  it('BP-PAYMENT-ACCESSIBLE-UX-001 FR-021 a timed-out initiation reports the exact fee and currency as indeterminate, never as failed or settled', async () => {
    const h = harness({
      script: () => Promise.reject(new Error('gateway timeout')),
    });
    const res = await h.intents.initiate(
      PROVIDER_TENANT,
      h.scope,
      ACTOR,
      'key-proof-0021',
      intentDto(),
    );
    expect(res).toMatchObject({
      state: 'indeterminate',
      reserved_amount: '1500.00',
      currency: 'KES',
      evidence_conflict: null,
    });
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('BP-PAYMENT-ACCESSIBLE-UX-001 FR-021 no payment timing, settlement state or policy shape ever yields a restriction on a learner', () => {
    const settlements = [
      'unsettled',
      'partial',
      'disputed',
      'indeterminate',
      'settled',
    ] as const;
    const policies = [
      null,
      complete,
      { ...complete, grace_days: null },
      { ...complete, allowed_consequences: ['overdue_label'] },
    ];
    for (const settlement of settlements) {
      for (const policy of policies) {
        for (const now of [
          '2026-11-02T00:00:00Z',
          '2026-11-20T00:00:00Z',
          '2027-06-01T00:00:00Z',
        ]) {
          const out = evaluateDuePolicy(
            base({
              settlement,
              policy: policy as FinanceDuePolicyDecisions | null,
              now: new Date(now),
            }),
          );
          expect(out.restrictions).toEqual([]);
          expect(out.penalty).toBe(false);
        }
      }
    }
  });

  it('BP-PAYMENT-ACCESSIBLE-UX-001 FR-021 an indeterminate payment leaves the case visible for review and sends no reminder or label', () => {
    for (const settlement of [
      'indeterminate',
      'disputed',
      'partial',
    ] as const) {
      expect(evaluateDuePolicy(base({ settlement }))).toMatchObject({
        needs_review: true,
        overdue_label: false,
        reminder: false,
        penalty: false,
      });
    }
  });
});
