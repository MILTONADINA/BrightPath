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
  const actorScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const makeTx = (creditedCount: number) => ({
    $queryRaw: jest.fn((query: { strings?: string[] }) => {
      const sql = query.strings?.join('') ?? '';
      if (sql.includes('locked_invoice AS MATERIALIZED')) {
        return Promise.resolve([{ invoices: 1n }]);
      }
      return Promise.resolve([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]);
    }),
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
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  });

  const makeService = (tx: ReturnType<typeof makeTx>) => {
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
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
      { actorScope },
    );

    expect(result).toEqual({
      success: true,
      applicationId: 'application-1',
      newBalance: '50.00',
      currency: 'USD',
      creditNoteStatus: 'active',
      replayed: false,
    });
    // increment carried the race-safe payable-state filter
    expect(tx.invoices.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'inv-1',
          tenant_id: 'tenant-1',
          status: { in: ['pending', 'partial', 'overdue'] },
          AND: expect.arrayContaining([
            {
              students: {
                is: {
                  AND: expect.arrayContaining([{ tenant_id: 'tenant-1' }]),
                },
              },
            },
            {
              students: {
                is: { organization_id: { in: ['school-a'] } },
              },
            },
          ]),
        }),
        data: expect.objectContaining({
          amount_paid: { increment: expect.anything() },
        }),
      }),
    );
    // post-increment status recompute persisted (50/200 → partial)
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'inv-1',
        tenant_id: 'tenant-1',
        deleted_at: null,
        AND: expect.arrayContaining([
          {
            students: {
              is: {
                AND: expect.arrayContaining([{ tenant_id: 'tenant-1' }]),
              },
            },
          },
        ]),
      }),
      data: expect.objectContaining({ status: 'partial' }),
    });
    expect(tx.credit_note_applications.create).toHaveBeenCalledWith(
      expect.objectContaining({ select: { id: true } }),
    );
    expect(tx.credit_notes.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'cn-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
          students: {
            is: {
              AND: expect.arrayContaining([
                { tenant_id: 'tenant-1' },
                { organization_id: { in: ['school-a'] } },
              ]),
            },
          },
        }),
      }),
    );
  });

  it('rolls back when school authority changes before the note decrement', async () => {
    const tx = makeTx(1);
    tx.credit_notes.updateMany.mockResolvedValueOnce({ count: 0 });
    tx.credit_notes.findFirst
      .mockReset()
      .mockResolvedValueOnce({ student_id: 'stu-1', currency: 'USD' })
      .mockResolvedValueOnce(null);

    await expect(
      makeService(tx).applyCreditNote('cn-1', 'inv-1', 50, 'tenant-1', {
        actorScope,
      }),
    ).rejects.toThrow(ConflictException);

    expect(tx.credit_notes.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deleted_at: null,
          students: {
            is: {
              AND: expect.arrayContaining([
                { tenant_id: 'tenant-1' },
                { organization_id: { in: ['school-a'] } },
              ]),
            },
          },
        }),
      }),
    );
    expect(tx.credit_note_applications.create).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });
});
