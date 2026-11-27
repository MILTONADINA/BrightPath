import { Test, TestingModule } from '@nestjs/testing';
import { FinancePaymentGatewaysService } from './finance-payment-gateways.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinancePaymentGatewaysService', () => {
  let service: FinancePaymentGatewaysService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payment_gateways: { findMany: jest.fn().mockResolvedValue([]) },
      payments: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
    };
    prisma.$transaction = jest.fn((operation: (tx: unknown) => unknown) =>
      operation(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePaymentGatewaysService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinancePaymentGatewaysService);
  });

  afterEach(() => jest.clearAllMocks());

  it('listGateways returns [] and skips query when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.listGateways(U)).toEqual([]);
    expect(prisma.payment_gateways.findMany).not.toHaveBeenCalled();
  });

  it('listGateways maps type, config + test-mode flags (tenant-scoped)', async () => {
    prisma.payment_gateways.findMany.mockResolvedValueOnce([
      {
        id: 'gw-1',
        name: 'Stripe',
        provider: 'Stripe',
        environment: 'live',
        config_encrypted: 'enc',
        is_active: true,
        is_default: true,
        created_at: null,
      },
      {
        id: 'gw-2',
        name: 'Unknown',
        provider: 'flutterwave',
        environment: null,
        config_encrypted: null,
        is_active: null,
        is_default: null,
        created_at: null,
      },
    ]);
    const res = await service.listGateways(U);
    expect(prisma.payment_gateways.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: T }, take: 100 }),
    );
    expect(res[0]).toMatchObject({
      type: 'stripe',
      is_active: true,
      is_enabled: true,
      is_test_mode: false,
      is_configured: true,
    });
    expect(res[1]).toMatchObject({
      type: 'manual',
      environment: 'sandbox',
      is_active: false,
      is_default: false,
      is_test_mode: true,
      is_configured: false,
    });
  });

  it('listTransactions returns [] when no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.listTransactions(U, {})).toEqual({
      data: [],
      meta: {
        total: 0,
        limit: 100,
        hasMore: false,
        nextCursor: null,
        generation: '0'.repeat(32),
      },
      aggregates: [],
      settledAggregates: [],
    });
    expect(prisma.payments.findMany).not.toHaveBeenCalled();
  });

  it('listTransactions maps payments, applies filters + caps take', async () => {
    prisma.payments.count.mockResolvedValueOnce(250);
    prisma.payments.groupBy.mockResolvedValueOnce([
      {
        currency: 'KES',
        _sum: { amount: { toString: () => '7500.25' } },
        _count: { _all: 8 },
      },
      {
        currency: 'USD',
        _sum: { amount: { toString: () => '120.00' } },
        _count: { _all: 2 },
      },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([
      {
        id: 'p-1',
        tenant_id: T,
        amount: { toString: () => '150.5' },
        currency: 'USD',
        status: 'completed',
        payment_method: 'mpesa',
        payment_reference: 'ref-1',
        created_at: null,
      },
      {
        id: 'p-2',
        tenant_id: T,
        amount: null,
        currency: null,
        status: null,
        payment_method: null,
        payment_reference: null,
        created_at: null,
      },
    ]);
    const res = await service.listTransactions(U, {
      status: 'completed',
      invoiceId: 'inv-1',
      limit: 5000,
    });
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          deleted_at: null,
          status: 'completed',
          invoice_id: 'inv-1',
        }),
        take: 101,
      }),
    );
    expect(res.data[0]).toMatchObject({
      id: 'p-1',
      amount: '150.5',
      currency: 'USD',
      status: 'completed',
      payment_method: 'mpesa',
      external_id: 'ref-1',
    });
    expect(res.data[1]).toMatchObject({
      amount: '0',
      currency: 'KES',
      status: 'completed',
      payment_method: undefined,
      external_id: undefined,
    });
    expect(prisma.payments.groupBy).toHaveBeenCalledWith({
      by: ['currency'],
      where: expect.objectContaining({
        tenant_id: T,
        deleted_at: null,
        status: 'completed',
        invoice_id: 'inv-1',
      }),
      _sum: { amount: true },
      _count: { _all: true },
    });
    expect(res.meta.total).toBe(250);
    expect(res.aggregates).toEqual([
      { currency: 'KES', amount: '7500.25', count: 8 },
      { currency: 'USD', amount: '120.00', count: 2 },
    ]);
  });

  it('defaults a missing aggregate currency and amount to KES zero', async () => {
    prisma.payments.count.mockResolvedValueOnce(0);
    prisma.payments.findMany.mockResolvedValueOnce([]);
    prisma.payments.groupBy
      .mockResolvedValueOnce([
        { currency: null, _sum: { amount: null }, _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { currency: null, _sum: { amount: null }, _count: { _all: 2 } },
      ]);
    const res = await service.listTransactions(U, {});
    expect(res.aggregates).toEqual([
      { currency: 'KES', amount: '0', count: 1 },
    ]);
    expect(res.settledAggregates).toEqual([
      { currency: 'KES', amount: '0', count: 2 },
    ]);
  });

  it('listTransactions floors limit to at least 1', async () => {
    await service.listTransactions(U, { limit: 0 });
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 2 }),
    );
  });
});
