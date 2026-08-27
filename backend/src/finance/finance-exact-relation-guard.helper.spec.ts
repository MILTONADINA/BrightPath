import { NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ROW = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const scoped: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL],
};

function queryText(query: { strings: readonly string[] }) {
  return query.strings.join('?').replace(/\s+/g, ' ');
}

describe('exact finance relation action guards', () => {
  it('locks all invoice proof rows before accepting an exact action', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ invoices: 1n }])
      .mockResolvedValueOnce([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]);

    await lockAndAssertInvoiceRelations({ $queryRaw: queryRaw } as never, {
      tenantId: TENANT,
      invoiceId: ROW,
      context: 'test invoice action',
      actorScope: scoped,
    });

    expect(queryRaw).toHaveBeenCalledTimes(2);
    const lock = queryRaw.mock.calls[0][0];
    expect(queryText(lock)).toContain('FOR UPDATE OF i');
    expect(queryText(lock)).toContain('locked_items');
    expect(queryText(lock)).toContain('locked_item_fee_structures');
    expect(queryText(lock)).toContain('locked_payments');
    expect(queryText(lock)).toContain(
      "payment.metadata->'invoice_allocations'",
    );
    expect(queryText(lock)).toContain('locked_payment_table_allocations');
    expect(queryText(lock)).toContain('locked_payment_guardian_links');
    expect(queryText(lock)).toContain(
      'locked_payment_overpayment_credit_notes',
    );
    expect(queryText(lock)).toContain('locked_payment_allocation_invoices');
    expect(queryText(lock)).toContain('locked_allocation_invoice_fees');
    expect(queryText(lock)).toContain('locked_allocation_fee_years');
    expect(lock.values).toEqual(expect.arrayContaining([TENANT, ROW, SCHOOL]));
  });

  it('rejects a same-tenant invoice scalar-relation mismatch', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ invoices: 1n }])
      .mockResolvedValueOnce([
        {
          poisoned_invoice_relation: true,
          poisoned_payment_relation: false,
        },
      ]);

    await expect(
      lockAndAssertInvoiceRelations({ $queryRaw: queryRaw } as never, {
        tenantId: TENANT,
        invoiceId: ROW,
        context: 'test invoice action',
      }),
    ).rejects.toThrow(/relation ownership could not be established/);
  });

  it('locks guardian and referenced invoice rows before payment proof', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ payments: 1n }])
      .mockResolvedValueOnce([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]);

    await lockAndAssertPaymentRelations({ $queryRaw: queryRaw } as never, {
      tenantId: TENANT,
      paymentId: ROW,
      context: 'test payment action',
      actorScope: scoped,
    });

    expect(queryRaw).toHaveBeenCalledTimes(2);
    const lock = queryRaw.mock.calls[0][0];
    expect(queryText(lock)).toContain('locked_guardian_link');
    expect(queryText(lock)).toContain('locked_table_allocations');
    expect(queryText(lock)).toContain('locked_overpayment_credit_notes');
    expect(queryText(lock)).toContain('referenced_invoice_ids');
    expect(queryText(lock)).toContain('locked_invoice_terms');
    expect(queryText(lock)).toContain('locked_invoice_fees');
    expect(queryText(lock)).toContain('locked_invoice_fee_orgs');
    expect(queryText(lock)).toContain('locked_invoice_fee_years');
    expect(queryText(lock)).not.toContain('locked_invoice_payments');
    expect(lock.values).toEqual(expect.arrayContaining([TENANT, ROW, SCHOOL]));
  });

  it('rejects a guardian/student or payment/invoice identity mismatch', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ payments: 1n }])
      .mockResolvedValueOnce([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: true,
        },
      ]);

    await expect(
      lockAndAssertPaymentRelations({ $queryRaw: queryRaw } as never, {
        tenantId: TENANT,
        paymentId: ROW,
        context: 'test payment action',
      }),
    ).rejects.toThrow(/relation ownership could not be established/);
  });

  it.each([
    ['invoice', lockAndAssertInvoiceRelations, { invoiceId: ROW }],
    ['payment', lockAndAssertPaymentRelations, { paymentId: ROW }],
  ])(
    'rejects a zero-row %s lock before its poison query',
    async (_, guard, id) => {
      const queryRaw = jest.fn().mockResolvedValueOnce([]);

      await expect(
        guard(
          { $queryRaw: queryRaw } as never,
          {
            tenantId: TENANT,
            context: 'missing exact row',
            ...id,
          } as never,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(queryRaw).toHaveBeenCalledTimes(1);
    },
  );
});
