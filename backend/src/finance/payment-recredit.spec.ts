import { ledgerHeadroomMocks } from './ledger-obligation.spec-helper';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { applyPaymentUpdate } from './payment-recredit';

const T = 'tenant-1';

/**
 * Direct unit coverage for the OLD/NEW resolution branches in applyPaymentUpdate
 * (R6-20): optional-field defaults (invoice_id / amount / status === undefined),
 * the `Number(...) || 0` falls, the re-pointed-invoice tenant validation, and
 * the reverse / re-apply ledger calls.
 *
 * creditInvoice now derives the invoice status from the POST-increment total
 * (R10-09 sibling): it does an atomic `invoices.updateMany {increment}` first
 * (a missing invoice claims 0 rows → no credit), then re-reads via
 * `invoices.findFirst` and writes the status with a second `updateMany`. The
 * mock below tracks each present invoice's running paid total so the re-read
 * reflects the increment, exactly as a real row would.
 */
const makeTx = (overrides: {
  existing: unknown;
  // ids of invoices that exist under the tenant (the increment claims a row);
  // each maps to its starting {amount_paid,total_amount}. Absent → count 0.
  invoices?: Record<
    string,
    {
      amount_paid: number; // justified: mutable test-double ledger only.
      total_amount: number; // justified: mutable test-double ledger only.
    }
  >;
  // a re-pointed target invoice's existence check (creditInvoice-independent)
  target?: unknown;
  processedRefund?: unknown;
  // a requested or applied payment reversal (BP-PAYMENT-REVERSAL-001)
  liveReversal?: unknown;
}): ReturnType<typeof ledgerHeadroomMocks> & {
  $queryRaw: jest.Mock;
  payments: { findFirst: jest.Mock; update: jest.Mock };
  refunds: { findFirst: jest.Mock };
  payment_reversals: { findFirst: jest.Mock };
  credit_notes: { updateMany: jest.Mock };
  invoices: { findFirst: jest.Mock; update: jest.Mock; updateMany: jest.Mock };
} => {
  const present = overrides.invoices ?? {};
  // amount_paid is @db.Decimal, and R122 made creditInvoice credit an exact
  // Prisma.Decimal. Model the ledger in Decimal so the post-increment re-read
  // returns the same type a real row does and applying an increment is exact
  // Decimal addition rather than JS `+` (which would concatenate).
  const paid: Record<string, Prisma.Decimal> = Object.fromEntries(
    Object.entries(present).map(([id, v]) => [
      id,
      new Prisma.Decimal(v.amount_paid),
    ]),
  );
  return {
    ...ledgerHeadroomMocks({}),
    $queryRaw: jest.fn().mockImplementation((query) => {
      const sql = query.strings.join(' ');
      if (sql.includes('locked_payment AS MATERIALIZED')) {
        return [{ payments: 1n }];
      }
      if (sql.includes('locked_invoice AS MATERIALIZED')) {
        return [{ invoices: 1n }];
      }
      return [
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ];
    }),
    payments: {
      findFirst: jest.fn().mockResolvedValue(overrides.existing),
      update: jest.fn().mockResolvedValue({ id: 'p-1', updated: true }),
    },
    refunds: {
      findFirst: jest.fn().mockResolvedValue(overrides.processedRefund ?? null),
    },
    payment_reversals: {
      findFirst: jest.fn().mockResolvedValue(overrides.liveReversal ?? null),
    },
    credit_notes: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    invoices: {
      // Used for the re-pointed-target tenant validation AND for
      // setInvoiceStatusFromCurrentPaid's post-increment re-read.
      findFirst: jest.fn(({ where }: { where: { id: string } }) => {
        const id = where.id;
        if (present[id]) {
          return Promise.resolve({
            id,
            amount_paid: paid[id],
            students: { organization_id: 'school-1' },
            total_amount: new Prisma.Decimal(present[id].total_amount),
            // FR-009: every invoice in this ledger double records its unit.
            currency: 'KES',
          });
        }
        // default re-pointed-target lookup falls back to the explicit override
        return Promise.resolve(overrides.target ?? null);
      }),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: { amount_paid?: { increment: Prisma.Decimal } };
        }) => {
          const id = where.id;
          if (!present[id]) return Promise.resolve({ count: 0 });
          if (data.amount_paid?.increment !== undefined) {
            paid[id] = (paid[id] ?? new Prisma.Decimal(0)).plus(
              data.amount_paid.increment,
            );
          }
          return Promise.resolve({ count: 1 });
        },
      ),
    },
  };
};

// Helper: the {increment} writes creditInvoice made, in call order.
const incrementCalls = (updateMany: jest.Mock) =>
  updateMany.mock.calls
    .map(([arg]) => arg)
    .filter((a) => a.data?.amount_paid?.increment !== undefined);

