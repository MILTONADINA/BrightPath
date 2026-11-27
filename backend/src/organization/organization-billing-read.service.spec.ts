import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationBillingReadService } from './organization-billing-read.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OrganizationBillingReadService', () => {
  let service: OrganizationBillingReadService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    subscription_invoices: { findMany: jest.Mock };
    tenant_payment_methods: { findMany: jest.Mock };
    tenant_usage_snapshots: { findMany: jest.Mock; findFirst: jest.Mock };
  };

  const D = (s: string) => new Date(s);

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      subscription_invoices: { findMany: jest.fn() },
      tenant_payment_methods: { findMany: jest.fn() },
      tenant_usage_snapshots: { findMany: jest.fn(), findFirst: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationBillingReadService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(OrganizationBillingReadService);
  });

  afterEach(() => jest.clearAllMocks());

  // ── listInvoices ────────────────────────────────────────────────────
  describe('listInvoices', () => {
    it('maps invoices and scopes by tenant', async () => {
      prisma.subscription_invoices.findMany.mockResolvedValue([
        {
          id: 'i1',
          tenant_id: 'tenant-1',
          invoice_number: 'INV-1',
          amount: '10.00',
          total_amount: '11.50',
          currency: 'USD',
          status: 'paid',
          due_date: D('2026-01-10'),
          paid_at: D('2026-01-05T00:00:00Z'),
          billing_period_start: D('2026-01-01'),
          billing_period_end: D('2026-01-31'),
          created_at: D('2026-01-02T00:00:00Z'),
        },
      ]);
      const rows = await service.listInvoices('user-1', 'tenant-1');
      expect(prisma.subscription_invoices.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
      // subscription_invoices.total_amount is @db.Decimal, which Prisma hands
      // back as a STRING. It is re-emitted as an exact 2dp decimal string, not
      // Number(...) — a float carrier silently rounds cents on large invoices.
      expect(rows[0]).toMatchObject({
        id: 'i1',
        amount: '11.50',
        currency: 'USD',
        status: 'paid',
      });
      expect(rows[0].paid_at).toBe(D('2026-01-05T00:00:00Z').toISOString());
    });

    it('falls back to amount/draft, never a default currency (feature 19 FR-009), and omits paid_at when null', async () => {
      prisma.subscription_invoices.findMany.mockResolvedValue([
        {
          id: 'i2',
          tenant_id: 'tenant-1',
          invoice_number: 'INV-2',
          amount: '5.00',
          total_amount: null,
          currency: null,
          status: null,
          due_date: D('2026-02-10'),
          paid_at: null,
          billing_period_start: D('2026-02-01'),
          billing_period_end: D('2026-02-28'),
          created_at: null,
        },
      ]);
      const rows = await service.listInvoices('user-1', 'tenant-1');
      expect(prisma.subscription_invoices.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ omit: { plan_instance_id: true } }),
      );
      expect(rows[0]).toMatchObject({
        amount: '5.00',
        currency: null,
        status: 'draft',
        created_at: '',
      });
      expect(rows[0]).not.toHaveProperty('paid_at');
    });

    it('returns [] when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.listInvoices('user-1')).toEqual([]);
      expect(prisma.subscription_invoices.findMany).not.toHaveBeenCalled();
    });

    it('resolves tenant from profiles when JWT tenant absent', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-9' });
      prisma.subscription_invoices.findMany.mockResolvedValue([]);
      await service.listInvoices('user-1');
      expect(prisma.subscription_invoices.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-9' } }),
      );
    });
  });

  // ── listPaymentMethods ──────────────────────────────────────────────
  describe('listPaymentMethods', () => {
    it('scopes by tenant + deleted_at:null and maps optional fields', async () => {
      prisma.tenant_payment_methods.findMany.mockResolvedValue([
        {
          id: 'pm1',
          tenant_id: 'tenant-1',
          type: 'card',
          is_default: true,
          last_four: '4242',
          brand: 'visa',
          expiry_month: 12,
          expiry_year: 2030,
          created_at: D('2026-01-01T00:00:00Z'),
        },
        {
          id: 'pm2',
          tenant_id: 'tenant-1',
          type: 'mpesa',
          is_default: false,
          last_four: null,
          brand: null,
          expiry_month: null,
          expiry_year: null,
          created_at: D('2026-01-02T00:00:00Z'),
        },
      ]);
      const rows = await service.listPaymentMethods('user-1', 'tenant-1');
      expect(prisma.tenant_payment_methods.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', deleted_at: null },
        }),
      );
      expect(rows[0]).toMatchObject({ last_four: '4242', expiry_month: 12 });
      expect(rows[1]).not.toHaveProperty('last_four');
      expect(rows[1]).not.toHaveProperty('expiry_month');
    });

    it('returns [] when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.listPaymentMethods('user-1')).toEqual([]);
    });
  });

  // ── listUsage ───────────────────────────────────────────────────────
  describe('listUsage', () => {
    const snap = {
      id: 'u1',
      tenant_id: 'tenant-1',
      snapshot_date: D('2026-01-15'),
      active_students: 100,
      active_staff: 20,
      storage_used_mb: 500,
      api_calls: 10,
      sms_sent: 5,
      email_sent: 3,
      created_at: D('2026-01-15T00:00:00Z'),
    };

    it('maps snapshot to usage record with period=snapshot_date', async () => {
      prisma.tenant_usage_snapshots.findMany.mockResolvedValue([snap]);
      const rows = await service.listUsage('user-1', 'tenant-1');
      expect(rows[0]).toMatchObject({
        student_count: 100,
        staff_count: 20,
        storage_used_mb: 500,
        period_start: D('2026-01-15').toISOString(),
        period_end: D('2026-01-15').toISOString(),
      });
    });

    it('applies snapshot_date bounds when provided', async () => {
      prisma.tenant_usage_snapshots.findMany.mockResolvedValue([]);
      await service.listUsage('user-1', 'tenant-1', '2026-01-01', '2026-02-01');
      expect(prisma.tenant_usage_snapshots.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            snapshot_date: {
              gte: new Date('2026-01-01'),
              lte: new Date('2026-02-01'),
            },
          },
        }),
      );
    });

    it('omits the snapshot_date filter when no bounds given', async () => {
      prisma.tenant_usage_snapshots.findMany.mockResolvedValue([]);
      await service.listUsage('user-1', 'tenant-1');
      expect(prisma.tenant_usage_snapshots.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
    });

    it('returns [] when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.listUsage('user-1')).toEqual([]);
    });
  });

  // ── currentUsage ────────────────────────────────────────────────────
  describe('currentUsage', () => {
    it('returns the mapped latest snapshot', async () => {
      prisma.tenant_usage_snapshots.findFirst.mockResolvedValue({
        id: 'u1',
        tenant_id: 'tenant-1',
        snapshot_date: D('2026-03-01'),
        active_students: 1,
        active_staff: 2,
        storage_used_mb: 3,
        api_calls: 4,
        sms_sent: 5,
        email_sent: 6,
        created_at: D('2026-03-01T00:00:00Z'),
      });
      const row = await service.currentUsage('user-1', 'tenant-1');
      expect(row).toMatchObject({ id: 'u1', student_count: 1, staff_count: 2 });
    });

    it('returns null when there is no snapshot', async () => {
      prisma.tenant_usage_snapshots.findFirst.mockResolvedValue(null);
      expect(await service.currentUsage('user-1', 'tenant-1')).toBeNull();
    });

    it('returns null when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.currentUsage('user-1')).toBeNull();
      expect(prisma.tenant_usage_snapshots.findFirst).not.toHaveBeenCalled();
    });
  });
});
