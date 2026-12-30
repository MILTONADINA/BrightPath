import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceLedgerCreditService } from '../finance-collection/ledger/ledger-credit.service';
import { FinanceWaiverService } from '../finance-collection/finance-waiver.service';
import { loadLedgerObligation } from '../finance-collection/ledger/ledger-headroom.helper';
import { AidAwardsService } from './aid-awards.service';
import {
  creditInvoice,
  InvoiceOverCreditException,
} from '../finance/credit-invoice';
import {
  quarantineProviderConfirmedMpesa,
  settleQueriedMpesaPayment,
} from '../financial/financial-mpesa-quarantine.helper';
import type { FinanceAdjustmentsAidCreditDto } from './dto/finance-adjustments-aid.dto';
import {
  fromMinorUnits,
  toMinorUnits,
} from './finance-adjustments-money.helper';
import {
  principal,
  TENANT,
  SCHOOL,
  STUDENT,
  INVOICE,
  INTENT,
} from './rows/row-fixtures';
import { DECISION } from './rows/aid-fixtures';

const P = principal({ operationId: 'aid.credit.apply' });
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const LEAF = { tenant_id: TENANT, organization_id: SCHOOL };
const sum = (amount = '0') => ({
  _sum: { amount: new Prisma.Decimal(amount) },
});

