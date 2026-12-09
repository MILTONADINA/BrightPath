import {
  prismaSqlDouble,
  prismaPromise,
} from '../common/testing/prisma-sql.spec-helper';
import {
  invoiceRow,
  paymentRow,
  idempotencyRow,
  invoiceResult,
} from './finance-rows.spec-helper';
import { applyPaymentAcrossInvoices } from './reconciliation-multi-apply';
import { ConflictException } from '@nestjs/common';
import { InvoiceOverCreditException } from './credit-invoice';
import { mockObligationHeadroom } from '../common/testing/empty-obligation-headroom.spec-helper';
import { Prisma } from '@prisma/client';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
  lockAndAssertInvoiceRelations: jest
    .fn()
    .mockImplementation(async (tx: unknown, args: Record<string, unknown>) =>
      Object.freeze({
        tx,
        tenantId: args.tenantId,
        invoiceId: args.invoiceId,
        actorScope: args.actorScope,
      }),
    ),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));

/**
 * R4-09 regression: a lump-sum payment that covers several invoices must credit
 * EVERY matched invoice, not only the first. The prior single-scalar-claim path
 * short-circuited after invoice #1 (payments.invoice_id no longer null) yet
 * reported all invoices as matched.
 */
describe('applyPaymentAcrossInvoices', () => {
  // Models the post-increment status flow (R10-09 sibling). creditInvoice does an
  // atomic `invoices.updateMany {increment}` first — a missing invoice claims 0
  // rows and is skipped — then setInvoiceStatusFromCurrentPaid re-reads via
  // `invoices.findFirst` and derives the status from the POST-increment total. We
  // track a per-id running paid total so the re-read reflects the increment.
  const makeTx = (
    claimCount = 1,
    startPaid: Record<string, number> = {},
    totals: Record<string, number> = {},
  ) => {
    const paid: Record<string, number> = { ...startPaid };
    const client = prismaSqlDouble();
    mockObligationHeadroom(client);
    const payments = {
      updateMany: jest
        .spyOn(client.payments, 'updateMany')
        .mockResolvedValue({ count: claimCount }),
      findFirst: jest
        .spyOn(client.payments, 'findFirst')
        .mockResolvedValue(paymentRow()),
    };
    const invoices = {
      updateMany: jest
        .spyOn(client.invoices, 'updateMany')
        .mockImplementation(({ where, data }) =>
          prismaPromise(() => {
            const id = where?.id;
            if (typeof id !== 'string')
              throw new Error('Expected an exact invoice id');
            if (id === 'i-missing') return { count: 0 };
            const update = data.amount_paid;
            if (
              update &&
              typeof update === 'object' &&
              'increment' in update &&
              update.increment !== undefined
            ) {
              paid[id] = new Prisma.Decimal(paid[id] ?? 0)
                .plus(update.increment.toString())
                .toNumber();
            }
            return { count: 1 };
          }),
        ),
      findFirst: jest
        .spyOn(client.invoices, 'findFirst')
        .mockImplementation((args) =>
          invoiceResult(() => {
            const id = args?.where?.id;
            if (typeof id !== 'string')
              throw new Error('Expected an exact invoice id');
            return id === 'i-missing'
              ? null
              : {
                  ...invoiceRow({
                    id,
                    amount_paid: new Prisma.Decimal(paid[id] ?? 0),
                    total_amount: new Prisma.Decimal(totals[id] ?? 100),
                  }),
                  students: { organization_id: 'school-1' },
                };
          }),
        ),
    };
    const idempotency_keys = {
      create: jest
        .spyOn(client.idempotency_keys, 'create')
        .mockResolvedValue(idempotencyRow()),
      deleteMany: jest
        .spyOn(client.idempotency_keys, 'deleteMany')
        .mockResolvedValue({ count: 1 }),
    };
    return { client, payments, invoices, idempotency_keys };
  };

  it('returns [] for an empty application list (no claim attempted)', async () => {
    const tx = makeTx();
    const credited = await applyPaymentAcrossInvoices(
      tx.client,
      'p1',
      't1',
      0,
      [],
    );
    expect(credited).toEqual([]);
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('claims the payment ONCE then credits EVERY invoice (R4-09)', async () => {
    const tx = makeTx();
    const credited = await applyPaymentAcrossInvoices(
      tx.client,
      'p1',
      't1',
      100,
      [
        { invoiceId: 'i1', amount: '60.00' },
        { invoiceId: 'i2', amount: '40.00' },
      ],
    );

    // single batch claim, marked with the first invoice id
    expect(tx.payments.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: 'p1',
        tenant_id: 't1',
        invoice_id: null,
        status: 'completed',
        deleted_at: null,
        amount: 100,
        currency: null,
      },
      data: { invoice_id: 'i1' },
    });
    expect(tx.payments.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'p1',
          tenant_id: 't1',
          invoice_id: 'i1',
        }),
      }),
    );
    // both invoices credited via creditInvoice: each does an atomic increment
    // then a status derived from the POST-increment total (i1: 0+60=60/100 →
    // partial; i2: 0+40=40/100 → partial). 2 invoices × (increment + status) = 4.
    expect(tx.invoices.updateMany).toHaveBeenCalledTimes(4);
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'i1',
        tenant_id: 't1',
        deleted_at: null,
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      data: { amount_paid: { increment: new Prisma.Decimal('60.00') } },
    });
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'i1', tenant_id: 't1', deleted_at: null },
      data: expect.objectContaining({ status: 'partial' }),
    });
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'i2',
        tenant_id: 't1',
        deleted_at: null,
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      data: { amount_paid: { increment: new Prisma.Decimal('40.00') } },
    });
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'i2', tenant_id: 't1', deleted_at: null },
      data: expect.objectContaining({ status: 'partial' }),
    });
    expect(credited).toEqual(['i1', 'i2']);
  });

  it('R13-02: rejects a stale split that exceeds the current remaining balance', async () => {
    // A stale application of 1000 no longer fits an invoice whose live balance
    // is 200. Clamping after the whole payment is claimed would strand 800, so
    // the full transaction must abort.
    const tx = makeTx(1, { i1: 800 }, { i1: 1000 });
    await expect(
      applyPaymentAcrossInvoices(tx.client, 'p1', 't1', 1000, [
        { invoiceId: 'i1', amount: '1000.00' },
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
    // Clamping to 200 after claiming a 1000 payment would strand 800. The
    // transaction aborts before any invoice write instead.
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('R13-02: aborts rather than claiming a payment for an already-paid invoice', async () => {
    const tx = makeTx(1, { i1: 1000 }, { i1: 1000 });
    await expect(
      applyPaymentAcrossInvoices(tx.client, 'p1', 't1', 500, [
        { invoiceId: 'i1', amount: '500.00' },
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('credits nothing and returns [] when the payment is already claimed (count 0)', async () => {
    const tx = makeTx(0);
    const credited = await applyPaymentAcrossInvoices(
      tx.client,
      'p1',
      't1',
      100,
      [
        { invoiceId: 'i1', amount: '60.00' },
        { invoiceId: 'i2', amount: '40.00' },
      ],
    );
    expect(credited).toEqual([]);
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('claims only the unchanged completed payment snapshot', async () => {
    // count=0 models a concurrent refund/status/amount/currency correction
    // winning after the engine's initial read but before this atomic claim.
    const tx = makeTx(0);
    const credited = await applyPaymentAcrossInvoices(
      tx.client,
      'p1',
      't1',
      100,
      [
        { invoiceId: 'i1', amount: '60.00' },
        { invoiceId: 'i2', amount: '40.00' },
      ],
      'KES',
    );

    expect(credited).toEqual([]);
    expect(tx.payments.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: 'p1',
        tenant_id: 't1',
        invoice_id: null,
        status: 'completed',
        deleted_at: null,
        amount: 100,
        currency: 'KES',
      },
      data: { invoice_id: 'i1' },
    });
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('throws so the entire split rolls back when any intended invoice is missing', async () => {
    const tx = makeTx();
    await expect(
      applyPaymentAcrossInvoices(tx.client, 'p1', 't1', 100, [
        { invoiceId: 'i1', amount: '60.00' },
        { invoiceId: 'i-missing', amount: '40.00' },
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
    // The throw causes the caller's transaction to roll back i1 and the payment
    // claim rather than committing only a subset of the promised split.
    expect(tx.payments.updateMany).toHaveBeenCalledTimes(1);
  });

  it('rejects a partial allocation before claiming the payment', async () => {
    const tx = makeTx();
    await expect(
      applyPaymentAcrossInvoices(tx.client, 'p1', 't1', 100, [
        { invoiceId: 'i1', amount: '60.00' },
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('rejects duplicate invoice applications before claiming the payment', async () => {
    const tx = makeTx();
    await expect(
      applyPaymentAcrossInvoices(tx.client, 'p1', 't1', 100, [
        { invoiceId: 'i1', amount: '60.00' },
        { invoiceId: 'i1', amount: '40.00' },
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('throws so all credits roll back when allocation metadata cannot be recorded', async () => {
    const tx = makeTx();
    tx.payments.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(
      applyPaymentAcrossInvoices(tx.client, 'p1', 't1', 100, [
        { invoiceId: 'i1', amount: '60.00' },
        { invoiceId: 'i2', amount: '40.00' },
      ]),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.invoices.updateMany).toHaveBeenCalled();
    expect(tx.payments.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'p1',
          tenant_id: 't1',
          invoice_id: 'i1',
        }),
      }),
    );
  });

  it('rejects the staged split when the final whole-payment proof fails', async () => {
    const tx = makeTx();
    const paymentGuard = jest.mocked(lockAndAssertPaymentRelations);
    paymentGuard.mockClear();
    paymentGuard
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new ConflictException('final graph poison'));

    await expect(
      applyPaymentAcrossInvoices(tx.client, 'p1', 't1', 100, [
        { invoiceId: 'i1', amount: '60.00' },
        { invoiceId: 'i2', amount: '40.00' },
      ]),
    ).rejects.toThrow('final graph poison');

    // The staged scalars and metadata were reached, but no success is returned;
    // the caller's enclosing transaction must roll all of them back.
    expect(tx.invoices.updateMany).toHaveBeenCalled();
    expect(tx.payments.updateMany).toHaveBeenCalledTimes(2);
    expect(paymentGuard).toHaveBeenCalledTimes(2);
  });

  // B65 sweep (INV-MONEY-043): invoiceRemainingBalance above is aid-blind, so
  // the application-level credit (shared headroom, typed refusal) is the
  // safe last line before the database trigger: 100.00 against 80.00 of aid
  // is refused cleanly, the metadata record is never written, and the cash
  // stays unlinked.
  it('refuses a split above the headroom left after aid, with no partial record', async () => {
    const tx = makeTx();
    mockObligationHeadroom(tx.client, 'KES', 8000n);
    await expect(
      applyPaymentAcrossInvoices(tx.client, 'p1', 't1', 100, [
        { invoiceId: 'i1', amount: '100.00' },
      ]),
    ).rejects.toBeInstanceOf(InvoiceOverCreditException);
    // Only the batch claim ran; the allocation record was never written.
    expect(tx.payments.updateMany).toHaveBeenCalledTimes(1);
  });
});
