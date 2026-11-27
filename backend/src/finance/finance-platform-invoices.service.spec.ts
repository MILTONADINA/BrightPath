import { Test, TestingModule } from '@nestjs/testing';
import { FinancePlatformInvoicesService } from './finance-platform-invoices.service';
import { PrismaService } from '../prisma/prisma.service';

// Two DIFFERENT tenants: the whole point of this service is that a platform
// admin sees BrightPath's receivables across every tenant, not just their own.
const TENANT_A = 'tenant-aaaa';
const TENANT_B = 'tenant-bbbb';

const invoiceRow = (over: Record<string, unknown> = {}) => ({
  id: 'inv-a1',
  tenant_id: TENANT_A,
  invoice_number: 'INV-A-0001',
  amount: 90,
  total_amount: 100,
  currency: 'USD',
  status: 'pending',
  due_date: new Date('2030-01-01T00:00:00.000Z'),
  paid_at: null,
  ...over,
});

describe('FinancePlatformInvoicesService', () => {
  let service: FinancePlatformInvoicesService;
  let prisma: {
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
    subscription_invoices: {
      count: jest.Mock;
      findMany: jest.Mock;
    };
    tenants: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(),
      $queryRaw: jest.fn().mockResolvedValue([]),
      subscription_invoices: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      tenants: { findMany: jest.fn().mockResolvedValue([]) },
    };
    prisma.$transaction.mockImplementation((callback: any) => callback(prisma));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePlatformInvoicesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinancePlatformInvoicesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('reads invoices for EVERY tenant — no tenant_id filter anywhere', async () => {
    prisma.subscription_invoices.count.mockResolvedValueOnce(2);
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      invoiceRow(),
      invoiceRow({
        id: 'inv-b1',
        tenant_id: TENANT_B,
        invoice_number: 'INV-B-0001',
      }),
    ]);
    prisma.tenants.findMany.mockResolvedValueOnce([
      { id: TENANT_A, name: 'Alpha Academy', timezone: 'Africa/Nairobi' },
      { id: TENANT_B, name: 'Beta College', timezone: 'Africa/Accra' },
    ]);

    const res = await service.listAllTenantInvoices(1, 100);

    expect(res.data).toHaveLength(2);
    expect(res.data.map((r) => r.tenant_id).sort()).toEqual([
      TENANT_A,
      TENANT_B,
    ]);
    expect(res.data.map((r) => r.tenant_name).sort()).toEqual([
      'Alpha Academy',
      'Beta College',
    ]);
    const where = prisma.subscription_invoices.findMany.mock.calls[0][0].where;
    expect(where).toBeUndefined();
    expect(prisma.subscription_invoices.count).toHaveBeenCalledWith();
  });

  it('returns an authoritative total and hasMore instead of a silently truncated list', async () => {
    prisma.subscription_invoices.count.mockResolvedValueOnce(250);
    prisma.subscription_invoices.findMany.mockResolvedValueOnce(
      Array.from({ length: 100 }, (_, i) => invoiceRow({ id: `inv-${i}` })),
    );
    prisma.tenants.findMany.mockResolvedValueOnce([
      { id: TENANT_A, name: 'Alpha Academy', timezone: 'Africa/Nairobi' },
    ]);

    const res = await service.listAllTenantInvoices(2, 100);

    expect(res.meta).toEqual({
      total: 250,
      page: 2,
      limit: 100,
      hasMore: true,
    });
    expect(
      prisma.subscription_invoices.findMany.mock.calls[0][0],
    ).toMatchObject({
      skip: 100,
      take: 100,
    });
  });

  it('marks the last page as complete', async () => {
    prisma.subscription_invoices.count.mockResolvedValueOnce(3);
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      invoiceRow({ id: 'inv-3' }),
    ]);
    prisma.tenants.findMany.mockResolvedValueOnce([
      { id: TENANT_A, name: 'Alpha Academy', timezone: 'Africa/Nairobi' },
    ]);

    const res = await service.listAllTenantInvoices(3, 1);

    expect(res.meta).toEqual({ total: 3, page: 3, limit: 1, hasMore: false });
  });

  it('clamps page/limit to a safe window', async () => {
    await service.listAllTenantInvoices(0, 5000);
    expect(
      prisma.subscription_invoices.findMany.mock.calls[0][0],
    ).toMatchObject({
      skip: 0,
      take: 100,
    });
  });

  it('sums money totals over ALL invoices, per currency, not just the page', async () => {
    prisma.subscription_invoices.count.mockResolvedValueOnce(4);
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([]);
    prisma.$queryRaw.mockResolvedValueOnce([
      { bucket: 'paid', currency: 'USD', total_amount: '1200' },
      { bucket: 'paid', currency: 'KES', total_amount: '50' },
      { bucket: 'overdue', currency: 'USD', total_amount: '300' },
      { bucket: 'pending', currency: 'USD', total_amount: '75' },
    ]);

    const res = await service.listAllTenantInvoices();

    expect(res.totals.paid).toEqual([
      { currency: 'KES', amount: '50.00' },
      { currency: 'USD', amount: '1200.00' },
    ]);
    // cancelled invoices are written off — never counted as receivable
    expect(res.totals.overdue).toEqual([{ currency: 'USD', amount: '300.00' }]);
    expect(res.totals.pending).toEqual([{ currency: 'USD', amount: '75.00' }]);
    const sql = prisma.$queryRaw.mock.calls[0][0].strings.join(' ');
    expect(sql).toContain('subscription_payments');
    expect(sql).toContain('GREATEST');
    expect(sql).toMatch(/status[\s\S]*completed/);
    expect(sql).toMatch(/pc\.tenant_id = i\.tenant_id/);
    expect(sql).toMatch(/pc\.invoice_id = i\.id/);
    // FR-009: coverage joins on the exact recorded unit; no COALESCE default.
    expect(sql).toMatch(/pc\.currency = UPPER\(BTRIM\(i\.currency\)\)/);
    expect(sql).not.toMatch(/COALESCE\(i\.currency/);
    expect(sql).toContain('i.total_amount - COALESCE(pc.paid_amount, 0)');
  });

  it('preserves aggregate cents beyond IEEE-754 safe integer precision', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        bucket: 'paid',
        currency: 'USD',
        total_amount: '90071992547409.91',
      },
    ]);

    const res = await service.listAllTenantInvoices();

    expect(res.totals.paid).toEqual([
      { currency: 'USD', amount: '90071992547409.91' },
    ]);
  });

  it('reads rows, tenant calendars, payment coverage, and totals from one repeatable snapshot', async () => {
    await service.listAllTenantInvoices();
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
    expect(prisma.subscription_invoices.count).toHaveBeenCalledTimes(1);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('classifies a tenant-local due-day boundary instead of using the server UTC day', async () => {
    const now = new Date('2026-08-25T00:30:00.000Z');
    prisma.subscription_invoices.count.mockResolvedValueOnce(2);
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      invoiceRow({ id: 'adak', due_date: new Date('2026-08-24') }),
      invoiceRow({
        id: 'kiritimati',
        tenant_id: TENANT_B,
        due_date: new Date('2026-08-25'),
      }),
    ]);
    prisma.tenants.findMany.mockResolvedValueOnce([
      { id: TENANT_A, name: 'Adak', timezone: 'America/Adak' },
      { id: TENANT_B, name: 'Kiritimati', timezone: 'Pacific/Kiritimati' },
    ]);

    const res = await service.listAllTenantInvoices(1, 100, now);

    expect(res.data.map(({ id, status }) => ({ id, status }))).toEqual([
      { id: 'adak', status: 'pending' },
      { id: 'kiritimati', status: 'pending' },
    ]);
  });

  it('maps row fields the platform console renders, with defaults', async () => {
    prisma.subscription_invoices.count.mockResolvedValueOnce(1);
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      invoiceRow({
        total_amount: null,
        amount: 42,
        currency: null,
        status: null,
        paid_at: new Date('2026-02-02T00:00:00.000Z'),
      }),
    ]);
    prisma.tenants.findMany.mockResolvedValueOnce([]);

    const res = await service.listAllTenantInvoices();

    expect(res.data[0]).toMatchObject({
      amount: '42.00',
      // FR-009: an unrecorded unit stays explicitly unknown, never USD.
      currency: null,
      status: 'paid',
      tenant_name: '',
      invoice_number: 'INV-A-0001',
    });
    expect(res.data[0].paid_date).toBeInstanceOf(Date);
  });

  it('rejects malformed stored row money instead of publishing zero', async () => {
    prisma.subscription_invoices.count.mockResolvedValueOnce(1);
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      invoiceRow({ total_amount: { corrupted: true }, amount: null }),
    ]);
    prisma.tenants.findMany.mockResolvedValueOnce([
      { id: TENANT_A, name: 'Alpha Academy', timezone: 'Africa/Nairobi' },
    ]);

    await expect(service.listAllTenantInvoices()).rejects.toThrow(
      'Platform subscription invoice contains malformed money',
    );
  });

  it('skips the tenant lookup when the page is empty', async () => {
    const res = await service.listAllTenantInvoices();
    expect(res.data).toEqual([]);
    expect(prisma.tenants.findMany).not.toHaveBeenCalled();
    expect(res.meta.total).toBe(0);
  });
});
