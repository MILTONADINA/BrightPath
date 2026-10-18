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
    payments: { findFirst: jest.Mock };
    $queryRaw: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      // The method rollup is narrowed to the tenant's own currency, so the
      // tenant row is read for its unit.
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      payments: { findFirst: jest.fn() },
      $queryRaw: jest.fn(),
    };
  });

  const svc = () => prisma as unknown as PrismaService;

  describe('paymentsByMethod', () => {
    it('returns [] when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      const result = await paymentsByMethod(svc(), userId);

      expect(result).toEqual([]);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    // R9-12-sib: a payment-method breakdown is a collected-money rollup, so it
    // must only sum status:'completed' rows — pending/failed/refunded/voided
    // rows must never inflate a method's total.
    it('restricts the breakdown to settled (completed) payments, tenant-scoped', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      prisma.$queryRaw.mockResolvedValue([
        { method: 'mpesa', amount: 50000, count: 1 },
      ]);

      const result = await paymentsByMethod(svc(), userId);

      const aggregateCall = prisma.$queryRaw.mock.calls.find(([query]) =>
        query.strings.join('?').includes('GROUP BY p.payment_method'),
      );
      expect(aggregateCall).toBeDefined();
      const sql = aggregateCall![0].strings.join('?');
      expect(sql).toContain('p.tenant_id');
      expect(sql).toContain("p.status = 'completed'");
      expect(sql).toContain('GROUP BY p.payment_method');
      expect(result).toEqual([{ method: 'mpesa', amount: '50000.00' }]);
    });

    it('coerces a null _sum.amount to 0', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      prisma.$queryRaw.mockResolvedValue([
        { method: 'cash', amount: null, count: 1 },
      ]);

      const result = await paymentsByMethod(svc(), userId);

      expect(result).toEqual([{ method: 'cash', amount: '0.00' }]);
    });

    it('rejects malformed aggregate money instead of returning zero', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      prisma.$queryRaw.mockResolvedValue([
        { method: 'cash', amount: { bad: true }, count: 1 },
      ]);

      await expect(paymentsByMethod(svc(), userId)).rejects.toThrow(
        'malformed stored money',
      );
    });

    it('applies start/end date filters when provided', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: tenantId });
      prisma.$queryRaw.mockResolvedValue([]);

      await paymentsByMethod(svc(), userId, '2026-01-01', '2026-06-30');

      const aggregateCall = prisma.$queryRaw.mock.calls.find(([query]) =>
        query.strings.join('?').includes('GROUP BY p.payment_method'),
      );
      expect(aggregateCall).toBeDefined();
      const query = aggregateCall![0] as {
        strings: string[];
        values: unknown[];
      };
      const sql = query.strings.join('?');
      expect(sql).toContain('p.created_at >=');
      expect(sql).toContain('p.created_at <=');
      expect(query.values).toEqual(
        expect.arrayContaining([expect.any(Date), expect.any(Date)]),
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
