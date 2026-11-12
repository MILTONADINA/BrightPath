import { ReconciliationCreditService } from './reconciliation-credit.service';
import {
  ledgerHeadroomMocks,
  ledgerObligationRow,
} from './ledger-obligation.spec-helper';

describe('credit-note expiry eligibility (INV-MONEY-014)', () => {
  it('lists only unexpired notes using the tenant-local calendar day', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const tx = {
      credit_notes: {
        findMany,
        findFirst: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
        ]),
    };
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };
    const service = new ReconciliationCreditService(prisma as never);
    await service.getCreditNotes('student-1', 'tenant-1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [{ expires_at: null }, { expires_at: { gte: expect.any(Date) } }],
        }),
      }),
    );
  });

  it('applies the same expiry predicate to both the note read and atomic decrement', async () => {
    const noteFind = jest
      .fn()
      .mockResolvedValueOnce({ student_id: 'student-1', currency: 'KES' })
      .mockResolvedValueOnce({ remaining_balance: '5.00' });
    const noteUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ invoices: 1 }]),
      invoices: {
        // FR-018: the ledger obligation read (it selects the student's school)
        // sees the obligation and the new credit; every other read sees the
        // payable invoice.
        findFirst: jest.fn(async (args: { select?: { students?: unknown } }) =>
          args.select?.students
            ? ledgerObligationRow({
                id: 'invoice-1',
                studentId: 'student-1',
                total: '100.00',
                credited: '5.00',
              })
            : {
                id: 'invoice-1',
                status: 'pending',
                student_id: 'student-1',
                currency: 'KES',
              },
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      credit_notes: { findFirst: noteFind, updateMany: noteUpdate },
      credit_note_applications: {
        create: jest.fn().mockResolvedValue({ id: 'application-1' }),
      },
      ...ledgerHeadroomMocks({ credited: '5.00' }),
    };
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };
    const service = new ReconciliationCreditService(prisma as never);
    await service.applyCreditNote('credit-1', 'invoice-1', '5.00', 'tenant-1', {
      actorId: 'user-1',
    });

    const noteWhere = noteFind.mock.calls[0][0].where;
    const decrementWhere = noteUpdate.mock.calls[0][0].where;
    expect(noteWhere.OR).toEqual([
      { expires_at: null },
      { expires_at: { gte: expect.any(Date) } },
    ]);
    expect(decrementWhere.OR).toEqual(noteWhere.OR);
  });
});
