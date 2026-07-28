import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';

const p2034 = () =>
  new Prisma.PrismaClientKnownRequestError('serialization failure', {
    code: 'P2034',
    clientVersion: 'test',
  });

describe('runEnrollmentSerializableTransaction', () => {
  const operation = jest.fn();

  afterEach(() => jest.clearAllMocks());

  it('retries one P2034 and returns the successful replay', async () => {
    const prisma = {
      $transaction: jest
        .fn()
        .mockRejectedValueOnce(p2034())
        .mockResolvedValueOnce({ id: 'enrollment-1' }),
    };

    await expect(
      runEnrollmentSerializableTransaction(prisma as never, operation),
    ).resolves.toEqual({ id: 'enrollment-1' });
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('lets the replay report full capacity instead of leaking P2034 as 500', async () => {
    const prisma = {
      $transaction: jest
        .fn()
        .mockRejectedValueOnce(p2034())
        .mockRejectedValueOnce(
          new BadRequestException('Class section is at full capacity'),
        ),
    };

    await expect(
      runEnrollmentSerializableTransaction(prisma as never, operation),
    ).rejects.toThrow('Class section is at full capacity');
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('maps a persistent P2034 to conflict after three attempts', async () => {
    const prisma = { $transaction: jest.fn().mockRejectedValue(p2034()) };

    await expect(
      runEnrollmentSerializableTransaction(prisma as never, operation),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).toHaveBeenCalledTimes(3);
  });
});
