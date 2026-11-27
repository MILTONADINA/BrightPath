import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { resolveServerPlanCurrency } from '../../finance/payment-plan-currency.helper';
import { PaymentsPlansService } from '../../finance/payments-plans.service';

// The behavioural plan-write proof isolates the two relation guards (their own
// specs prove them); the currency resolver it exercises stays real.
jest.mock('../../finance/payment-plan-invoice-link.helper', () => ({
  resolvePlanInvoiceId: jest.fn(
    async (_tx: unknown, _t: unknown, _s: unknown, invoiceId?: string) =>
      invoiceId ?? null,
  ),
}));
jest.mock('../../finance/finance-exact-payment-plan-guard.helper', () => ({
  lockAndAssertPaymentPlanRelations: jest.fn(async () => undefined),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const STUDENT = '66666666-6666-4666-8666-666666666666';
const INVOICE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function invoices(currency: string | null | undefined) {
  return {
    invoices: {
      findFirst: jest
        .fn()
        .mockResolvedValue(currency === undefined ? null : { currency }),
    },
  };
}

async function codeOf(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (e) {
    return e instanceof DomainException
      ? e.code
      : (e as Error).constructor.name;
  }
  return 'resolved';
}

describe('FR-009 legacy payment-plan currency is server-owned and explicit', () => {
  it('takes the linked invoice currency, read with tenant and student predicates', async () => {
    const prisma = invoices('kes');
    const currency = await resolveServerPlanCurrency(prisma as never, {
      tenantId: TENANT,
      studentId: STUDENT,
      invoiceId: INVOICE,
    });
    expect(currency).toBe('KES');
    const where = prisma.invoices.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: INVOICE,
      tenant_id: TENANT,
      student_id: STUDENT,
      deleted_at: null,
    });
  });

  it('a client currency is an assertion only: equal passes, different is refused', async () => {
    await expect(
      resolveServerPlanCurrency(invoices('KES') as never, {
        tenantId: TENANT,
        studentId: STUDENT,
        invoiceId: INVOICE,
        clientCurrency: 'kes',
      }),
    ).resolves.toBe('KES');
    expect(
      await codeOf(() =>
        resolveServerPlanCurrency(invoices('KES') as never, {
          tenantId: TENANT,
          studentId: STUDENT,
          invoiceId: INVOICE,
          clientCurrency: 'USD',
        }),
      ),
    ).toBe(ErrorCode.FINANCE_CURRENCY_MISMATCH);
  });

  it('refuses a standalone plan: no server-owned currency, no compiled default', async () => {
    const prisma = invoices('KES');
    expect(
      await codeOf(() =>
        resolveServerPlanCurrency(prisma as never, {
          tenantId: TENANT,
          studentId: STUDENT,
          clientCurrency: 'USD',
        }),
      ),
    ).toBe(ErrorCode.FINANCE_PROVENANCE_REQUIRED);
    expect(prisma.invoices.findFirst).not.toHaveBeenCalled();
  });

  it('refuses an invoice without a recorded ISO 4217 currency instead of falling back', async () => {
    for (const bad of [null, '', 'KSHS']) {
      expect(
        await codeOf(() =>
          resolveServerPlanCurrency(invoices(bad) as never, {
            tenantId: TENANT,
            studentId: STUDENT,
            invoiceId: INVOICE,
          }),
        ),
      ).toBe(ErrorCode.FINANCE_PROVENANCE_REQUIRED);
    }
  });

  it('an unknown or out-of-scope invoice is not found', async () => {
    expect(
      await codeOf(() =>
        resolveServerPlanCurrency(invoices(undefined) as never, {
          tenantId: TENANT,
          studentId: STUDENT,
          invoiceId: INVOICE,
        }),
      ),
    ).toBe('NotFoundException');
  });

  it('behaviour: the plans service stores the invoice currency and refuses a different client currency before writing', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: STUDENT }]),
      payment_plans: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async (args: { data: Record<string, unknown> }) => ({
          id: 'plan-1',
          ...args.data,
        })),
      },
      payment_installments: {
        createMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
    };
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT, organization_id: 'org-1' }),
      },
      ...invoices('KES'),
      $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) =>
        fn(tx),
      ),
    };
    const service = new PaymentsPlansService(prisma as never);
    const plan = {
      studentId: STUDENT,
      totalAmount: '3000.00',
      installmentsCount: 3,
      frequency: 'monthly',
      startDate: '2026-01-10',
      invoiceId: INVOICE,
    };
    await expect(
      service.createPaymentPlan(TENANT, { ...plan, currency: 'kes' }),
    ).resolves.toMatchObject({
      currency: 'KES',
    });
    expect(tx.payment_plans.create.mock.calls[0][0].data.currency).toBe('KES');
    expect(tx.payment_plans.findFirst.mock.calls[0][0].where.currency).toBe(
      'KES',
    );

    prisma.$transaction.mockClear();
    expect(
      await codeOf(() =>
        service.createPaymentPlan(TENANT, { ...plan, currency: 'USD' }),
      ),
    ).not.toBe('resolved');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('the plans service never stores the client currency', () => {
    const src = readFileSync(
      path.resolve(__dirname, '../../finance/payments-plans.service.ts'),
      'utf8',
    );
    expect(src).toContain('resolveServerPlanCurrency(');
    expect(src).not.toMatch(/currency:\s*data\.currency/);
    expect(src.match(/data\.currency/g)).toEqual(['data.currency']);
  });
});
