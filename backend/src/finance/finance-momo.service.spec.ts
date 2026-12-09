import { Agent } from 'node:https';
import { promises as dns } from 'node:dns';
import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import axios, { AxiosHeaders, type AxiosResponse } from 'axios';
import { FinanceMomoService } from './finance-momo.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceProviderGate } from './finance-provider-decision-gate.helper';
import { verifiedMerchantBindings } from './merchant-binding.spec-helper';
import {
  committedAidHeadroomTables,
  emptyObligationHeadroomTables,
} from '../common/testing/empty-obligation-headroom.spec-helper';

jest.mock('axios');
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));
const mockedAxios = axios as jest.Mocked<typeof axios>;
/** Feature-75 FR-014: every provider effect needs an admitting decision; this unit admits. */
const providerGate = { admit: async () => 'dec-provider-1' };

const U = 'user-1';
const INV = '11111111-1111-1111-1111-111111111111';
const MOMO_ACCOUNT = 'MOMO-ACC-0001';

describe('FinanceMomoService', () => {
  // INV-SEC-081: collection_url egress resolves DNS first; answer with a
  // public address so these specs exercise the provider contract offline.
  beforeEach(() => {
    jest
      .spyOn(dns, 'lookup')
      .mockResolvedValue([{ address: '93.184.216.34', family: 4 }] as never);
  });

  let service: FinanceMomoService;
  let gateways: { getForCharge: jest.Mock };
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenants: { findUnique: jest.Mock };
    invoices: { findFirst: jest.Mock };
    payments: {
      create: jest.Mock;
      findFirst: jest.Mock;
      updateMany: jest.Mock;
    };
    idempotency_keys: {
      create: jest.Mock;
      updateMany: jest.Mock;
      deleteMany: jest.Mock;
    };
    provider_payment_correlations: { create: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
    user_roles: { findMany: jest.Mock };
    students: { findFirst: jest.Mock; findMany: jest.Mock };
    guardians: { findFirst: jest.Mock; findMany: jest.Mock };
  } & ReturnType<typeof verifiedMerchantBindings>;

  beforeEach(async () => {
    // R7-02: the initiator MUST read the DECRYPTED config via getForCharge(),
    // not the redacted client-facing get() (which strips collection_url/api_key).
    gateways = { getForCharge: jest.fn().mockResolvedValue(null) };
    prisma = {
      ...emptyObligationHeadroomTables(),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      // payment_date is @db.Date; resolveTenantLocalDate reads the tenant tz.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      invoices: {
        // total 1000, paid 200 → outstanding balance 800
        findFirst: jest.fn().mockResolvedValue({
          student_id: 'student-9',
          total_amount: 1000,
          amount_paid: 200,
          currency: 'KES',
          status: 'partial',
          organization_id: 'school-1',
        }),
      },
      payments: {
        create: jest.fn().mockResolvedValue({ id: 'pay-1' }),
        // R77-02 idempotency dup-check; null => no in-flight pending row.
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      provider_payment_correlations: {
        create: jest.fn().mockResolvedValue({}),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          status: 'partial',
          total_amount: '1000.00',
          amount_paid: '200.00',
          organization_id: 'school-1',
        },
      ]),
      $transaction: jest.fn((work: (tx: unknown) => unknown) => work(prisma)),
      // R16-02: the cross-family guard derives roles from the DB and asserts the
      // caller is linked to the invoice's student. Default = a STAFF role (admin)
      // → validateParentChildAccess passes through, preserving legacy behaviour.
      user_roles: {
        findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      guardians: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      // FR-014: the invoice's school leaf has one verified merchant per rail.
      ...verifiedMerchantBindings({
        tenantId: 'tenant-1',
        organizationId: 'school-1',
        bindings: [
          { gateway: 'mtn', environment: 'sandbox', accountRef: MOMO_ACCOUNT },
          {
            gateway: 'airtel',
            environment: 'sandbox',
            accountRef: MOMO_ACCOUNT,
          },
        ],
      }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceMomoService,
        { provide: FinanceGatewaySettingsService, useValue: gateways },
        { provide: PrismaService, useValue: prisma },
        { provide: FinanceProviderGate, useValue: providerGate },
      ],
    }).compile();
    service = module.get(FinanceMomoService);
  });

  afterEach(() => jest.clearAllMocks());

  const dto: Parameters<FinanceMomoService['initiate']>[2] = {
    invoiceId: INV,
    phone: '256772',
    amount: '100.00',
    reference: 'ref-1',
  };

  const enabledCfg = (extra: Record<string, unknown> = {}) => ({
    is_enabled: true,
    collection_url: 'https://momo.example/pay',
    api_key: 'k',
    currency: 'KES',
    merchant_environment: 'sandbox',
    merchant_account_ref: MOMO_ACCOUNT,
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
    gateways.getForCharge.mockResolvedValueOnce(
      enabledCfg({ subscription_key: 'sub', currency: ' kes ' }),
    );
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);
    const res = await service.initiate(U, 'mtn', dto);
    // paymentId echoes the created pending row id so the portal MTN/Airtel
    // status pages can poll GET /payments/:id (dead before this was returned).
    expect(res).toEqual({
      success: true,
      status: 'pending',
      transaction_id: expect.any(String),
      paymentId: 'pay-1',
    });
    const serverReference =
      prisma.payments.create.mock.calls[0][0].data.payment_reference;
    expect(serverReference).not.toBe(dto.reference);
    expect(res.transaction_id).toBe(serverReference);
    expect(prisma.payments.create.mock.calls[0][0].data).toMatchObject({
      organization_id: 'school-1',
    });
    expect(mockedAxios.post).toHaveBeenCalledWith(
      'https://momo.example/pay',
      {
        amount: '100.00',
        currency: 'KES',
        phone: '256772',
        externalId: serverReference,
        payerMessage: 'Fee payment',
      },
      {
        headers: {
          Authorization: 'Bearer k',
          'Ocp-Apim-Subscription-Key': 'sub',
        },
        timeout: 15000,
        signal: expect.any(AbortSignal),
        maxRedirects: 0,
        proxy: false,
        httpsAgent: expect.any(Agent),
      },
    );
    expect(prisma.idempotency_keys.deleteMany).not.toHaveBeenCalled();
  });

  it('rejects a provider settlement currency that differs from the invoice', async () => {
    gateways.getForCharge.mockResolvedValueOnce(
      enabledCfg({ currency: 'UGX' }),
    );

    const result = await service.initiate(U, 'mtn', dto);

    expect(result).toEqual({
      success: false,
      status: 'failed',
      error_message:
        'Gateway settlement currency is missing or does not match invoice currency',
    });
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects a missing provider settlement currency instead of inferring one', async () => {
    gateways.getForCharge.mockResolvedValueOnce(
      enabledCfg({ currency: undefined }),
    );

    const result = await service.initiate(U, 'airtel', dto);

    expect(result).toEqual({
      success: false,
      status: 'failed',
      error_message:
        'Gateway settlement currency is missing or does not match invoice currency',
    });
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('uses the same normalized non-KES currency for the provider and pending row', async () => {
    gateways.getForCharge.mockResolvedValueOnce(
      enabledCfg({ currency: 'ugx' }),
    );
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 'student-9',
      total_amount: 1000,
      amount_paid: 200,
      currency: 'UGX',
      status: 'partial',
      organization_id: 'school-1',
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-ugx' },
    } as any);

    await service.initiate(U, 'mtn', dto);

    expect(mockedAxios.post.mock.calls[0][1]).toEqual(
      expect.objectContaining({ amount: '100.00', currency: 'UGX' }),
    );
    expect(prisma.payments.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ amount: '100.00', currency: 'UGX' }),
    );
  });

  it.each([
    ['airtel', 'KES'],
    ['mtn', 'UGX'],
    ['mtn', 'XOF'],
    ['mtn', 'XAF'],
    ['mtn', 'RWF'],
  ] as const)(
    'rejects fractional %s %s before reservation or provider contact',
    async (gateway, currency) => {
      gateways.getForCharge.mockResolvedValueOnce(enabledCfg({ currency }));
      prisma.invoices.findFirst.mockResolvedValueOnce({
        student_id: 'student-9',
        total_amount: '1000.00',
        amount_paid: '200.00',
        organization_id: 'school-1',
        currency,
        status: 'partial',
      });

      const result = await service.initiate(U, gateway, {
        ...dto,
        amount: '100.50',
      });

      expect(result).toMatchObject({
        success: false,
        status: 'failed',
        error_message: expect.stringContaining('whole currency units'),
      });
      expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
      expect(mockedAxios.post).not.toHaveBeenCalled();
      expect(prisma.payments.create).not.toHaveBeenCalled();
    },
  );

  it('preserves fractional amounts on a compatible configured rail', async () => {
    gateways.getForCharge.mockResolvedValueOnce(
      enabledCfg({ currency: 'USD' }),
    );
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 'student-9',
      total_amount: '1000.00',
      amount_paid: '200.00',
      currency: 'USD',
      status: 'partial',
      organization_id: 'school-1',
    });
    mockedAxios.post.mockResolvedValueOnce({ data: { transactionId: 'usd' } });

    const result = await service.initiate(U, 'airtel', {
      ...dto,
      amount: '100.50',
    });

    expect(result.success).toBe(true);
    expect(mockedAxios.post.mock.calls[0][1]).toEqual(
      expect.objectContaining({ amount: '100.50', currency: 'USD' }),
    );
  });

  it('preserves an exact positive sub-unit amount on compatible MTN currency', async () => {
    gateways.getForCharge.mockResolvedValueOnce(
      enabledCfg({ currency: 'GHS' }),
    );
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 'student-9',
      total_amount: '0.50',
      amount_paid: '0.00',
      currency: 'GHS',
      status: 'pending',
      organization_id: 'school-1',
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'ghs-subunit' },
    });

    await expect(
      service.initiate(U, 'mtn', { ...dto, amount: '0.50' }),
    ).resolves.toMatchObject({ success: true, status: 'pending' });
    expect(mockedAxios.post.mock.calls[0][1]).toEqual(
      expect.objectContaining({ amount: '0.50', currency: 'GHS' }),
    );
    expect(prisma.payments.create.mock.calls[0][0].data.amount).toBe('0.50');
  });

  it('does not request-to-pay when another gateway holds the invoice reservation', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    prisma.idempotency_keys.create.mockRejectedValueOnce({ code: 'P2002' });

    const res = await service.initiate(U, 'mtn', dto);

    expect(res).toEqual({
      success: false,
      status: 'failed',
      error_message: 'Payment already pending for invoice',
    });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('R77-02: short-circuits a double-click to the in-flight pending row and echoes its id as paymentId (no 2nd request-to-pay / row)', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    // A recent still-pending row for this (tenant, invoice, amount, gateway).
    prisma.payments.findFirst.mockResolvedValueOnce({
      id: 'pay-existing',
      payment_reference: 'ref-existing',
      currency: 'KES',
    });
    const res = await service.initiate(U, 'mtn', dto);
    // paymentId must carry the existing row id so the portal keeps polling the
    // ORIGINAL request-to-pay instead of losing track of a dead paymentId.
    expect(res).toEqual({
      success: true,
      status: 'pending',
      transaction_id: 'ref-existing',
      paymentId: 'pay-existing',
    });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('fails closed when a duplicate pending row has a different currency', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    prisma.payments.findFirst.mockResolvedValueOnce({
      id: 'pay-wrong-currency',
      payment_reference: 'ref-existing',
      currency: 'UGX',
    });

    const res = await service.initiate(U, 'mtn', dto);

    expect(res).toEqual({
      success: false,
      status: 'failed',
      error_message:
        'Gateway settlement currency is missing or does not match invoice currency',
    });
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('R7-02: reads collection_url/api_key from the DECRYPTED getForCharge() config (not the redacted get())', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);
    const res = await service.initiate(U, 'mtn', dto);
    // With the redacted get() (no collection_url) this would short-circuit to
    // 'Gateway not configured'; it only succeeds because getForCharge() decrypts.
    expect(res.success).toBe(true);
    expect((gateways as any).get).toBeUndefined();
    expect(gateways.getForCharge).toHaveBeenCalledWith(U, 'mtn');
    expect(mockedAxios.post.mock.calls[0][0]).toBe('https://momo.example/pay');
    const headers = (mockedAxios.post.mock.calls[0][2] as any).headers;
    expect(headers.Authorization).toBe('Bearer k');
  });

  // --- R5-09 regression: invoice anchor + pending payments row ---

  it('anchors the charge and reserves a server-owned provider row before dispatch', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);

    await service.initiate(U, 'airtel', dto);

    // invoice resolved tenant-scoped (id + tenant_id), never by bare id
    expect(prisma.invoices.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: INV, tenant_id: 'tenant-1', deleted_at: null },
      }),
    );
    const providerReference =
      prisma.payments.create.mock.calls[0][0].data.payment_reference;
    expect(providerReference).not.toBe(dto.reference);
    expect(mockedAxios.post.mock.calls[0][1]).toEqual(
      expect.objectContaining({ externalId: providerReference }),
    );
    expect(prisma.payments.create.mock.invocationCallOrder[0]).toBeLessThan(
      mockedAxios.post.mock.invocationCallOrder[0],
    );
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
    expect(prisma.payments.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: 'tenant-1',
        invoice_id: INV,
        student_id: 'student-9',
        amount: '100.00',
        currency: 'KES',
        payment_method: 'airtel',
        payment_reference: providerReference,
        receipt_number: providerReference,
        processed_by: U,
        phone_number: dto.phone,
        status: 'pending',
        metadata: expect.objectContaining({
          initiated_by_user_id: U,
          reservation_token: expect.any(String),
        }),
      }),
    );
  });

  it('writes the tenant-LOCAL calendar date into payment_date (@db.Date), not the UTC-truncated new Date()', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);
    // EAT (UTC+3) at 23:30 UTC -> 02:30 local next day. payment_date is
    // @db.Date; new Date() would truncate to the UTC day (2026-06-15) instead
    // of the tenant-local day (2026-06-16).
    jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));
    await service.initiate(U, 'airtel', dto);
    jest.useRealTimers();
    expect(prisma.payments.create.mock.calls[0][0].data).toMatchObject({
      payment_date: new Date('2026-06-16T00:00:00.000Z'),
    });
  });

  it('rejects an overcharge beyond the invoice balance — no provider call, no payments row', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    // balance is 800; a 5000 charge overcharges the invoice
    const res = await service.initiate(U, 'mtn', { ...dto, amount: '5000.00' });
    expect(res).toEqual({
      success: false,
      status: 'failed',
      error_message: 'Invalid amount',
    });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects a cross-tenant / unknown invoice — no provider call, no payments row', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    const res = await service.initiate(U, 'mtn', dto);
    expect(res.error_message).toBe('Invalid amount');
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects when the caller has no tenant', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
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

  it('retires the pre-provider pending row after a definite provider rejection', async () => {
    const errSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    prisma.payments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'pay-1', metadata: {} });
    mockedAxios.post.mockRejectedValueOnce(new Error('timeout'));
    const res = await service.initiate(U, 'airtel', dto);
    expect(res).toEqual({
      success: false,
      status: 'failed',
      error_message: 'Initiation failed',
    });
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
    expect(prisma.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'pay-1',
          tenant_id: 'tenant-1',
          payment_method: 'airtel',
          status: 'pending',
        }),
        data: { status: 'failed' },
      }),
    );
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0][0]).toContain('request-to-pay failed');
    expect(errSpy.mock.calls[0][0]).not.toContain('timeout');
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });

  it('fails before provider dispatch when the durable pending row cannot be reserved', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    prisma.payments.create.mockRejectedValueOnce(new Error('db down'));

    await expect(service.initiate(U, 'mtn', dto)).rejects.toMatchObject({
      code: ErrorCode.PAYMENT_GATEWAY_ERROR,
      response: { details: { invoiceId: INV } },
    });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
  });

  it('surfaces a typed error without claiming an external effect on reservation failure', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    prisma.payments.create.mockRejectedValueOnce(new Error('db down'));

    await expect(service.initiate(U, 'airtel', dto)).rejects.toBeInstanceOf(
      DomainException,
    );
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('omits the subscription header and falls back through the id chain', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({
      data: { reference: 'prov-ref' },
    } as any);
    const res = await service.initiate(U, 'airtel', dto);
    expect(res.transaction_id).toBe(
      prisma.payments.create.mock.calls[0][0].data.payment_reference,
    );
    expect(res.transaction_id).not.toBe('prov-ref');
    const headers = (mockedAxios.post.mock.calls[0][2] as any).headers;
    expect(headers).not.toHaveProperty('Ocp-Apim-Subscription-Key');
  });

  it('returns the server reference when the provider response has no identifier', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({ data: {} } as any);
    const res = await service.initiate(U, 'mtn', dto);
    expect(res.transaction_id).toBe(
      prisma.payments.create.mock.calls[0][0].data.payment_reference,
    );
    expect(res.transaction_id).not.toBe(dto.reference);
  });

  it('uses a default error message when the thrown error has none', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    prisma.payments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'pay-1', metadata: {} });
    mockedAxios.post.mockRejectedValueOnce('plain string');
    const res = await service.initiate(U, 'mtn', dto);
    expect(res.error_message).toBe('Initiation failed');
  });

  it('returns not-configured when the gateway is disabled', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      is_enabled: false,
      collection_url: 'https://momo.example/pay',
      api_key: 'k',
    });
    const res = await service.initiate(U, 'mtn', dto);
    expect(res.error_message).toBe('Gateway not configured');
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  // --- R16-02 regression: cross-family payment-authorization (IDOR) ---

  it('R16-02: a PARENT-only caller NOT linked to the invoice student is rejected (403) — no provider call, no payments row', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    // Caller is a parent (end-user), and is NOT linked to student-9: not their
    // own student row and no guardian link → validateParentChildAccess throws.
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce(null);

    await expect(service.initiate(U, 'mtn', dto)).rejects.toThrow(
      /your own children/i,
    );
    // The cross-tenant invoice existed (resolveChargeContext returned a ctx) but
    // the family guard blocked the charge BEFORE any request-to-pay or row.
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('checks foreign-family authority before revealing an over-balance amount', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.initiate(U, 'mtn', { ...dto, amount: '5000.00' }),
    ).rejects.toThrow(/your own children/i);
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('R16-02: a PARENT linked to the invoice student (guardian) is allowed to initiate', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce({ id: 'guardian-1' });
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);

    const res = await service.initiate(U, 'mtn', dto);
    expect(res.success).toBe(true);
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
  });

  // B65 sweep (INV-MONEY-043): 80.00 aid on a 100.00 obligation leaves 20.00.
  describe('aid-aware chargeable balance (MoMo)', () => {
    beforeEach(() => {
      Object.assign(prisma, committedAidHeadroomTables('KES', 8000n));
      prisma.invoices.findFirst.mockResolvedValue({
        student_id: 's-1',
        total_amount: '100.00',
        amount_paid: '0.00',
        currency: 'KES',
        status: 'pending',
        organization_id: 'school-1',
      });
      gateways.getForCharge.mockResolvedValue(
        enabledCfg({ subscription_key: 'sub' }),
      );
    });

    it('refuses a 100 request-to-pay after 80.00 aid: no provider call, no pending row', async () => {
      const res = await service.initiate(U, 'mtn', {
        ...dto,
        amount: '100.00',
      });
      expect(res.success).toBe(false);
      expect(mockedAxios.post).not.toHaveBeenCalled();
      expect(prisma.payments.create).not.toHaveBeenCalled();
    });

    it('still allows the remaining 20', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { transactionId: 'tx-aid' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: { headers: new AxiosHeaders() },
      } satisfies AxiosResponse<{ transactionId: string }>);
      const res = await service.initiate(U, 'mtn', { ...dto, amount: '20.00' });
      expect(res.success).toBe(true);
    });
  });
});
