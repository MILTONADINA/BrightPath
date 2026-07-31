import { NotFoundException } from '@nestjs/common';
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
  invoices?: Record<string, { amount_paid: number; total_amount: number }>;
  // a re-pointed target invoice's existence check (creditInvoice-independent)
  target?: unknown;
}): {
  $queryRaw: jest.Mock;
  payments: { findFirst: jest.Mock; update: jest.Mock };
  invoices: { findFirst: jest.Mock; update: jest.Mock; updateMany: jest.Mock };
} => {
  const present = overrides.invoices ?? {};
  const paid: Record<string, number> = Object.fromEntries(
    Object.entries(present).map(([id, v]) => [id, v.amount_paid]),
  );
  return {
    $queryRaw: jest.fn().mockResolvedValue([]),
    payments: {
      findFirst: jest.fn().mockResolvedValue(overrides.existing),
      update: jest.fn().mockResolvedValue({ id: 'p-1', updated: true }),
    },
    invoices: {
      // Used for the re-pointed-target tenant validation AND for
      // setInvoiceStatusFromCurrentPaid's post-increment re-read.
      findFirst: jest.fn(({ where }: { where: { id: string } }) => {
        const id = where.id;
        if (present[id]) {
          return Promise.resolve({
            amount_paid: paid[id],
            total_amount: present[id].total_amount,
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
          data: { amount_paid?: { increment: number } };
        }) => {
          const id = where.id;
          if (!present[id]) return Promise.resolve({ count: 0 });
          if (data.amount_paid?.increment !== undefined) {
            paid[id] = (paid[id] ?? 0) + data.amount_paid.increment;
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
      invoicePaid: 100,
    };
    let lockHeld = false;
    const waiters: Array<() => void> = [];

    function concurrentTx() {
      let release: (() => void) | undefined;
      return {
        $queryRaw: jest.fn(
          () =>
            new Promise<void>((resolve) => {
              const acquire = () => {
                lockHeld = true;
                release = () => {
                  lockHeld = false;
                  waiters.shift()?.();
                };
                resolve();
              };
              if (lockHeld) waiters.push(acquire);
              else acquire();
            }),
        ),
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
        invoices: {
          findFirst: jest.fn(async () => ({
            amount_paid: shared.invoicePaid,
            total_amount: 1000,
          })),
          update: jest.fn(),
          updateMany: jest.fn(
            async ({
              where,
              data,
            }: {
              where: { amount_paid?: { gte: number } };
              data: { amount_paid?: { increment: number } };
            }) => {
              if (
                where.amount_paid?.gte !== undefined &&
                shared.invoicePaid < where.amount_paid.gte
              ) {
                return { count: 0 };
              }
              if (data.amount_paid?.increment !== undefined) {
                shared.invoicePaid += data.amount_paid.increment;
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
    const run = async (tx: ReturnType<typeof concurrentTx>, amount: number) => {
      try {
        return await applyPaymentUpdate(tx as never, T, 'p-1', { amount });
      } finally {
        tx.release();
      }
    };

    await Promise.all([run(first, 80), run(second, 70)]);

    expect(shared.invoicePaid).toBe(shared.payment.amount);
    expect(first.$queryRaw).toHaveBeenCalledTimes(1);
    expect(second.$queryRaw).toHaveBeenCalledTimes(1);
    const lockSql = first.$queryRaw.mock.calls[0][0];
    expect(lockSql.strings.join(' ')).toMatch(/tenant_id[\s\S]*FOR UPDATE/i);
    expect(lockSql.values).toEqual(['p-1', T]);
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

  it('defaults every field to the OLD state when the patch omits them', async () => {
    // existing is completed+credits inv-1; patch only touches notes, so
    // invoice_id/amount/status all take the `=== undefined` (old) branch.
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
    // old contribution reversed (-5000) then new re-applied (+5000) => two
    // creditInvoice runs => two atomic increments, both on inv-1.
    const incs = incrementCalls(tx.invoices.updateMany);
    expect(incs).toHaveLength(2);
    expect(incs[0]).toMatchObject({
      where: { id: 'inv-1', tenant_id: T },
      data: { amount_paid: { increment: -5000 } },
    });
    expect(incs[1]).toMatchObject({
      where: {
        id: 'inv-1',
        tenant_id: T,
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      data: { amount_paid: { increment: 5000 } },
    });
    // no increment write ever carries a status (that would be a stale read).
    for (const inc of incs) {
      expect(inc.data.status).toBeUndefined();
    }
  });

  it('treats a null/zero old amount and a non-crediting old status as no reversal', async () => {
    // existing.amount null => Number(null)||0 === 0; status 'pending' =>
    // oldCredits false, so the reverse block is skipped.
    const tx = makeTx({
      existing: { amount: null, status: 'pending', invoice_id: 'inv-1' },
      invoices: { 'inv-1': { amount_paid: 0, total_amount: 100 } },
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', { amount: 200 });
    // status still 'pending' (omitted) => newCredits false => no re-apply.
    expect(incrementCalls(tx.invoices.updateMany)).toHaveLength(0);
  });

  it('takes the explicit-value branch for invoice_id / amount / status', async () => {
    // old: not crediting (failed) on inv-old; new: completed, amount 1000,
    // re-pointed to inv-new => exercises the `!== undefined` value branches and
    // the re-point validation + re-apply.
    const tx = makeTx({
      existing: { amount: 999, status: 'failed', invoice_id: 'inv-old' },
      invoices: { 'inv-new': { amount_paid: 0, total_amount: 1000 } },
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
      data: { amount_paid: { increment: 1000 } },
    });
  });

  it('coerces a null new invoice_id and a non-numeric new amount to defaults', async () => {
    // data.invoice_id explicitly null => `?? null`; data.amount NaN-ish => `|| 0`.
    const tx = makeTx({
      existing: { amount: 300, status: 'completed', invoice_id: 'inv-1' },
      invoices: { 'inv-1': { amount_paid: 300, total_amount: 300 } },
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', {
      invoice_id: null,
      amount: 'not-a-number' as unknown as number,
      status: 'paid',
    });
    // old credited inv-1 (-300 reverse). new invoice_id null => no re-apply.
    const incs = incrementCalls(tx.invoices.updateMany);
    expect(incs).toHaveLength(1);
    expect(incs[0]).toMatchObject({
      where: { id: 'inv-1', tenant_id: T },
      data: { amount_paid: { increment: -300 } },
    });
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
      existing: { amount: 100, status: 'pending', invoice_id: 'inv-old' },
      target: { id: 'inv-new' }, // in-tenant target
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

  it('skips the re-point validation when the invoice does not change', async () => {
    // newInvoiceId === oldInvoiceId => the `!== oldInvoiceId` guard short-
    // circuits, so the target lookup is never performed even though we credit.
    const tx = makeTx({
      existing: { amount: 400, status: 'completed', invoice_id: 'inv-1' },
      invoices: { 'inv-1': { amount_paid: 400, total_amount: 400 } },
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', { status: 'completed' });
    // findFirst runs for the over-balance pre-guard (1), the creditInvoice
    // post-increment status re-reads (reverse + re-apply = 2), and the R49 atomic
    // over-credit backstop assertNoOverCollection (1). 4 total.
    expect(tx.invoices.findFirst).toHaveBeenCalledTimes(4);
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
    const total = 1000;
    let paid = 0;
    let concurrentApplied = false;
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      payments: {
        findFirst: jest.fn().mockResolvedValue({
          amount: 800,
          status: 'pending',
          invoice_id: 'inv-1',
          student_id: 'stu-A',
        }),
        update: jest.fn().mockResolvedValue({ id: 'p-1', updated: true }),
      },
      invoices: {
        findFirst: jest.fn(() => {
          const snapshot = { amount_paid: paid, total_amount: total };
          // Simulate a concurrent payment landing right after the advisory
          // pre-check reads the stale total (before our increment serializes).
          if (!concurrentApplied) {
            concurrentApplied = true;
            paid += 500;
          }
          return Promise.resolve(snapshot);
        }),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn(
          ({ data }: { data: { amount_paid?: { increment: number } } }) => {
            if (data.amount_paid?.increment !== undefined) {
              paid += data.amount_paid.increment;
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
        { id: 'A', inc: -3000 },
        { id: 'B', inc: -2000 },
      ]),
    );
    // NOT a -5000 reversal against A (the pre-fix over-reversal bug).
    expect(byId).not.toContainEqual({ id: 'A', inc: -5000 });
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
      invoice_allocations: [{ invoice_id: 'A', amount: 3000 }],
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

  it('R79: a status-only correction KEEPS the split (it is still valid)', async () => {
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

    // useAllocations stays true (same invoice + same amount) → untouched.
    const patched = tx.payments.update.mock.calls[0][0].data;
    expect(patched.metadata).toBeUndefined();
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
    expect(incs).toContainEqual({ id: 'inv-1', inc: -1000 });
  });
});
