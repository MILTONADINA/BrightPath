import { ConflictException } from '@nestjs/common';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Regression: applyCreditNote must NOT commit the credit-note decrement (and
 * application row) when the invoice credit lands on 0 rows — e.g. a concurrent
 * cancel/void slipped in between the pre-check and the atomic increment. The
 * old code (`if (credited.count > 0)` skip) returned success while the note
 * was consumed and the invoice never credited: the money evaporated.
 */
describe('ReconciliationCreditService — applyCreditNote invoice-landing guard', () => {
  const makeTx = (creditedCount: number) => ({
    invoices: {
      findFirst: jest
        .fn()
        // pre-check: invoice exists, non-terminal, matching student/currency
        .mockResolvedValueOnce({
          id: 'inv-1',
          status: 'pending',
          student_id: 'stu-1',
          currency: 'USD',
        })
        // any later reads (over-credit backstop + status recompute)
        .mockResolvedValue({ amount_paid: 50, total_amount: 200 }),
      updateMany: jest.fn().mockResolvedValue({ count: creditedCount }),
    },
    credit_notes: {
      findFirst: jest
        .fn()
        // pre-check: same student + currency
        .mockResolvedValueOnce({ student_id: 'stu-1', currency: 'USD' })
        // post-decrement re-read
        .mockResolvedValue({ remaining_balance: 50 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    credit_note_applications: {
      // Emulate Prisma/Postgres on the applied schema: an implicit all-column
      // RETURNING would reference the not-yet-applied created_at column.
      create: jest.fn(async (args: { select?: { id?: boolean } }) => {
        if (args.select?.id !== true) {
          throw new Error('P2022: credit_note_applications.created_at missing');
        }
        return { id: 'application-1' };
      }),
    },
  });

  const makeService = (tx: ReturnType<typeof makeTx>) => {
    const prisma = {
      $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
    } as unknown as PrismaService;
    return new ReconciliationCreditService(prisma);
  };

  afterEach(() => jest.clearAllMocks());

  it('throws (rolling the tx back) when the invoice credit lands on 0 rows — the credit note is NOT consumed', async () => {
    const tx = makeTx(0); // concurrent cancel: increment matches no row
    const service = makeService(tx);

    await expect(
      service.applyCreditNote('cn-1', 'inv-1', 50, 'tenant-1'),
    ).rejects.toThrow(ConflictException);
    await expect(
      makeService(makeTx(0)).applyCreditNote('cn-1', 'inv-1', 50, 'tenant-1'),
    ).rejects.toThrow(/credit note was not consumed/);

    // The decrement + application row DID run inside the tx, but the throw
    // aborts the transaction so none of it commits. Crucially, no status
    // recompute ran after the failed landing (only the single pre-check read).
    expect(tx.invoices.findFirst).toHaveBeenCalledTimes(1);
  });

  it('succeeds and recomputes status when the invoice credit lands on 1 row (no over-throw)', async () => {
    const tx = makeTx(1);
    const service = makeService(tx);

    const result = await service.applyCreditNote(
      'cn-1',
      'inv-1',
      50,
      'tenant-1',
    );

    expect(result).toEqual({
      success: true,
      newBalance: '50.00',
      creditNoteStatus: 'active',
    });
    // increment carried the race-safe terminal filter
    expect(tx.invoices.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'inv-1',
          tenant_id: 'tenant-1',
          status: { notIn: ['cancelled', 'void', 'refunded'] },
        },
        data: expect.objectContaining({
          amount_paid: { increment: expect.anything() },
        }),
      }),
    );
    // post-increment status recompute persisted (50/200 → partial)
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'inv-1', tenant_id: 'tenant-1' },
      data: expect.objectContaining({ status: 'partial' }),
    });
    expect(tx.credit_note_applications.create).toHaveBeenCalledWith(
      expect.objectContaining({ select: { id: true } }),
    );
  });
});
