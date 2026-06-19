import {
  paymentsByMethod,
  verifyReceiptUniqueness,
} from './payments-aggregates.util';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Unit coverage for the extracted payment aggregate helpers. The R9-12-sib
 * regression here pins the payment-method breakdown to settled money only.
 */
describe('payments-aggregates.util', () => {
  const tenantId = 'tenant-uuid-1';
  const userId = 'user-uuid-1';

  let prisma: {
    profiles: { findUnique: jest.Mock };
    payments: { groupBy: jest.Mock; findFirst: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      payments: { groupBy: jest.fn(), findFirst: jest.fn() },
    };
  });

  const svc = () => prisma as unknown as PrismaService;

  describe('paymentsByMethod', () => {
    it('returns [] when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      const result = await paymentsByMethod(svc(), userId);

      expect(result).toEqual([]);
      expect(prisma.payments.groupBy).not.toHaveBeenCalled();
    });

    // R9-12-sib: a payment-method breakdown is a collected-money rollup, so it
    // must only sum status:'completed' rows — pending/failed/refunded/voided
    // rows must never inflate a method's total.
    it('restricts the breakdown to settled (completed) payments, tenant-scoped', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      prisma.payments.groupBy.mockResolvedValue([
        { payment_method: 'mpesa', _sum: { amount: 50000 } },
      ]);

      const result = await paymentsByMethod(svc(), userId);

      expect(prisma.payments.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          by: ['payment_method'],
          where: expect.objectContaining({
            tenant_id: tenantId,
            status: 'completed',
            deleted_at: null,
          }),
          _sum: { amount: true },
        }),
      );
      expect(result).toEqual([{ method: 'mpesa', amount: 50000 }]);
    });

    it('coerces a null _sum.amount to 0', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      prisma.payments.groupBy.mockResolvedValue([
        { payment_method: 'cash', _sum: { amount: null } },
      ]);

      const result = await paymentsByMethod(svc(), userId);

      expect(result).toEqual([{ method: 'cash', amount: 0 }]);
    });

    it('applies start/end date filters when provided', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      prisma.payments.groupBy.mockResolvedValue([]);

      await paymentsByMethod(svc(), userId, '2026-01-01', '2026-06-30');

      expect(prisma.payments.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'completed',
            created_at: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
        }),
      );
    });
  });

  describe('verifyReceiptUniqueness', () => {
    // Receipt-number collision detection must consider ALL statuses — a pending
    // or failed row still owns the receipt number — so this aggregate is
    // intentionally NOT status-filtered.
    it('returns false when a matching receipt exists in the tenant', async () => {
      prisma.payments.findFirst.mockResolvedValue({ id: 'pay-1' });

      const result = await verifyReceiptUniqueness(svc(), 'REC-001', tenantId);

      expect(prisma.payments.findFirst).toHaveBeenCalledWith({
        where: { receipt_number: 'REC-001', tenant_id: tenantId },
        select: { id: true },
      });
      expect(result).toBe(false);
    });

    it('returns true when no matching receipt exists', async () => {
      prisma.payments.findFirst.mockResolvedValue(null);

      const result = await verifyReceiptUniqueness(svc(), 'REC-002', tenantId);

      expect(result).toBe(true);
    });
  });
});
