import { ConflictException } from '@nestjs/common';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ledgerHeadroomMocks,
  ledgerObligationRow,
} from './ledger-obligation.spec-helper';

/**
 * Regression: applyCreditNote must NOT commit the credit-note decrement (and
 * application row) when the invoice cannot receive the credit any more — e.g.
 * a concurrent cancel/void slipped in between the pre-check and the landing.
 * FR-018 (feature 19): the credit lands as one ledger_adjustments credit fact
 * and never increments invoices.amount_paid or edits the invoice status; a
 * refused landing throws so the whole transaction rolls back.
 */
describe('ReconciliationCreditService — applyCreditNote invoice-landing guard', () => {
  const actorScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const ACTOR = 'user-1';
  /**
   * `landing` is whether the invoice is still payable when the credit lands.
   * Reads are answered by query shape: the payable re-check filters on
   * status, the ledger obligation read selects the student's school.
   */
  const makeTx = (landing: 'payable' | 'unpayable') => ({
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
      findFirst: jest.fn(
        async (args: {
          where: { status?: unknown };
          select?: Record<string, unknown>;
        }) => {
          if (args.select?.students) {
            return ledgerObligationRow({
              studentId: 'stu-1',
              organizationId: 'school-a',
              total: '200.00',
              amountPaid: '50.00',
              credited: '50.00',
              currency: 'USD',
            });
          }
          if (args.where.status !== undefined) {
            return landing === 'payable' ? { id: 'inv-1' } : null;
          }
          if (args.select && Object.keys(args.select).length === 1) {
            return { id: 'inv-1' };
          }
          // pre-check: invoice exists, non-terminal, matching student/currency
          return {
            id: 'inv-1',
            status: 'pending',
            student_id: 'stu-1',
            currency: 'USD',
            organization_id: 'school-a',
          };
        },
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
    ...ledgerHeadroomMocks({ credited: '50.00' }),
  });

  const makeService = (tx: ReturnType<typeof makeTx>) => {
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
    } as unknown as PrismaService;
    return new ReconciliationCreditService(prisma);
  };

  afterEach(() => jest.clearAllMocks());

  it('throws (rolling the tx back) when the invoice is no longer payable at landing — the credit note is NOT consumed', async () => {
    const tx = makeTx('unpayable'); // concurrent cancel after the pre-check
    const service = makeService(tx);

    await expect(
      service.applyCreditNote('cn-1', 'inv-1', 50, 'tenant-1', {
        actorId: ACTOR,
      }),
    ).rejects.toThrow(ConflictException);
    await expect(
      makeService(makeTx('unpayable')).applyCreditNote(
        'cn-1',
        'inv-1',
        50,
        'tenant-1',
        {
          actorId: ACTOR,
        },
      ),
    ).rejects.toThrow(/credit note was not consumed/);

    // The decrement + application row DID run inside the tx, but the throw
    // aborts the transaction so none of it commits; no credit fact is written
    // and the invoice row is never edited.
    expect(tx.ledger_adjustments.create).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('FR-018: rolls back a redemption with no authenticated actor; no credit fact is written', async () => {
    const tx = makeTx('payable');
    await expect(
      makeService(tx).applyCreditNote('cn-1', 'inv-1', 50, 'tenant-1'),
    ).rejects.toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
    expect(tx.ledger_adjustments.create).not.toHaveBeenCalled();
  });

  it('succeeds by appending one ledger credit fact, never an amount_paid increment', async () => {
    const tx = makeTx('payable');
    const service = makeService(tx);

    const result = await service.applyCreditNote(
      'cn-1',
      'inv-1',
      50,
      'tenant-1',
      { actorScope, actorId: ACTOR },
    );

    expect(result).toEqual({
      success: true,
      applicationId: 'application-1',
      newBalance: '50.00',
      currency: 'USD',
      creditNoteStatus: 'active',
      replayed: false,
    });
    // FR-018: one applied credit fact, attributable to the note and application
    expect(tx.ledger_adjustments.create).toHaveBeenCalledTimes(1);
    expect(tx.ledger_adjustments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'school-a',
          kind: 'credit',
          origin: 'credit_note',
          source_id: 'cn-1',
          obligation_id: 'inv-1',
          currency: 'USD',
          status: 'applied',
          intent_id: 'application-1',
          requested_by: ACTOR,
        }),
      }),
    );
    // ...and the invoice row (amount_paid / status) is never modified.
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    // the payable re-check carried the race-safe payable-state filter + scope
    expect(tx.invoices.findFirst).toHaveBeenCalledWith(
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
      }),
    );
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
    const tx = makeTx('payable');
    tx.credit_notes.updateMany.mockResolvedValueOnce({ count: 0 });
    tx.credit_notes.findFirst
      .mockReset()
      .mockResolvedValueOnce({ student_id: 'stu-1', currency: 'USD' })
      .mockResolvedValueOnce(null);

    await expect(
      makeService(tx).applyCreditNote('cn-1', 'inv-1', 50, 'tenant-1', {
        actorScope,
        actorId: ACTOR,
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
