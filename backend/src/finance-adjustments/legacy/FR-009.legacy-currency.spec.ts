import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { resolveServerPlanCurrency } from '../../finance/payment-plan-currency.helper';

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
    return e instanceof DomainException ? e.code : (e as Error).constructor.name;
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
    expect(where).toMatchObject({ id: INVOICE, tenant_id: TENANT, student_id: STUDENT, deleted_at: null });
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

  it('the plans service never stores the client currency', () => {
    const src = readFileSync(path.resolve(__dirname, '../../finance/payments-plans.service.ts'), 'utf8');
    expect(src).toContain('resolveServerPlanCurrency(');
    expect(src).not.toMatch(/currency:\s*data\.currency/);
    expect(src.match(/data\.currency/g)).toEqual(['data.currency']);
  });

  it('the compiled USD default on payment_plans.currency is dropped', () => {
    const dir = path.resolve(__dirname, '../../../../supabase/migrations');
    const file = readdirSync(dir).find((n) => /^\d{14}_18_finance_legacy_defaults\.sql$/.test(n));
    const sql = file ? readFileSync(path.join(dir, file), 'utf8').replace(/\s+/g, ' ') : '';
    expect(sql).toContain('ALTER TABLE public.payment_plans ALTER COLUMN currency DROP DEFAULT;');
  });
});