describe('applyPaymentUpdate (R6-20)', () => {
  afterEach(() => jest.clearAllMocks());

  it('404s when the payment does not exist under the tenant', async () => {
    const tx = makeTx({ existing: null });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-x', { status: 'failed' }),
    ).rejects.toThrow(NotFoundException);
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('serializes concurrent corrections so invoice credit equals the final payment', async () => {
    const shared = {
      payment: {
        amount: 100,
        status: 'completed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        metadata: null,
        currency: 'KES',
      },
      invoicePaid: new Prisma.Decimal(100),
    };
    let lockHeld = false;
    const waiters: Array<() => void> = [];

    function concurrentTx() {
      let release: (() => void) | undefined;
      let ownsPaymentLock = false;
      return {
        $queryRaw: jest.fn((query: { strings: readonly string[] }) => {
          const sql = query.strings.join(' ');
          if (!sql.includes('locked_payment AS MATERIALIZED')) {
            if (sql.includes('locked_invoice AS MATERIALIZED')) {
              return Promise.resolve([{ invoices: 1n }]);
            }
            return Promise.resolve([
              {
                poisoned_invoice_relation: false,
                poisoned_payment_relation: false,
              },
            ]);
          }
          if (ownsPaymentLock) {
            return Promise.resolve([{ payments: 1n }]);
          }
          return new Promise<unknown>((resolve) => {
            const acquire = () => {
              lockHeld = true;
              ownsPaymentLock = true;
              release = () => {
                ownsPaymentLock = false;
                lockHeld = false;
                waiters.shift()?.();
              };
              resolve([{ payments: 1n }]);
            };
            if (lockHeld) waiters.push(acquire);
            else acquire();
          });
        }),
        payments: {
          findFirst: jest.fn(async () => ({ ...shared.payment })),
          update: jest.fn(
            async ({ data }: { data: Record<string, unknown> }) => {
              if (data.amount !== undefined) {
                shared.payment.amount = Number(data.amount);
              }
              if (data.status !== undefined) {
                shared.payment.status = String(data.status);
              }
              return { ...shared.payment };
            },
          ),
        },
        ...ledgerHeadroomMocks({}),
        refunds: { findFirst: jest.fn().mockResolvedValue(null) },
        payment_reversals: { findFirst: jest.fn().mockResolvedValue(null) },
        invoices: {
          findFirst: jest.fn(async () => ({
            amount_paid: shared.invoicePaid,
            students: { organization_id: 'school-1' },
            total_amount: new Prisma.Decimal(1000),
          })),
          update: jest.fn(),
          updateMany: jest.fn(
            async ({
              where,
              data,
            }: {
              where: { amount_paid?: { gte: Prisma.Decimal } };
              data: { amount_paid?: { increment: Prisma.Decimal } };
            }) => {
              if (
                where.amount_paid?.gte !== undefined &&
                shared.invoicePaid.lessThan(where.amount_paid.gte)
              ) {
                return { count: 0 };
              }
              if (data.amount_paid?.increment !== undefined) {
                shared.invoicePaid = shared.invoicePaid.plus(
                  data.amount_paid.increment,
                );
              }
              return { count: 1 };
            },
          ),
        },
        release: () => release?.(),
      };
    }

    const first = concurrentTx();
    const second = concurrentTx();
    const run = async (
      tx: ReturnType<typeof concurrentTx>,
      amount: number /* justified: test-only already-normalized payment amount. */,
    ) => {
      try {
        return await applyPaymentUpdate(tx as never, T, 'p-1', { amount });
      } finally {
        tx.release();
      }
    };

    await Promise.all([run(first, 80), run(second, 70)]);

    expect(shared.invoicePaid.toNumber()).toBe(shared.payment.amount);
    expect(first.$queryRaw.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(second.$queryRaw.mock.calls.length).toBeGreaterThanOrEqual(2);
    const lockSql = first.$queryRaw.mock.calls[0][0];
    expect(lockSql.strings.join(' ')).toMatch(/tenant_id[\s\S]*FOR UPDATE/i);
    expect(lockSql.values.slice(0, 2)).toEqual([T, 'p-1']);
    expect(lockSql.values.slice(2)).toEqual(
      Array(lockSql.values.length - 2).fill(T),
    );
    expect([70, 80]).toContain(shared.payment.amount);
  });

  it('aborts instead of persisting when the old invoice credit cannot be reversed', async () => {
    const tx = makeTx({
      existing: {
        amount: 100,
        status: 'completed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
      },
      // Invoice is terminal/deleted/already reversed, so creditInvoice claims 0.
      invoices: {},
    });

    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { status: 'failed' }),
    ).rejects.toThrow(/reverse|invoice/i);
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('R118: rejects re-pointing invoice_id to a same-tenant FOREIGN-student invoice', async () => {
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'inv-old',
        student_id: 'stu-A',
      },
      // the re-pointed target invoice belongs to a DIFFERENT student
      target: { id: 'inv-new', student_id: 'stu-B' },
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { invoice_id: 'inv-new' }),
    ).rejects.toThrow('Payment student_id does not match the invoice student');
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('rejects re-pointing a payment to a different-currency invoice', async () => {
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'inv-old',
        student_id: 'stu-A',
        currency: 'KES',
      },
      target: { id: 'inv-new', student_id: 'stu-A', currency: 'USD' },
    });

    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { invoice_id: 'inv-new' }),
    ).rejects.toThrow('Payment currency does not match the invoice currency');
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('rejects moving completed cash to a terminal invoice before reversing the active credit', async () => {
    const tx = makeTx({
      existing: {
        amount: 100,
        status: 'completed',
        invoice_id: 'inv-old',
        student_id: 'stu-A',
        currency: 'KES',
      },
      invoices: { 'inv-old': { amount_paid: 100, total_amount: 100 } },
      target: {
        id: 'inv-cancelled',
        student_id: 'stu-A',
        currency: 'KES',
        status: 'cancelled',
        amount_paid: 0,
        total_amount: 100,
      },
    });

    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', {
        invoice_id: 'inv-cancelled',
      }),
    ).rejects.toThrow(/terminal|payable|available/i);
    expect(tx.invoices.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'inv-cancelled',
        tenant_id: T,
        deleted_at: null,
      }),
      select: { id: true, student_id: true, currency: true, status: true },
    });
    expect(tx.payments.update).not.toHaveBeenCalled();
    expect(incrementCalls(tx.invoices.updateMany)).toHaveLength(0);
  });

  it('throws after the patch when the target becomes unavailable after validation', async () => {
    const tx = makeTx({
      existing: {
        amount: 100,
        status: 'completed',
        invoice_id: 'inv-old',
        student_id: 'stu-A',
        currency: 'KES',
      },
      invoices: { 'inv-old': { amount_paid: 100, total_amount: 100 } },
      // Validation and the balance pre-read see an active target, but its
      // positive credit CAS later matches zero rows (concurrent cancellation).
      target: {
        id: 'inv-new',
        student_id: 'stu-A',
        currency: 'KES',
        status: 'pending',
        amount_paid: 0,
        total_amount: 100,
      },
    });

    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { invoice_id: 'inv-new' }),
    ).rejects.toThrow(/terminal|available/i);
    // Reaching the payment write proves this was caught by the post-write
    // creditRequired backstop, not only by the earlier status check.
    expect(tx.payments.update).toHaveBeenCalledTimes(1);
  });

  it('defaults omitted ledger fields without reversing unchanged credit', async () => {
    // A notes-only patch resolves invoice/amount/status to their old values,
    // so there is no ledger-shape change and no reason to churn invoice credit.
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'inv-1',
      },
      invoices: { 'inv-1': { amount_paid: 5000, total_amount: 5000 } },
    });
    const updated = await applyPaymentUpdate(tx as never, T, 'p-1', {
      notes: 'corrected note',
    });
    expect(updated).toEqual({ id: 'p-1', updated: true });
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(tx.invoices.findFirst).not.toHaveBeenCalled();
  });

  it('fails closed on a null/zero legacy payment amount', async () => {
    const tx = makeTx({
      existing: { amount: null, status: 'pending', invoice_id: 'inv-1' },
      invoices: { 'inv-1': { amount_paid: 0, total_amount: 100 } },
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { amount: 200 }),
    ).rejects.toThrow(/amount is not exact and positive/);
    expect(incrementCalls(tx.invoices.updateMany)).toHaveLength(0);
  });

  it('takes the explicit-value branch for invoice_id / amount / status', async () => {
    // old: not crediting (failed) on inv-old; new: completed, amount 1000,
    // re-pointed to inv-new => exercises the `!== undefined` value branches and
    // the re-point validation + re-apply.
    const tx = makeTx({
      existing: {
        amount: 999,
        status: 'failed',
        invoice_id: 'inv-old',
        currency: 'KES',
      },
      invoices: {
        'inv-old': { amount_paid: 0, total_amount: 1000 },
        'inv-new': { amount_paid: 0, total_amount: 1000 },
      },
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', {
      invoice_id: 'inv-new',
      amount: 1000,
      status: 'completed',
    });
    // re-applied on inv-new (+1000); old did not credit so no reversal.
    const incs = incrementCalls(tx.invoices.updateMany);
    expect(incs).toHaveLength(1);
    expect(incs[0]).toMatchObject({
      where: {
        id: 'inv-new',
        tenant_id: T,
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      // R122: an exact Prisma.Decimal reaches the ledger, not a JS float.
      data: { amount_paid: { increment: new Prisma.Decimal(1000) } },
    });
  });

  it('rejects a non-numeric replacement amount before reversing the old credit', async () => {
    const tx = makeTx({
      existing: { amount: 300, status: 'completed', invoice_id: 'inv-1' },
      invoices: { 'inv-1': { amount_paid: 300, total_amount: 300 } },
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', {
        invoice_id: null,
        amount: 'not-a-number' as unknown as number,
        status: 'paid',
      }),
    ).rejects.toThrow(/amount is not exact and positive/);
    expect(incrementCalls(tx.invoices.updateMany)).toHaveLength(0);
  });

  it('404s when a re-pointed crediting invoice is not in the caller tenant', async () => {
    const tx = makeTx({
      existing: { amount: 100, status: 'pending', invoice_id: 'inv-old' },
      target: null, // foreign / missing target invoice
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', {
        invoice_id: 'inv-foreign',
        status: 'completed',
      }),
    ).rejects.toThrow(NotFoundException);
    // validation 404 happens before the patch write.
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('R75-02: 404s on a foreign re-pointed invoice even for a NON-crediting status', async () => {
    // The attack the old `&& newCredits` gate let through: a tenant-A FINANCE
    // user re-points their own payment at a tenant-B invoice with a status that
    // does NOT credit (e.g. 'verified'), so the old guard skipped the in-tenant
    // check and the foreign invoice_id was still written — then leaked via
    // findOne's `include: { invoices: true }`. The check is now unconditional.
    const tx = makeTx({
      existing: { amount: 100, status: 'pending', invoice_id: 'inv-old' },
      target: null, // foreign / missing target invoice
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', {
        invoice_id: 'inv-foreign',
        status: 'verified', // non-crediting -> previously skipped validation
      }),
    ).rejects.toThrow(NotFoundException);
    // The cross-tenant invoice_id is never persisted onto the payment.
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('R75-02: persists a re-pointed invoice for a non-crediting status when it IS in-tenant', async () => {
    // The legitimate counterpart: an in-tenant re-point with a non-crediting
    // status passes validation and writes, but never credits the ledger.
    const tx = makeTx({
      existing: {
        amount: 100,
        status: 'pending',
        invoice_id: 'inv-old',
        currency: 'KES',
      },
      target: { id: 'inv-new', currency: 'KES' }, // in-tenant target
    });
    const updated = await applyPaymentUpdate(tx as never, T, 'p-1', {
      invoice_id: 'inv-new',
      status: 'verified',
    });
    expect(updated).toEqual({ id: 'p-1', updated: true });
    expect(tx.payments.update).toHaveBeenCalled();
    // non-crediting both before and after => no ledger increments.
    expect(incrementCalls(tx.invoices.updateMany)).toHaveLength(0);
  });

  it('skips invoice work when invoice and contribution do not change', async () => {
    // newInvoiceId === oldInvoiceId => the `!== oldInvoiceId` guard short-
    // circuits, so the target lookup is never performed even though we credit.
    const tx = makeTx({
      existing: { amount: 400, status: 'completed', invoice_id: 'inv-1' },
      invoices: { 'inv-1': { amount_paid: 400, total_amount: 400 } },
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', { status: 'completed' });
    expect(tx.invoices.findFirst).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('R-over-balance: rejects a PATCH that would over-credit the invoice past its total (no write)', async () => {
    // existing credits inv-1 with 100 (paid 100 / total 100, fully paid). The
    // PATCH raises amount to 500 -> after the -100 reversal paid is 0, projected
    // 0 + 500 = 500 > total 100 -> reject, mirroring the create-path guard.
    const tx = makeTx({
      existing: { amount: 100, status: 'completed', invoice_id: 'inv-1' },
      invoices: { 'inv-1': { amount_paid: 100, total_amount: 100 } },
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { amount: 500 }),
    ).rejects.toThrow(/over-credit/);
    // The patch write never runs (guard throws first -> tx rolls back).
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('LOCKING: post-increment backstop rejects an over-credit that a concurrent payment races past the advisory pre-check', async () => {
    // inv-1 total 1000, currently paid 0. This payment is pending (non-crediting)
    // and is PATCHed to completed + amount 800. The advisory pre-check (96-111)
    // reads amount_paid=0 -> projected 0+800=800 <= 1000, so it PASSES. But a
    // concurrent payment settles 500 AFTER the pre-check read and BEFORE our
    // atomic increment serializes, so our +800 pushes the row to 1300 > 1000.
    // Only the post-increment backstop (re-reading the serialized total) catches
    // it; without the backstop this PATCH silently over-credits past total.
    const total = new Prisma.Decimal(1000);
    let paid = new Prisma.Decimal(0);
    let concurrentApplied = false;
    const tx = {
      $queryRaw: jest.fn().mockImplementation((query) => {
        const sql = query.strings.join(' ');
        if (sql.includes('locked_payment AS MATERIALIZED')) {
          return [{ payments: 1n }];
        }
        if (sql.includes('locked_invoice AS MATERIALIZED')) {
          return [{ invoices: 1n }];
        }
        return [
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ];
      }),
      payments: {
        findFirst: jest.fn().mockResolvedValue({
          amount: 800,
          status: 'pending',
          invoice_id: 'inv-1',
          student_id: 'stu-A',
        }),
        update: jest.fn().mockResolvedValue({ id: 'p-1', updated: true }),
      },
      refunds: { findFirst: jest.fn().mockResolvedValue(null) },
      payment_reversals: { findFirst: jest.fn().mockResolvedValue(null) },
      invoices: {
        findFirst: jest.fn(() => {
          const snapshot = {
            amount_paid: paid,
            students: { organization_id: 'school-1' },
            total_amount: total,
          };
          // Simulate a concurrent payment landing right after the advisory
          // pre-check reads the stale total (before our increment serializes).
          if (!concurrentApplied) {
            concurrentApplied = true;
            paid = paid.plus(500);
          }
          return Promise.resolve(snapshot);
        }),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn(
          ({
            data,
          }: {
            data: { amount_paid?: { increment: Prisma.Decimal } };
          }) => {
            if (data.amount_paid?.increment !== undefined) {
              paid = paid.plus(data.amount_paid.increment);
            }
            return Promise.resolve({ count: 1 });
          },
        ),
      },
    };
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', {
        status: 'completed',
        amount: 800,
      }),
      // R77: the centralized creditInvoice over-credit backstop now fires first.
    ).rejects.toThrow(/over-cred|over-collect/i);
  });

  it('R-over-balance: allows a PATCH that exactly fills the remaining balance', async () => {
    // inv-1 total 1000, currently paid 200 by OTHER payments; this payment
    // currently contributes 0 (was pending). PATCH -> completed + amount 800
    // fills it exactly (200 + 800 = 1000), so it is allowed.
    const tx = makeTx({
      existing: { amount: 800, status: 'pending', invoice_id: 'inv-1' },
      invoices: { 'inv-1': { amount_paid: 200, total_amount: 1000 } },
    });
    const updated = await applyPaymentUpdate(tx as never, T, 'p-1', {
      status: 'completed',
    });
    expect(updated).toEqual({ id: 'p-1', updated: true });
    expect(tx.payments.update).toHaveBeenCalled();
  });

  it('R60: reverses a multi-invoice-reconciled payment across EACH recorded allocation (not the full amount against invoice #1)', async () => {
    // A 5000 payment was split A=3000 / B=2000 by the multi-invoice reconciler.
    // Flipping completed→failed must reverse 3000 from A and 2000 from B —
    // NOT -5000 against A (which would drive A negative and orphan B's credit).
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        metadata: {
          invoice_allocations: [
            { invoice_id: 'A', amount: 3000 },
            { invoice_id: 'B', amount: 2000 },
          ],
        },
      },
      invoices: {
        A: { amount_paid: 3000, total_amount: 3000 },
        B: { amount_paid: 2000, total_amount: 2000 },
      },
    });

    await applyPaymentUpdate(tx as never, T, 'p-1', { status: 'failed' });

    const incs = incrementCalls(tx.invoices.updateMany);
    const byId = incs.map((a) => ({
      id: a.where.id,
      inc: a.data.amount_paid.increment,
    }));
    // Exactly two reversals: A -3000 and B -2000, each returning to 0.
    expect(byId).toEqual(
      expect.arrayContaining([
        { id: 'A', inc: new Prisma.Decimal(-3000) },
        { id: 'B', inc: new Prisma.Decimal(-2000) },
      ]),
    );
    // NOT a -5000 reversal against A (the pre-fix over-reversal bug).
    expect(byId).not.toContainEqual({
      id: 'A',
      inc: new Prisma.Decimal(-5000),
    });
  });

  // R79: an amount change invalidates the recorded split (step 3 re-credits ONE
  // invoice), so the stale allocations MUST be rewritten in the same write.
  // Leaving them made the NEXT correction reverse against the old split —
  // clawing money back from invoices this payment no longer funds and leaving
  // phantom credit behind.
  it('R79: an amount change rewrites metadata.invoice_allocations to the new single-invoice split', async () => {
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        metadata: {
          receipt_no: 'R-1', // unrelated key must survive
          invoice_allocations: [
            { invoice_id: 'A', amount: 3000 },
            { invoice_id: 'B', amount: 2000 },
          ],
        },
      },
      invoices: {
        A: { amount_paid: 0, total_amount: 9000 },
        B: { amount_paid: 2000, total_amount: 2000 },
      },
    });

    await applyPaymentUpdate(tx as never, T, 'p-1', { amount: 3000 });

    const patched = tx.payments.update.mock.calls[0][0].data;
    expect(patched.metadata).toEqual({
      receipt_no: 'R-1',
      invoice_allocations: [{ invoice_id: 'A', amount: '3000.00' }],
    });
  });

  it('R79: a non-crediting correction clears the stale split entirely', async () => {
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        metadata: {
          invoice_allocations: [
            { invoice_id: 'A', amount: 3000 },
            { invoice_id: 'B', amount: 2000 },
          ],
        },
      },
      invoices: {
        A: { amount_paid: 3000, total_amount: 3000 },
        B: { amount_paid: 2000, total_amount: 2000 },
      },
    });

    // Amount change AND non-crediting status → nothing is funded any more.
    await applyPaymentUpdate(tx as never, T, 'p-1', {
      amount: 1000,
      status: 'failed',
    });

    const patched = tx.payments.update.mock.calls[0][0].data;
    expect(patched.metadata).toEqual({ invoice_allocations: [] });
  });

  it('R79: a status-only downgrade clears the split after reversing its credit', async () => {
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        metadata: {
          invoice_allocations: [
            { invoice_id: 'A', amount: 3000 },
            { invoice_id: 'B', amount: 2000 },
          ],
        },
      },
      invoices: {
        A: { amount_paid: 3000, total_amount: 3000 },
        B: { amount_paid: 2000, total_amount: 2000 },
      },
    });

    await applyPaymentUpdate(tx as never, T, 'p-1', { status: 'failed' });

    // A non-crediting status cannot retain active allocation metadata: the
    // final relation proof requires the authoritative allocation cohort to be
    // empty after the downgrade.
    const patched = tx.payments.update.mock.calls[0][0].data;
    expect(patched.metadata).toEqual({ invoice_allocations: [] });
  });

  it('preserves all existing metadata on an empty metadata patch', async () => {
    const existingMetadata = {
      receipt_no: 'R-1',
      invoice_allocations: [
        { invoice_id: 'A', amount: 3000 },
        { invoice_id: 'B', amount: 2000 },
      ],
      manual_refund_allocations: [{ invoice_id: 'A', amount: 100 }],
      manual_refunded_amount: 100,
      refunded_amount: 0,
    };
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        metadata: existingMetadata,
      },
    });

    await applyPaymentUpdate(tx as never, T, 'p-1', { metadata: {} });

    expect(tx.payments.update.mock.calls[0][0].data).not.toHaveProperty(
      'metadata',
    );
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it.each([null, ['malformed-legacy-metadata']])(
    'does not replace non-object existing metadata with an empty patch (%j)',
    async (existingMetadata) => {
      const tx = makeTx({
        existing: {
          amount: 5000,
          status: 'completed',
          invoice_id: 'A',
          student_id: 's1',
          metadata: existingMetadata,
        },
      });

      await applyPaymentUpdate(tx as never, T, 'p-1', { metadata: {} });

      expect(tx.payments.update.mock.calls[0][0].data).not.toHaveProperty(
        'metadata',
      );
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    },
  );

  it.each([
    'invoice_allocations',
    'manual_refund_allocations',
    'manual_refunded_amount',
    'refunded_amount',
    'operator_note',
    'needs_review',
    'cleanup_retries',
    'stripe_event_id',
  ])('rejects caller-supplied metadata key %s', async (key) => {
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        metadata: {
          invoice_allocations: [
            { invoice_id: 'A', amount: 3000 },
            { invoice_id: 'B', amount: 2000 },
          ],
        },
      },
      invoices: {
        A: { amount_paid: 3000, total_amount: 3000 },
        B: { amount_paid: 2000, total_amount: 2000 },
      },
    });

    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', {
        metadata: { [key]: 'caller-controlled' },
      }),
    ).rejects.toThrow(BadRequestException);
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it.each([
    ['amount', { amount: 4000 }, { manual_refunded_amount: 100 }],
    ['invoice', { invoice_id: null }, { refunded_amount: 'malformed' }],
    [
      'contribution status',
      { status: 'failed' },
      {
        manual_refund_allocations: [{ invoice_id: 'A', amount: 100 }],
      },
    ],
  ])(
    'rejects %s changes after positive or malformed refund state',
    async (_label, patch, refundMetadata) => {
      const tx = makeTx({
        existing: {
          amount: 5000,
          status: 'completed',
          invoice_id: 'A',
          student_id: 's1',
          metadata: {
            invoice_allocations: [
              { invoice_id: 'A', amount: 3000 },
              { invoice_id: 'B', amount: 2000 },
            ],
            ...refundMetadata,
          },
        },
        invoices: {
          A: { amount_paid: 3000, total_amount: 3000 },
          B: { amount_paid: 2000, total_amount: 2000 },
        },
      });

      await expect(
        applyPaymentUpdate(tx as never, T, 'p-1', patch),
      ).rejects.toThrow(BadRequestException);
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
      expect(tx.payments.update).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['non-array', { invoice_allocations: 'corrupt' }],
    [
      'all-malformed',
      {
        invoice_allocations: [null, { invoice_id: '', amount: -1 }],
      },
    ],
    [
      'mixed valid and malformed',
      {
        invoice_allocations: [
          { invoice_id: 'A', amount: 3000 },
          { invoice_id: 'B', amount: 'not-money' },
        ],
      },
    ],
    [
      'duplicate invoice IDs',
      {
        invoice_allocations: [
          { invoice_id: 'A', amount: 2500 },
          { invoice_id: 'A', amount: 2500 },
        ],
      },
    ],
    [
      'allocation sum mismatch',
      {
        invoice_allocations: [
          { invoice_id: 'A', amount: 3000 },
          { invoice_id: 'B', amount: 1000 },
        ],
      },
    ],
    [
      'scalar/first-allocation mismatch',
      {
        invoice_allocations: [
          { invoice_id: 'B', amount: 3000 },
          { invoice_id: 'A', amount: 2000 },
        ],
      },
    ],
    [
      'sub-cent amounts',
      {
        invoice_allocations: [
          { invoice_id: 'A', amount: 3000.001 },
          { invoice_id: 'B', amount: 1999.999 },
        ],
      },
    ],
    [
      'unsafe cent amounts',
      {
        invoice_allocations: [{ invoice_id: 'A', amount: 100_000_000_000_000 }],
      },
    ],
  ])(
    'rejects %s allocation metadata before ledger writes',
    async (_label, metadata) => {
      const tx = makeTx({
        existing: {
          amount: 5000,
          status: 'completed',
          invoice_id: 'A',
          student_id: 's1',
          metadata,
        },
        invoices: {
          A: { amount_paid: 10_000, total_amount: 20_000 },
          B: { amount_paid: 10_000, total_amount: 20_000 },
        },
      });

      await expect(
        applyPaymentUpdate(tx as never, T, 'p-1', { amount: 4000 }),
      ).rejects.toThrow(BadRequestException);
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
      expect(tx.payments.update).not.toHaveBeenCalled();
    },
  );

  it('BP-PAYMENT-REVERSAL-001: refuses amount or status changes while a reversal is live or applied, with no write', async () => {
    const tx = makeTx({
      existing: {
        amount: 1000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        metadata: {},
      },
      invoices: { A: { amount_paid: 1000, total_amount: 2000 } },
      liveReversal: { id: 'reversal-1' },
    });

    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { amount: 900 }),
    ).rejects.toThrow(ConflictException);
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { status: 'failed' }),
    ).rejects.toThrow(ConflictException);
    expect(tx.payment_reversals.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: T,
        payment_id: 'p-1',
        status: { in: ['requested', 'applied'] },
      },
      select: { id: true },
    });
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('BP-PAYMENT-REVERSAL-001 (R3): refuses a payment_method change while a reversal is live or applied, with no write', async () => {
    const tx = makeTx({
      existing: {
        amount: 1000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        payment_method: 'cheque',
        metadata: {},
      },
      invoices: { A: { amount_paid: 1000, total_amount: 2000 } },
      liveReversal: { id: 'reversal-1' },
    });

    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { payment_method: 'cash' }),
    ).rejects.toThrow(ConflictException);
    expect(tx.payment_reversals.findFirst).toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('rejects ledger changes when processed refund history exists, even if soft-deleted', async () => {
    const tx = makeTx({
      existing: {
        amount: 1000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        metadata: {},
      },
      processedRefund: {
        id: 'refund-1',
        deleted_at: new Date('2026-06-30T00:00:00.000Z'),
      },
      invoices: { A: { amount_paid: 1000, total_amount: 2000 } },
    });

    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { amount: 900 }),
    ).rejects.toThrow(BadRequestException);
    expect(tx.refunds.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: T,
        payment_id: 'p-1',
        status: 'processed',
      },
      select: { id: true },
    });
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('keeps canonical allocation rewriting authoritative with an empty metadata patch', async () => {
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'A',
        student_id: 's1',
        metadata: {
          receipt_no: 'R-1',
          invoice_allocations: [
            { invoice_id: 'A', amount: 3000 },
            { invoice_id: 'B', amount: 2000 },
          ],
        },
      },
      invoices: {
        A: { amount_paid: 3000, total_amount: 5000 },
        B: { amount_paid: 2000, total_amount: 2000 },
      },
    });

    await applyPaymentUpdate(tx as never, T, 'p-1', {
      amount: 3000,
      metadata: {},
    });

    expect(tx.payments.update.mock.calls[0][0].data.metadata).toEqual({
      receipt_no: 'R-1',
      invoice_allocations: [{ invoice_id: 'A', amount: '3000.00' }],
    });
  });

  it('R60: a single-invoice payment (no allocations) still reverses the scalar invoice (regression)', async () => {
    const tx = makeTx({
      existing: {
        amount: 1000,
        status: 'completed',
        invoice_id: 'inv-1',
        student_id: 's1',
        metadata: null,
      },
      invoices: { 'inv-1': { amount_paid: 1000, total_amount: 1000 } },
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', { status: 'failed' });
    const incs = incrementCalls(tx.invoices.updateMany).map((a) => ({
      id: a.where.id,
      inc: a.data.amount_paid.increment,
    }));
    expect(incs).toContainEqual({
      id: 'inv-1',
      inc: new Prisma.Decimal(-1000),
    });
  });

  it.each(['pending', 'cancelled', 'verified'])(
    'rejects an irreversible overpayment correction to %s before ledger writes',
    async (status) => {
      const tx = makeTx({
        existing: {
          amount: '150.00',
          status: 'completed',
          invoice_id: 'inv-1',
          student_id: 'stu-1',
          currency: 'KES',
          metadata: {
            invoice_allocations: [{ invoice_id: 'inv-1', amount: '100.00' }],
            overpayment_allocation: {
              invoice_id: 'inv-1',
              invoice_amount: '100.00',
              credit_note_id: 'cn-1',
              credit_note_amount: '50.00',
            },
          },
        },
        invoices: { 'inv-1': { amount_paid: 100, total_amount: 100 } },
      });

      await expect(
        applyPaymentUpdate(tx as never, T, 'p-1', { status }),
      ).rejects.toThrow(/only be corrected.*failed/i);
      expect(tx.payments.update).not.toHaveBeenCalled();
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
      expect(tx.credit_notes.updateMany).not.toHaveBeenCalled();
    },
  );

  it('commits the exact completed-overpayment to failed correction', async () => {
    const correctionPaymentId = '11111111-1111-4111-8111-111111111111';
    const tx = makeTx({
      existing: {
        amount: '150.00',
        status: 'completed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        metadata: {
          invoice_allocations: [{ invoice_id: 'inv-1', amount: '100.00' }],
          overpayment_allocation: {
            invoice_id: 'inv-1',
            invoice_amount: '100.00',
            credit_note_id: 'cn-1',
            credit_note_amount: '50.00',
          },
        },
      },
      invoices: { 'inv-1': { amount_paid: 100, total_amount: 100 } },
    });

    await expect(
      applyPaymentUpdate(tx as never, T, correctionPaymentId, {
        status: 'failed',
      }),
    ).resolves.toEqual({ id: 'p-1', updated: true });
    expect(tx.credit_notes.updateMany).toHaveBeenCalledTimes(1);
    expect(incrementCalls(tx.invoices.updateMany)).toHaveLength(1);
    expect(tx.payments.update).toHaveBeenCalledTimes(1);
  });

  it('rejects re-crediting an irreversibly corrected overpayment before writes', async () => {
    const tx = makeTx({
      existing: {
        amount: '150.00',
        status: 'failed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        metadata: {
          invoice_allocations: [],
          overpayment_debits: [{ kind: 'correction', source_id: 'p-1' }],
        },
      },
      invoices: { 'inv-1': { amount_paid: 0, total_amount: 100 } },
    });

    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { status: 'completed' }),
    ).rejects.toThrow(/cannot be re-credited/);
    expect(tx.payments.update).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a present installment reversal marker that is not a complete record', async () => {
    const tx = makeTx({
      existing: {
        amount: '10.00',
        status: 'completed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        metadata: { payment_installment_reversal: { installment_id: 'only' } },
      },
      invoices: { 'inv-1': { amount_paid: 10, total_amount: 10 } },
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { status: 'failed' }),
    ).rejects.toThrow(/reversal marker is malformed/);
  });

  it('rejects restoring a credit when the reversal constituent cannot be locked', async () => {
    const tx = makeTx({
      existing: {
        amount: '10.00',
        status: 'failed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        metadata: {
          payment_installment_reversal: {
            installment_id: 'inst-1',
            plan_id: 'plan-1',
            amount: '10.00',
            currency: 'KES',
          },
        },
      },
      invoices: { 'inv-1': { amount_paid: 0, total_amount: 10 } },
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { status: 'completed' }),
    ).rejects.toThrow(/could not be restored/);
  });

  it('rejects an amount change on a payment that is a linked installment', async () => {
    const installment = await import('./payment-installment-reversal.helper');
    jest.spyOn(installment, 'lockLinkedInstallment').mockResolvedValue({
      installment: {
        id: 'inst-1',
        payment_plan_id: 'plan-1',
        amount: new Prisma.Decimal('10.00'),
        paid_amount: new Prisma.Decimal('10.00'),
        status: 'paid',
        paid_date: new Date('2026-11-01T00:00:00Z'),
        payment_id: 'p-1',
      },
      plan: {
        id: 'plan-1',
        status: 'active',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        organization_id: 'org-1',
      },
    });
    const tx = makeTx({
      existing: {
        amount: '10.00',
        status: 'completed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        metadata: null,
      },
      invoices: { 'inv-1': { amount_paid: 10, total_amount: 10 } },
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { amount: '11.00' }),
    ).rejects.toThrow(/cannot change its invoice or amount/);
    jest.restoreAllMocks();
  });

  it('reverses each split allocation and re-credits a single invoice on a status round trip', async () => {
    const failed = makeTx({
      existing: {
        amount: '100.00',
        status: 'completed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        metadata: {
          invoice_allocations: [
            { invoice_id: 'inv-1', amount: '60.00' },
            { invoice_id: 'inv-2', amount: '40.00' },
          ],
        },
      },
      invoices: {
        'inv-1': { amount_paid: 60, total_amount: 100 },
        'inv-2': { amount_paid: 40, total_amount: 40 },
      },
    });
    await expect(
      applyPaymentUpdate(failed as never, T, 'p-1', { status: 'failed' }),
    ).resolves.toEqual({ id: 'p-1', updated: true });
    expect(incrementCalls(failed.invoices.updateMany).length).toBeGreaterThan(
      0,
    );

    const restored = makeTx({
      existing: {
        amount: '10.00',
        status: 'failed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        payment_date: new Date('2026-11-01T00:00:00Z'),
        metadata: null,
      },
      invoices: { 'inv-1': { amount_paid: 0, total_amount: 100 } },
    });
    await expect(
      applyPaymentUpdate(restored as never, T, 'p-1', { status: 'completed' }),
    ).resolves.toEqual({ id: 'p-1', updated: true });
  });

  it('records an installment reversal marker when a linked receipt is failed', async () => {
    const installment = await import('./payment-installment-reversal.helper');
    const plans = await import('./finance-exact-payment-plan-guard.helper');
    const linked = {
      installment: {
        id: 'inst-1',
        payment_plan_id: 'plan-1',
        amount: new Prisma.Decimal('10.00'),
        paid_amount: new Prisma.Decimal('10.00'),
        status: 'paid',
        paid_date: new Date('2026-11-01T00:00:00Z'),
        payment_id: 'p-1',
      },
      plan: {
        id: 'plan-1',
        status: 'active',
        invoice_id: null,
        student_id: 'stu-1',
        currency: 'KES',
        organization_id: 'org-1',
      },
    };
    jest.spyOn(installment, 'lockLinkedInstallment').mockResolvedValue(linked);
    jest
      .spyOn(installment, 'reverseLinkedInstallment')
      .mockResolvedValue(undefined);
    jest
      .spyOn(plans, 'lockAndAssertPaymentPlanRelations')
      .mockResolvedValue(linked.plan);
    const tx = makeTx({
      existing: {
        amount: '10.00',
        status: 'completed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        metadata: { note: 'keep' },
      },
      invoices: { 'inv-1': { amount_paid: 10, total_amount: 100 } },
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { status: 'failed' }),
    ).resolves.toEqual({ id: 'p-1', updated: true });
    const written = tx.payments.update.mock.calls[0][0].data.metadata;
    expect(written.payment_installment_reversal).toMatchObject({
      installment_id: 'inst-1',
      plan_id: 'plan-1',
      currency: 'KES',
    });
    jest.restoreAllMocks();
  });

  it('drops the reversal marker and restores the installment when credit returns', async () => {
    const installment = await import('./payment-installment-reversal.helper');
    const plans = await import('./finance-exact-payment-plan-guard.helper');
    const linked = {
      installment: {
        id: 'inst-1',
        payment_plan_id: 'plan-1',
        amount: new Prisma.Decimal('10.00'),
        paid_amount: new Prisma.Decimal('0.00'),
        status: 'pending',
        paid_date: null,
        payment_id: null,
      },
      plan: {
        id: 'plan-1',
        status: 'active',
        invoice_id: null,
        student_id: 'stu-1',
        currency: 'KES',
        organization_id: 'org-1',
      },
    };
    jest.spyOn(installment, 'lockLinkedInstallment').mockResolvedValue(linked);
    jest
      .spyOn(installment, 'restoreLinkedInstallment')
      .mockResolvedValue(undefined);
    jest
      .spyOn(plans, 'lockAndAssertPaymentPlanRelations')
      .mockResolvedValue(linked.plan);
    const tx = makeTx({
      existing: {
        amount: '10.00',
        status: 'failed',
        invoice_id: 'inv-1',
        student_id: 'stu-1',
        currency: 'KES',
        payment_date: new Date('2026-11-01T00:00:00Z'),
        metadata: {
          note: 'keep',
          payment_installment_reversal: {
            installment_id: 'inst-1',
            plan_id: 'plan-1',
            amount: '10.00',
            currency: 'KES',
          },
        },
      },
      invoices: { 'inv-1': { amount_paid: 0, total_amount: 100 } },
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', { status: 'completed' }),
    ).resolves.toEqual({ id: 'p-1', updated: true });
    const written = tx.payments.update.mock.calls[0][0].data.metadata;
    expect(written.payment_installment_reversal).toBeUndefined();
    expect(written.note).toBe('keep');
    jest.restoreAllMocks();
  });
});
