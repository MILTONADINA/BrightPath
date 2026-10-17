import { BadRequestException, ConflictException } from '@nestjs/common';
import { applyCreditNoteRedemption } from './credit-note-redemption.helper';

const args = {
  tenantId: 'tenant-1',
  creditNoteId: 'credit-1',
  invoiceId: 'invoice-1',
  amount: '10.00',
  clientRequestId: 'request-1',
};

const exactApplication = {
  id: 'request-1',
  credit_note_id: 'credit-1',
  invoice_id: 'invoice-1',
  amount_applied: '10.00',
};

describe('applyCreditNoteRedemption durable idempotency', () => {
  const replayClient = (application = exactApplication) => ({
    $queryRaw: jest.fn().mockResolvedValue([{ invoices: 1 }]),
    credit_note_applications: {
      findFirst: jest.fn().mockResolvedValue(application),
    },
    invoices: {
      findFirst: jest.fn().mockResolvedValue({
        student_id: 'student-1',
        currency: 'KES',
      }),
    },
    credit_notes: {
      findFirst: jest.fn().mockResolvedValue({
        remaining_balance: '15.00',
        status: 'active',
        student_id: 'student-1',
        currency: 'KES',
      }),
    },
  });

  it('returns the exact prior application without consuming credit again', async () => {
    const tx = replayClient();
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };
    await expect(
      applyCreditNoteRedemption(prisma as never, args),
    ).resolves.toEqual({
      success: true,
      applicationId: 'request-1',
      newBalance: '15.00',
      currency: 'KES',
      creditNoteStatus: 'active',
      replayed: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.credit_note_applications.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          credit_notes: {
            is: expect.objectContaining({
              students: {
                is: {
                  AND: expect.arrayContaining([{ tenant_id: 'tenant-1' }]),
                },
              },
            }),
          },
          invoices: {
            is: {
              AND: expect.arrayContaining([
                {
                  students: {
                    is: {
                      AND: expect.arrayContaining([{ tenant_id: 'tenant-1' }]),
                    },
                  },
                },
              ]),
            },
          },
        }),
      }),
    );
    expect(tx.credit_notes.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          deleted_at: null,
          students: {
            is: {
              AND: expect.arrayContaining([{ tenant_id: 'tenant-1' }]),
            },
          },
        }),
      }),
    );
  });

  it('rejects reuse of a request UUID for different redemption intent', async () => {
    const tx = replayClient({ ...exactApplication, invoice_id: 'invoice-2' });
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };
    await expect(
      applyCreditNoteRedemption(prisma as never, args),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('turns a concurrent P2002 loser into the durable winner replay', async () => {
    const winner = replayClient();
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      credit_note_applications: winner.credit_note_applications,
      credit_notes: winner.credit_notes,
      $transaction: jest
        .fn()
        .mockRejectedValueOnce(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        )
        .mockImplementation((work: (client: typeof winner) => unknown) =>
          work(winner),
        ),
    };
    await expect(
      applyCreditNoteRedemption(prisma as never, args),
    ).resolves.toMatchObject({ applicationId: 'request-1', replayed: true });
  });

  it.each(['0.00', '-1.00', '1.001'])(
    'rejects non-positive or over-scale amount %s before any database work',
    async (amount) => {
      const prisma = {
        tenants: { findUnique: jest.fn() },
        $transaction: jest.fn(),
      };
      await expect(
        applyCreditNoteRedemption(prisma as never, { ...args, amount }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it('rejects a new redemption against a paid invoice', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ invoices: 1 }]),
      credit_note_applications: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          status: 'paid',
          student_id: 'student-1',
          currency: 'KES',
        }),
      },
      credit_notes: {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 'student-1',
          currency: 'KES',
        }),
        updateMany: jest.fn(),
      },
    };
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };
    await expect(
      applyCreditNoteRedemption(prisma as never, args),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.credit_notes.updateMany).not.toHaveBeenCalled();
  });

  it('does not authorize or decrement a soft-deleted active credit note', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ invoices: 1 }]),
      credit_note_applications: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          status: 'pending',
          student_id: 'student-1',
          currency: 'KES',
        }),
        updateMany: jest.fn(),
      },
      credit_notes: {
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn(),
      },
    };
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };

    await expect(
      applyCreditNoteRedemption(prisma as never, args),
    ).rejects.toMatchObject({ status: 404 });
    expect(tx.credit_notes.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'credit-1',
        tenant_id: 'tenant-1',
        deleted_at: null,
        status: 'active',
        remaining_balance: { gt: 0 },
        students: {
          is: {
            AND: expect.arrayContaining([{ tenant_id: 'tenant-1' }]),
          },
        },
      }),
      select: { student_id: true, currency: true },
    });
    expect(tx.credit_notes.updateMany).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('fails a replay when its invoice is no longer accessible', async () => {
    const tx = replayClient();
    tx.invoices.findFirst.mockResolvedValue(null);
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };

    await expect(
      applyCreditNoteRedemption(prisma as never, args),
    ).rejects.toThrow('prior credit-note redemption is no longer accessible');
  });

  it('rolls back when the decremented note disappears before its post-read', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ invoices: 1 }]),
      credit_note_applications: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          status: 'pending',
          student_id: 'student-1',
          currency: 'KES',
        }),
      },
      credit_notes: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ student_id: 'student-1', currency: 'KES' })
          .mockResolvedValueOnce(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };

    await expect(
      applyCreditNoteRedemption(prisma as never, args),
    ).rejects.toThrow('became unavailable while it was being redeemed');
    expect(tx.credit_note_applications.create).not.toHaveBeenCalled();
  });

  it('rolls back when finalizing an exhausted note loses its compare-and-swap', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ invoices: 1 }]),
      credit_note_applications: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          status: 'pending',
          student_id: 'student-1',
          currency: 'KES',
        }),
      },
      credit_notes: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({ student_id: 'student-1', currency: 'KES' })
          .mockResolvedValueOnce({ remaining_balance: '0.00' }),
        updateMany: jest
          .fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 0 }),
      },
    };
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };

    await expect(
      applyCreditNoteRedemption(prisma as never, args),
    ).rejects.toThrow('became unavailable while it was being redeemed');
    expect(tx.credit_note_applications.create).not.toHaveBeenCalled();
  });

  it('rejects a P2002 loser when no accessible durable winner exists', async () => {
    const loser = replayClient(null);
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest
        .fn()
        .mockRejectedValueOnce(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        )
        .mockImplementation((work: (client: typeof loser) => unknown) =>
          work(loser),
        ),
    };

    await expect(
      applyCreditNoteRedemption(prisma as never, args),
    ).rejects.toThrow(
      'clientRequestId is already in use or is not accessible to this caller',
    );
  });
});