async function setup(
  options: {
    total?: string;
    paid?: string;
    allocated?: string;
    unwound?: string;
    credit?: string;
    ledgerWaiver?: string;
    waiver?: string;
    aid?: bigint;
    currency?: string;
  } = {},
) {
  const currency = options.currency ?? 'USD';
  let aid = options.aid ?? 0n;
  const invoice = {
    id: INVOICE,
    student_id: STUDENT,
    organization_id: SCHOOL,
    students: { organization_id: SCHOOL },
    currency,
    status: 'issued',
    total_amount: new Prisma.Decimal(options.total ?? '100.00'),
    amount_paid: new Prisma.Decimal(options.paid ?? '0'),
  };
  const payment = {
    id: 'payment-1',
    student_id: STUDENT,
    invoice_id: INVOICE as string | null,
    amount: new Prisma.Decimal('100.00'),
    currency,
    status: 'pending',
    metadata: {},
  };
  const tx = {
    $queryRaw: jest
      .fn()
      .mockImplementation((query: Prisma.Sql | TemplateStringsArray) => {
        const sql = 'sql' in query ? query.sql : query.join(' ');
        if (sql.includes('FROM public.payments AS candidate')) {
          return Promise.resolve(payment.status === 'pending' ? [payment] : []);
        }
        return Promise.resolve([{ id: DECISION, invoices: 1n, payments: 1n }]);
      }),
    invoices: {
      findFirst: jest.fn().mockImplementation(() => Promise.resolve(invoice)),
      update: jest.fn(),
      updateMany: jest.fn().mockImplementation(
        ({
          data,
        }: {
          data: {
            amount_paid?: { increment: Prisma.Decimal };
            status?: string;
          };
        }) => {
          if (data.amount_paid)
            invoice.amount_paid = invoice.amount_paid.plus(
              data.amount_paid.increment,
            );
          if (data.status) invoice.status = data.status;
          return Promise.resolve({ count: 1 });
        },
      ),
    },
    payments: {
      findFirst: jest
        .fn()
        .mockImplementation(() =>
          Promise.resolve(payment.status === 'pending' ? payment : null),
        ),
      updateMany: jest
        .fn()
        .mockImplementation(({ data }: { data: Partial<typeof payment> }) => {
          Object.assign(payment, data);
          return Promise.resolve({ count: 1 });
        }),
    },
    aid_decisions: {
      findFirst: jest.fn().mockResolvedValue({
        id: DECISION,
        outcome: 'award',
        currency,
        award_minor: toMinorUnits('1000000', currency),
        application: { student_id: STUDENT },
      }),
    },
    aid_credits: {
      findFirst: jest.fn().mockResolvedValue(null),
      aggregate: jest
        .fn()
        .mockImplementation(() =>
          Promise.resolve({ _sum: { amount_minor: aid } }),
        ),
      groupBy: jest
        .fn()
        .mockImplementation(() =>
          Promise.resolve([{ currency, _sum: { amount_minor: aid } }]),
        ),
      create: jest
        .fn()
        .mockImplementation(
          ({ data }: { data: Prisma.aid_creditsUncheckedCreateInput }) => {
            aid += BigInt(data.amount_minor);
            return Promise.resolve({ id: 'credit-1', ...data });
          },
        ),
    },
    ledger_allocations: {
      aggregate: jest
        .fn()
        .mockImplementation(({ where }: { where: { kind: string } }) =>
          Promise.resolve(
            sum(
              where.kind === 'allocate' ? options.allocated : options.unwound,
            ),
          ),
        ),
    },
    ledger_adjustments: {
      findFirst: jest.fn().mockResolvedValue(null),
      aggregate: jest
        .fn()
        .mockImplementation(({ where }: { where: { kind: string } }) =>
          Promise.resolve(
            sum(
              where.kind === 'credit' ? options.credit : options.ledgerWaiver,
            ),
          ),
        ),
      create: jest.fn(),
    },
    finance_waivers: {
      findFirst: jest.fn().mockResolvedValue(null),
      aggregate: jest.fn().mockResolvedValue(sum(options.waiver)),
      create: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (cb: (db: typeof tx) => unknown) => {
      const before = { aid, invoice: { ...invoice }, payment: { ...payment } };
      try {
        return await cb(tx);
      } catch (error) {
        aid = before.aid;
        Object.assign(invoice, before.invoice);
        Object.assign(payment, before.payment);
        throw error;
      }
    }),
  };
  const module = await Test.createTestingModule({
    providers: [
      AidAwardsService,
      FinanceLedgerCreditService,
      FinanceWaiverService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const dto: FinanceAdjustmentsAidCreditDto = {
    intent_id: INTENT,
    decision_id: DECISION,
    obligation_id: INVOICE,
    amount: '10.00',
    currency,
  };
  const result = {
    tx,
    invoice,
    payment,
    dto,
    service: module.get(AidAwardsService),
    credits: module.get(FinanceLedgerCreditService),
    waivers: module.get(FinanceWaiverService),
    db: module.get(PrismaService),
  };
  await module.close();
  return result;
}

function expectNoWrites(tx: Awaited<ReturnType<typeof setup>>['tx']) {
  expect(tx.aid_credits.create).not.toHaveBeenCalled();
  expect(tx.ledger_adjustments.create).not.toHaveBeenCalled();
  expect(tx.finance_waivers.create).not.toHaveBeenCalled();
  expect(tx.audit_logs.create).not.toHaveBeenCalled();
  expect(tx.invoices.update).not.toHaveBeenCalled();
  expect(tx.invoices.updateMany).not.toHaveBeenCalled();
}

describe('W2-09a aid credits share obligation headroom', () => {
  it('W2-09a legacy captured completion automatically quarantines after an aid headroom refusal', async () => {
    const h = await setup();
    await h.service.applyCredit(P, { ...h.dto, amount: '95.00' });
    await expect(
      settleQueriedMpesaPayment(
        h.db,
        TENANT,
        h.payment,
        'completed',
        'Captured',
        SCOPE,
      ),
    ).resolves.toBe(true);
    expect(h.invoice.amount_paid.toFixed(2)).toBe('0.00');
    expect(h.payment).toMatchObject({
      amount: new Prisma.Decimal('100.00'),
      status: 'completed',
      invoice_id: null,
      metadata: {
        needs_review: true,
        provider_confirmed: true,
        original_invoice_id: INVOICE,
        quarantine_kind: 'captured_cash',
        quarantined_at: expect.any(String),
      },
    });
    await expect(
      settleQueriedMpesaPayment(
        h.db,
        TENANT,
        h.payment,
        'completed',
        'Captured',
        SCOPE,
      ),
    ).resolves.toBe(false);
    expect(h.tx.payments.updateMany).toHaveBeenCalledTimes(2);
  });
  it('W2-09a later legacy payment refuses 100.00 after 95.00 aid and preserves captured cash for recovery', async () => {
    const h = await setup();
    await h.service.applyCredit(P, { ...h.dto, amount: '95.00' });
    let refusal: unknown;
    try {
      await h.db.$transaction((tx) =>
        creditInvoice(tx, TENANT, INVOICE, '100.00'),
      );
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(InvoiceOverCreditException);
    expect(h.invoice.amount_paid.toFixed(2)).toBe('0.00');
    expect(h.invoice.status).toBe('issued');
    const recovered = await quarantineProviderConfirmedMpesa(
      h.db,
      TENANT,
      h.payment,
      'Captured',
      refusal,
      SCOPE,
    );
    expect(recovered).toBeInstanceOf(Date);
    expect(h.payment).toMatchObject({
      amount: new Prisma.Decimal('100.00'),
      status: 'completed',
      invoice_id: null,
      metadata: {
        needs_review: true,
        provider_confirmed: true,
        original_invoice_id: INVOICE,
      },
    });
    await expect(
      quarantineProviderConfirmedMpesa(
        h.db,
        TENANT,
        h.payment,
        'Captured',
        refusal,
        SCOPE,
      ),
    ).resolves.toBeNull();
    expect(h.tx.payments.updateMany).toHaveBeenCalledTimes(1);
  });

  it('W2-09a legacy payment first leaves no room for later aid', async () => {
    const h = await setup();
    await expect(
      h.db.$transaction((tx) => creditInvoice(tx, TENANT, INVOICE, '100.00')),
    ).resolves.toBe('paid');
    await expect(
      h.service.applyCredit(P, { ...h.dto, amount: '95.00' }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_HEADROOM_EXCEEDED });
    expect(h.invoice.amount_paid.toFixed(2)).toBe('100.00');
    expect(h.tx.aid_credits.create).not.toHaveBeenCalled();
  });

  it('W2-09a later legacy payment accepts exactly the headroom left by aid, not one cent more', async () => {
    const h = await setup();
    await h.service.applyCredit(P, { ...h.dto, amount: '95.00' });
    await expect(
      h.db.$transaction((tx) => creditInvoice(tx, TENANT, INVOICE, '5.01')),
    ).rejects.toBeInstanceOf(InvoiceOverCreditException);
    await expect(
      h.db.$transaction((tx) => creditInvoice(tx, TENANT, INVOICE, '5.00')),
    ).resolves.toBe('partial');
    expect(h.invoice.amount_paid.toFixed(2)).toBe('5.00');
  });

  it.each([
    ['fully paid', { paid: '100.00' }],
    ['allocated', { allocated: '95.00' }],
    ['credited', { credit: '95.00' }],
    ['ledger-waived', { ledgerWaiver: '95.00' }],
    ['finance-waived', { waiver: '95.00' }],
    ['aid-credited', { aid: 9500n }],
    [
      'combined holds',
      {
        paid: '10',
        allocated: '40',
        unwound: '5',
        credit: '15',
        ledgerWaiver: '10',
        waiver: '15',
        aid: 1000n,
      },
    ],
  ] as const)(
    'W2-09a: refuses aid above a %s invoice headroom without writing',
    async (_name, holds) => {
      const { tx, dto, service } = await setup(holds);
      await expect(service.applyCredit(P, dto)).rejects.toMatchObject({
        code: ErrorCode.FINANCE_HEADROOM_EXCEEDED,
      });
      expectNoWrites(tx);
    },
  );

  it.each([
    ['UGX', 7n, '1'],
    ['USD', 701n, '0.01'],
    ['TND', 7001n, '0.001'],
  ] as const)(
    'W2-09a: %s aid spends exact minor-unit headroom and refuses one unit more',
    async (currency, aid, unit) => {
      const remaining = new Prisma.Decimal('100.00')
        .minus(fromMinorUnits(aid, currency))
        .toFixed(3);
      const h = await setup({ aid, currency });
      await expect(
        h.service.applyCredit(P, {
          ...h.dto,
          amount: new Prisma.Decimal(remaining).plus(unit).toFixed(3),
        }),
      ).rejects.toMatchObject({ code: ErrorCode.FINANCE_HEADROOM_EXCEEDED });
      expectNoWrites(h.tx);
      await expect(
        h.service.applyCredit(P, { ...h.dto, amount: remaining }),
      ).resolves.toMatchObject({ record: 'credit', state: 'applied' });
      expect(h.tx.aid_credits.create).toHaveBeenCalledTimes(1);
      expect(h.tx.aid_credits.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          amount_minor: toMinorUnits(remaining, currency),
        }),
      });
    },
  );

  it('W2-09a: a committed aid credit reduces subsequent waiver and ledger credit headroom', async () => {
    const h = await setup();
    await h.service.applyCredit(P, { ...h.dto, amount: '95.00' });
    const obligation = await h.db.$transaction((tx) =>
      loadLedgerObligation(tx, {
        tenantId: TENANT,
        obligationId: INVOICE,
        scope: SCOPE,
      }),
    );
    expect(obligation.headroom.toFixed(2)).toBe('5.00');
    await expect(
      h.credits.request(TENANT, SCOPE, P.actorId, {
        intent_id: 'credit-intent',
        obligation_id: INVOICE,
        amount: '5.01',
        currency: 'USD',
        reason: 'attack',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_HEADROOM_EXCEEDED });
    await expect(
      h.waivers.request(TENANT, SCOPE, P.actorId, {
        intent_id: 'waiver-intent',
        invoice_id: INVOICE,
        amount: '5.01',
        currency: 'USD',
        reason: 'attack',
        policy_reference: 'policy',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_HEADROOM_EXCEEDED });
    expect(h.tx.ledger_adjustments.create).not.toHaveBeenCalled();
    expect(h.tx.finance_waivers.create).not.toHaveBeenCalled();
    expect(h.tx.invoices.update).not.toHaveBeenCalled();
    expect(h.tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(h.tx.aid_credits.groupBy).toHaveBeenCalledWith({
      by: ['currency'],
      where: { ...LEAF, obligation_id: INVOICE },
      _sum: { amount_minor: true },
    });
  });

  it('W2-09a: takes the shared tenant writer lock before the award lock and obligation reads', async () => {
    const h = await setup();
    await h.service.applyCredit(P, h.dto);
    const [query] = h.tx.$queryRaw.mock.calls[0] as [Prisma.Sql];
    expect(query.sql).toContain('pg_advisory_xact_lock');
    expect(query.sql).toContain("'brightpath:finance:'");
    expect(query.values).toContain(TENANT);
    expect(h.tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      h.tx.aid_decisions.findFirst.mock.invocationCallOrder[0],
    );
    expect(h.tx.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(
      h.tx.invoices.findFirst.mock.invocationCallOrder[0],
    );
  });
});
