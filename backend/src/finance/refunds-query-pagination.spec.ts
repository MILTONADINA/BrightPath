import { BadRequestException, ConflictException } from '@nestjs/common';
import { RefundsQueryService } from './refunds-query.service';
import { toGenerationBoundPage } from './report-generation-cursor.helper';

const generationA = 'a'.repeat(32);
const generationB = 'b'.repeat(32);
const createdAt = new Date('2026-08-25T12:00:00.000Z');
const refundAnchor = '00000000-0000-4000-8000-000000000101';
const foreignRefundAnchor = '00000000-0000-4000-8000-000000000102';

function cursorFor(id: string, generation = generationA): string {
  return toGenerationBoundPage(
    [
      { id: 'returned', created_at: createdAt },
      { id, created_at: createdAt },
    ],
    1,
    2,
    generation,
  ).meta.nextCursor!;
}

describe('RefundsQueryService cursor pagination', () => {
  const tx = {
    $queryRaw: jest.fn(),
    refunds: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
  };
  const prisma = {
    refunds: tx.refunds,
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };
  const service = new RefundsQueryService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    tx.$queryRaw.mockResolvedValue([{ generation: generationA }]);
    tx.refunds.count.mockResolvedValue(26);
    tx.refunds.findFirst.mockResolvedValue({ id: refundAnchor });
  });

  it('returns a bounded page with an inclusive first-unseen cursor', async () => {
    tx.refunds.findMany.mockResolvedValue(
      Array.from({ length: 26 }, (_, index) => ({
        id: `refund-${index}`,
        created_at: createdAt,
        student_id: 'student-a',
        payments: { student_id: 'student-a' },
      })),
    );

    const page = await service.findAll('00000000-0000-0000-0000-000000000001', {
      take: 25,
      status: 'pending',
    });

    expect(page.data).toHaveLength(25);
    expect(page.data[0].payments).not.toHaveProperty('student_id');
    expect(page.meta).toMatchObject({
      total: 26,
      limit: 25,
      hasMore: true,
      generation: generationA,
    });
    expect(page.meta.nextCursor).toBeTruthy();
    expect(tx.refunds.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 26,
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            {
              payments: {
                is: {
                  tenant_id: '00000000-0000-0000-0000-000000000001',
                },
              },
            },
            {
              students: {
                is: {
                  tenant_id: '00000000-0000-0000-0000-000000000001',
                },
              },
            },
          ]),
        }),
      }),
    );
  });

  it.each(['missing source payment', 'cross-tenant source payment/student'])(
    'fails before generation/page/count for a beyond-limit %s relation',
    async () => {
      tx.$queryRaw.mockResolvedValueOnce([{ poisoned: true }]);

      await expect(
        service.findAll('00000000-0000-0000-0000-000000000001', {
          take: 1,
        }),
      ).rejects.toThrow('Refund relation ownership could not be established');
      expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
      expect(tx.refunds.findMany).not.toHaveBeenCalled();
      expect(tx.refunds.count).not.toHaveBeenCalled();
    },
  );

  it('validates but does not emit the private payment relation identity', async () => {
    tx.refunds.findFirst.mockResolvedValue({
      id: refundAnchor,
      student_id: 'student-a',
      payments: {
        id: 'payment-a',
        receipt_number: 'RCPT-1',
        student_id: 'student-a',
      },
    });

    const refund = await service.findOne(
      refundAnchor,
      '00000000-0000-0000-0000-000000000001',
    );

    expect(refund.payments).toEqual({
      id: 'payment-a',
      receipt_number: 'RCPT-1',
    });
    expect(refund.payments).not.toHaveProperty('student_id');
    expect(prisma.$transaction).toHaveBeenLastCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'RepeatableRead' }),
    );
  });

  it('fails a poisoned single refund before the relation-scoped row read', async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ poisoned: true }]);

    await expect(
      service.findOne(refundAnchor, '00000000-0000-0000-0000-000000000001'),
    ).rejects.toThrow('Refund relation ownership could not be established');

    expect(tx.refunds.findFirst).not.toHaveBeenCalled();
  });

  it('continues at the first unseen row so deleting the prior row cannot skip it', async () => {
    tx.refunds.findMany.mockResolvedValue([
      {
        id: refundAnchor,
        created_at: createdAt,
        student_id: 'student-a',
        payments: { student_id: 'student-a' },
      },
    ]);
    tx.refunds.count.mockResolvedValue(1);

    await service.findAll('00000000-0000-0000-0000-000000000001', {
      take: 25,
      after: cursorFor(refundAnchor),
    });

    expect(tx.refunds.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { id: refundAnchor },
        skip: 0,
      }),
    );
  });

  it('rejects malformed cursor IDs before any database lookup', async () => {
    await expect(
      service.findAll('00000000-0000-0000-0000-000000000001', {
        after: cursorFor('not-a-uuid'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(tx.refunds.findFirst).not.toHaveBeenCalled();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.refunds.findMany).not.toHaveBeenCalled();
  });

  it('rejects an anchor outside the exact tenant, filter, and organization scope', async () => {
    tx.refunds.findFirst.mockResolvedValue(null);
    const actorScope = {
      tenantWide: false,
      organizationIds: ['00000000-0000-4000-8000-000000000201'],
    };

    await expect(
      service.findAll(
        '00000000-0000-4000-8000-000000000001',
        { status: 'pending', after: cursorFor(foreignRefundAnchor) },
        actorScope,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(tx.refunds.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: foreignRefundAnchor,
        tenant_id: '00000000-0000-4000-8000-000000000001',
        deleted_at: null,
        status: 'pending',
        AND: expect.arrayContaining([
          expect.objectContaining({ payments: expect.any(Object) }),
          expect.objectContaining({ students: expect.any(Object) }),
        ]),
      }),
      select: { id: true },
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.refunds.findMany).not.toHaveBeenCalled();
  });

  it('rejects a continuation after the review cohort changes', async () => {
    tx.$queryRaw.mockResolvedValue([{ generation: generationB }]);

    await expect(
      service.findAll('00000000-0000-0000-0000-000000000001', {
        take: 25,
        after: cursorFor(refundAnchor),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.refunds.findMany).not.toHaveBeenCalled();
  });
});
