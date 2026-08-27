import { BadRequestException } from '@nestjs/common';
import { BoardingExeatService } from './boarding-exeat.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Locking tests for the range/bounds invariants on boarding writes. Each asserts
 * the guard fires BEFORE any DB access, so removing the guard (the pre-fix state)
 * would let an inverted/over-paid row persist.
 */
describe('BoardingExeatService range/bounds guards', () => {
  const explodingPrisma = {
    students: {
      findFirst: jest.fn(() => {
        throw new Error('DB must not be touched before range validation');
      }),
    },
    exeat_requests: {
      findFirst: jest.fn(() => {
        throw new Error('DB must not be touched before range validation');
      }),
      create: jest.fn(() => {
        throw new Error('create must not be reached');
      }),
    },
    hostel_allocations: {
      findFirst: jest.fn(() => {
        throw new Error('DB must not be touched before bounds validation');
      }),
    },
    mess_bills: {
      create: jest.fn(() => {
        throw new Error('create must not be reached');
      }),
    },
  };
  const service = new BoardingExeatService(
    explodingPrisma as unknown as PrismaService,
  );

  it('rejects an exeat request whose leave_end is before leave_start', async () => {
    await expect(
      service.createExeatRequest({
        tenant_id: 't1',
        student_id: 's1',
        leave_start: new Date('2026-07-20T00:00:00Z'),
        leave_end: new Date('2026-07-18T00:00:00Z'),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(explodingPrisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a mess bill whose amount_paid exceeds total_amount', async () => {
    await expect(
      service.createMessBill({
        tenant_id: 't1',
        hostel_allocation_id: 'a1',
        total_amount: 100,
        amount_paid: 150,
        billing_period_start: new Date('2026-07-01T00:00:00Z'),
        billing_period_end: new Date('2026-07-31T00:00:00Z'),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(explodingPrisma.hostel_allocations.findFirst).not.toHaveBeenCalled();
  });

  it('compares exact decimal bill amounts beyond IEEE safe precision', async () => {
    await expect(
      service.createMessBill({
        tenant_id: 't1',
        hostel_allocation_id: 'a1',
        total_amount: '9007199254740992.00',
        amount_paid: '9007199254740992.01',
        billing_period_start: new Date('2026-07-01T00:00:00Z'),
        billing_period_end: new Date('2026-07-31T00:00:00Z'),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(explodingPrisma.hostel_allocations.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a mess bill whose billing_period_end is before billing_period_start', async () => {
    await expect(
      service.createMessBill({
        tenant_id: 't1',
        hostel_allocation_id: 'a1',
        total_amount: 100,
        amount_paid: 10,
        billing_period_start: new Date('2026-07-31T00:00:00Z'),
        billing_period_end: new Date('2026-07-01T00:00:00Z'),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(explodingPrisma.hostel_allocations.findFirst).not.toHaveBeenCalled();
  });

  it('R63: rejects an UPDATE that pushes amount_paid past total_amount (parity with create)', async () => {
    const prisma = {
      mess_bills: {
        // Existing bill: total 100, nothing paid. The partial PATCH sends only
        // amount_paid, so the guard must merge it over the stored total.
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'mb1', total_amount: 100, amount_paid: 0 }),
        update: jest.fn(() => {
          throw new Error('update must not be reached');
        }),
        updateMany: jest.fn(() => {
          throw new Error('updateMany must not be reached');
        }),
      },
    };
    const svc = new BoardingExeatService(prisma as unknown as PrismaService);
    await expect(
      svc.updateMessBill('mb1', { amount_paid: 150 } as never, 't1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.mess_bills.update).not.toHaveBeenCalled();
    expect(prisma.mess_bills.updateMany).not.toHaveBeenCalled();
  });
});
