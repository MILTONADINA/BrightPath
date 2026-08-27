import { NotFoundException } from '@nestjs/common';
import { lockAndAssertPaymentPlanRelations } from './finance-exact-payment-plan-guard.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import { lockFinanceTenantWriter } from './finance-exact-relation-guard.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn(),
  lockFinanceTenantWriter: jest.fn(),
}));

const invoiceGuard = lockAndAssertInvoiceRelations as jest.Mock;
const tenantWriterGuard = lockFinanceTenantWriter as jest.Mock;
const TENANT = '11111111-1111-4111-8111-111111111111';
const PLAN = '22222222-2222-4222-8222-222222222222';
const INVOICE = '33333333-3333-4333-8333-333333333333';

function sqlText(query: { strings: readonly string[] }): string {
  return query.strings.join('?').replace(/\s+/g, ' ');
}

describe('exact payment-plan action guard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    invoiceGuard.mockResolvedValue(undefined);
    tenantWriterGuard.mockResolvedValue(undefined);
  });

  it('locks the base plan, student graph, and entire schedule before proof', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([
        {
          id: PLAN,
          status: 'active',
          invoice_id: INVOICE,
          student_id: 'student-1',
          currency: 'KES',
          organization_id: 'school-1',
          plans: 1n,
          students: 1n,
          installments: 4n,
        },
      ])
      .mockResolvedValueOnce([
        { poisoned_invoice_relation: false, poisoned_schedule: false },
      ]);
    const tx = { $queryRaw: queryRaw };

    await lockAndAssertPaymentPlanRelations(tx as never, {
      tenantId: TENANT,
      planId: PLAN,
      context: 'test plan',
    });

    expect(tenantWriterGuard).toHaveBeenCalledWith(tx, TENANT);
    expect(tenantWriterGuard.mock.invocationCallOrder[0]).toBeLessThan(
      queryRaw.mock.invocationCallOrder[0],
    );
    const lock = queryRaw.mock.calls[0][0];
    expect(sqlText(lock)).toContain('FOR UPDATE OF plan');
    expect(sqlText(lock)).toContain('FOR UPDATE OF student');
    expect(sqlText(lock)).toContain('FOR UPDATE OF organization');
    expect(sqlText(lock)).toContain('FOR UPDATE OF profile');
    expect(sqlText(lock)).toContain('FOR UPDATE OF installment');
    expect(invoiceGuard).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ invoiceId: INVOICE, tenantId: TENANT }),
    );
    expect(queryRaw.mock.calls[1][0].values).toEqual(
      expect.arrayContaining([TENANT, PLAN]),
    );
  });

  it('rejects a zero-row plan lock before a vacuous schedule preflight', async () => {
    const queryRaw = jest.fn().mockResolvedValueOnce([]);

    await expect(
      lockAndAssertPaymentPlanRelations({ $queryRaw: queryRaw } as never, {
        tenantId: TENANT,
        planId: PLAN,
        context: 'missing plan',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(tenantWriterGuard).toHaveBeenCalledWith(
      expect.objectContaining({ $queryRaw: queryRaw }),
      TENANT,
    );
    expect(invoiceGuard).not.toHaveBeenCalled();
  });

  it.each([
    ['invoice relation', true, false],
    ['schedule/lifecycle', false, true],
  ])('rejects exact %s poison', async (_label, relation, schedule) => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([
        {
          id: PLAN,
          status: 'active',
          invoice_id: null,
          student_id: 'student-1',
          currency: 'KES',
          organization_id: 'school-1',
          plans: 1,
          students: 1,
          installments: 4,
        },
      ])
      .mockResolvedValueOnce([
        {
          poisoned_invoice_relation: relation,
          poisoned_schedule: schedule,
        },
      ]);

    await expect(
      lockAndAssertPaymentPlanRelations({ $queryRaw: queryRaw } as never, {
        tenantId: TENANT,
        planId: PLAN,
        context: 'poisoned plan',
      }),
    ).rejects.toThrow();
  });
});
