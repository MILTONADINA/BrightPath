import { Test, TestingModule } from '@nestjs/testing';
import axios from 'axios';
import { FinanceMomoService } from './finance-momo.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const U = 'user-1';
const INV = '11111111-1111-1111-1111-111111111111';

describe('FinanceMomoService', () => {
  let service: FinanceMomoService;
  let gateways: { get: jest.Mock };
  let prisma: {
    profiles: { findUnique: jest.Mock };
    invoices: { findFirst: jest.Mock };
    payments: { create: jest.Mock };
  };

  beforeEach(async () => {
    gateways = { get: jest.fn().mockResolvedValue(null) };
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      invoices: {
        // total 1000, paid 200 → outstanding balance 800
        findFirst: jest.fn().mockResolvedValue({
          student_id: 'student-9',
          total_amount: 1000,
          amount_paid: 200,
          currency: 'KES',
        }),
      },
      payments: {
        create: jest.fn().mockResolvedValue({ id: 'pay-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceMomoService,
        { provide: FinanceGatewaySettingsService, useValue: gateways },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceMomoService);
  });

  afterEach(() => jest.clearAllMocks());

  const dto = {
    invoiceId: INV,
    phone: '256772',
    amount: 100,
    reference: 'ref-1',
  };

  const enabledCfg = (extra: Record<string, unknown> = {}) => ({
    is_enabled: true,
    collection_url: 'https://momo.example/pay',
    api_key: 'k',
    ...extra,
  });

  it('returns not-configured when no gateway / collection_url', async () => {
    expect(await service.initiate(U, 'mtn', dto)).toEqual({
      success: false,
      status: 'failed',
      error_message: 'Gateway not configured',
    });
  });

  it('posts the request-to-pay + returns pending on success', async () => {
    gateways.get.mockResolvedValueOnce(enabledCfg({ subscription_key: 'sub' }));
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);
    const res = await service.initiate(U, 'mtn', dto);
    expect(res).toEqual({
      success: true,
      status: 'pending',
      transaction_id: 'tx-9',
    });
    expect(mockedAxios.post.mock.calls[0][0]).toBe('https://momo.example/pay');
    expect(
      (mockedAxios.post.mock.calls[0][2] as any).headers[
        'Ocp-Apim-Subscription-Key'
      ],
    ).toBe('sub');
  });

  // --- R5-09 regression: invoice anchor + pending payments row ---

  it('anchors the charge to the tenant-scoped invoice and persists a pending payments row keyed by the gateway reference', async () => {
    gateways.get.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);

    await service.initiate(U, 'airtel', dto);

    // invoice resolved tenant-scoped (id + tenant_id), never by bare id
    expect(prisma.invoices.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: INV, tenant_id: 'tenant-1' },
      }),
    );
    // pending payments row created, keyed by payment_reference = dto.reference
    // (the externalId the webhook reads back), amount/student derived server-side
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
    expect(prisma.payments.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: 'tenant-1',
        invoice_id: INV,
        student_id: 'student-9',
        amount: 100,
        payment_method: 'airtel',
        payment_reference: 'ref-1',
        receipt_number: 'ref-1',
        status: 'pending',
      }),
    );
  });

  it('rejects an overcharge beyond the invoice balance — no provider call, no payments row', async () => {
    gateways.get.mockResolvedValueOnce(enabledCfg());
    // balance is 800; a 5000 charge overcharges the invoice
    const res = await service.initiate(U, 'mtn', { ...dto, amount: 5000 });
    expect(res).toEqual({
      success: false,
      status: 'failed',
      error_message: 'Invalid amount',
    });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects a cross-tenant / unknown invoice — no provider call, no payments row', async () => {
    gateways.get.mockResolvedValueOnce(enabledCfg());
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    const res = await service.initiate(U, 'mtn', dto);
    expect(res.error_message).toBe('Invalid amount');
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects when the caller has no tenant', async () => {
    gateways.get.mockResolvedValueOnce(enabledCfg());
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    const res = await service.initiate(U, 'mtn', dto);
    expect(res).toEqual({
      success: false,
      status: 'failed',
      error_message: 'No tenant',
    });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('fails gracefully on a provider error', async () => {
    gateways.get.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockRejectedValueOnce(new Error('timeout'));
    const res = await service.initiate(U, 'airtel', dto);
    expect(res).toEqual({
      success: false,
      status: 'failed',
      error_message: 'timeout',
    });
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('omits the subscription header and falls back through the id chain', async () => {
    gateways.get.mockResolvedValueOnce(enabledCfg());
    // no transactionId, has reference → uses data.reference
    mockedAxios.post.mockResolvedValueOnce({
      data: { reference: 'prov-ref' },
    } as any);
    const res = await service.initiate(U, 'airtel', dto);
    expect(res.transaction_id).toBe('prov-ref');
    const headers = (mockedAxios.post.mock.calls[0][2] as any).headers;
    expect(headers).not.toHaveProperty('Ocp-Apim-Subscription-Key');
  });

  it('falls back to the request reference when the provider returns nothing', async () => {
    gateways.get.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({ data: {} } as any);
    const res = await service.initiate(U, 'mtn', dto);
    expect(res.transaction_id).toBe('ref-1');
  });

  it('uses a default error message when the thrown error has none', async () => {
    gateways.get.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockRejectedValueOnce('plain string');
    const res = await service.initiate(U, 'mtn', dto);
    expect(res.error_message).toBe('Initiation failed');
  });

  it('returns not-configured when the gateway is disabled', async () => {
    gateways.get.mockResolvedValueOnce({
      is_enabled: false,
      collection_url: 'https://momo.example/pay',
      api_key: 'k',
    });
    const res = await service.initiate(U, 'mtn', dto);
    expect(res.error_message).toBe('Gateway not configured');
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });
});
