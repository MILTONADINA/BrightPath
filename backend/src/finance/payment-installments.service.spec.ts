import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PaymentInstallmentsService } from './payment-installments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PaymentInstallmentsService', () => {
  let service: PaymentInstallmentsService;
  const userId = 'user-1';
  const tenantId = 'tenant-1';

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    payment_plans: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    payment_installments: {
      findFirst: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    tenants: { findUnique: jest.fn() },
    // markInstallmentPaid wraps the installment + plan writes in one atomic
    // transaction; the tx client IS this mock, so per-model assertions hold.
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentInstallmentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(PaymentInstallmentsService);
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
    // Default tenant timezone = EAT (UTC+3) for the @db.Date write assertions.
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    // Run the transaction callback against the same mock client.
    mockPrisma.$transaction.mockImplementation((cb) => cb(mockPrisma));
  });

  describe('findDetailedPlans', () => {
    it('scopes to the caller tenant and maps student + installments', async () => {
      mockPrisma.payment_plans.findMany.mockResolvedValue([
        {
          id: 'plan-1',
          total_amount: 1000,
          status: 'active',
          students: {
            first_name: 'Ada',
            last_name: 'Obi',
            admission_number: 'A-1',
          },
          payment_installments: [
            {
              id: 'inst-1',
              amount: 500,
              due_date: new Date('2026-01-01'),
              status: 'pending',
              paid_date: null,
            },
          ],
        },
      ]);

      const result = await service.findDetailedPlans(userId);

      expect(mockPrisma.payment_plans.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, deleted_at: null },
          take: 200,
        }),
      );
      expect(result[0]).toMatchObject({
        id: 'plan-1',
        student: { first_name: 'Ada', admission_number: 'A-1' },
      });
      expect(result[0].installments[0]).toMatchObject({
        id: 'inst-1',
        status: 'pending',
      });
    });

    it('returns [] when the caller has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      expect(await service.findDetailedPlans(userId)).toEqual([]);
      expect(mockPrisma.payment_plans.findMany).not.toHaveBeenCalled();
    });
  });

  describe('markInstallmentPaid', () => {
    it('marks the installment paid and completes the plan when none remain open', async () => {
      mockPrisma.payment_plans.findFirst.mockResolvedValue({ id: 'plan-1' });
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
      });
      mockPrisma.payment_installments.update.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'paid',
        paid_date: new Date('2026-06-30'),
      });
      mockPrisma.payment_installments.count.mockResolvedValue(0);

      const result = await service.markInstallmentPaid(
        userId,
        'plan-1',
        'inst-1',
      );

      expect(mockPrisma.payment_installments.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'inst-1' },
          data: expect.objectContaining({ status: 'paid' }),
        }),
      );
      expect(mockPrisma.payment_plans.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'completed' }),
        }),
      );
      expect(result).toMatchObject({ id: 'inst-1', status: 'paid' });
      // R61: the installment→paid and plan→completed writes must commit
      // atomically — a crash between them would strand the plan 'active'
      // forever (the installment is already paid, nothing re-triggers it).
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('leaves the plan active while installments remain open', async () => {
      mockPrisma.payment_plans.findFirst.mockResolvedValue({ id: 'plan-1' });
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
      });
      mockPrisma.payment_installments.update.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'paid',
        paid_date: new Date('2026-06-30'),
      });
      mockPrisma.payment_installments.count.mockResolvedValue(2);

      await service.markInstallmentPaid(userId, 'plan-1', 'inst-1');

      expect(mockPrisma.payment_plans.update).not.toHaveBeenCalled();
    });

    it('keeps the original paid_date when an already-paid installment is retried', async () => {
      mockPrisma.payment_plans.findFirst.mockResolvedValue({ id: 'plan-1' });
      mockPrisma.payment_installments.findFirst.mockResolvedValue({
        id: 'inst-1',
        amount: 500,
        due_date: new Date('2026-01-01'),
        status: 'paid',
        paid_date: new Date('2026-02-03'),
      });

      const result = await service.markInstallmentPaid(
        userId,
        'plan-1',
        'inst-1',
      );

      expect(result.paid_date).toBe('2026-02-03T00:00:00.000Z');
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockPrisma.payment_installments.update).not.toHaveBeenCalled();
    });

    it('writes paid_date as the tenant-local calendar day (@db.Date), not the raw UTC instant, near local midnight', async () => {
      // 2026-06-30T22:30:00Z is still 2026-06-30 in UTC but already
      // 2026-07-01 01:30 in Africa/Nairobi (UTC+3). A raw `new Date()` would
      // truncate to the UTC day (2026-06-30) — off by one for this EAT tenant.
      jest.useFakeTimers().setSystemTime(new Date('2026-06-30T22:30:00.000Z'));
      try {
        mockPrisma.payment_plans.findFirst.mockResolvedValue({ id: 'plan-1' });
        mockPrisma.payment_installments.findFirst.mockResolvedValue({
          id: 'inst-1',
          amount: 500,
        });
        mockPrisma.payment_installments.update.mockResolvedValue({
          id: 'inst-1',
          amount: 500,
          due_date: new Date('2026-01-01'),
          status: 'paid',
          paid_date: new Date('2026-07-01'),
        });
        mockPrisma.payment_installments.count.mockResolvedValue(1);

        await service.markInstallmentPaid(userId, 'plan-1', 'inst-1');

        const writtenPaidDate =
          mockPrisma.payment_installments.update.mock.calls[0][0].data
            .paid_date;
        // Tenant-local calendar day at UTC-midnight = 2026-07-01T00:00:00Z.
        expect(writtenPaidDate.toISOString()).toBe('2026-07-01T00:00:00.000Z');
      } finally {
        jest.useRealTimers();
      }
    });

    it('404s when the plan is not in the caller tenant', async () => {
      mockPrisma.payment_plans.findFirst.mockResolvedValue(null);
      await expect(
        service.markInstallmentPaid(userId, 'plan-x', 'inst-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.payment_installments.update).not.toHaveBeenCalled();
    });

    it('404s when the installment does not belong to the plan', async () => {
      mockPrisma.payment_plans.findFirst.mockResolvedValue({ id: 'plan-1' });
      mockPrisma.payment_installments.findFirst.mockResolvedValue(null);
      await expect(
        service.markInstallmentPaid(userId, 'plan-1', 'inst-x'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.payment_installments.update).not.toHaveBeenCalled();
    });
  });
});
