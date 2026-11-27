import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  runStudentReceiptTransaction,
  runStudentSerializableTransaction,
} from './student-transaction.helper';

function writeConflict(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('write conflict', {
    code: 'P2034',
    clientVersion: 'test',
  });
}

function uniqueCollision(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('unique collision', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

describe('runStudentSerializableTransaction', () => {
  it('replays the rolled-back callback after a P2034 and returns the successful result', async () => {
    const operation = jest
      .fn()
      .mockResolvedValueOnce('rolled-back')
      .mockResolvedValueOnce('committed');
    let attempt = 0;
    const transaction = jest.fn(async (callback: (tx: unknown) => unknown) => {
      const result = await callback({});
      attempt += 1;
      if (attempt === 1) throw writeConflict();
      return result;
    });
    const prisma = {
      $transaction: transaction,
    } as unknown as PrismaService;

    await expect(
      runStudentSerializableTransaction(prisma, operation),
    ).resolves.toBe('committed');
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('maps persistent P2034 contention to Conflict after three attempts', async () => {
    const transaction = jest.fn().mockRejectedValue(writeConflict());
    const prisma = {
      $transaction: transaction,
    } as unknown as PrismaService;

    await expect(
      runStudentSerializableTransaction(prisma, jest.fn()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(transaction).toHaveBeenCalledTimes(3);
  });

  it('re-runs once after a receipt collision so the winner can be reconciled', async () => {
    const transaction = jest
      .fn()
      .mockRejectedValueOnce(uniqueCollision())
      .mockResolvedValueOnce('receipt-owned-effect');
    const prisma = { $transaction: transaction } as unknown as PrismaService;

    await expect(runStudentReceiptTransaction(prisma, jest.fn())).resolves.toBe(
      'receipt-owned-effect',
    );
    expect(transaction).toHaveBeenCalledTimes(2);
  });
});
