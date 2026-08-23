import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import axios from 'axios';
import { FinanceMomoService } from './finance-momo.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const U = 'user-1';
const INV = '11111111-1111-1111-1111-111111111111';

describe('FinanceMomoService', () => {
  let service: FinanceMomoService;
  let gateways: { getForCharge: jest.Mock };
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenants: { findUnique: jest.Mock };
    invoices: { findFirst: jest.Mock };
    payments: { create: jest.Mock; findFirst: jest.Mock };
    idempotency_keys: {
      create: jest.Mock;
      updateMany: jest.Mock;
      deleteMany: jest.Mock;
    };
    user_roles: { findMany: jest.Mock };
    students: { findFirst: jest.Mock; findMany: jest.Mock };
    guardians: { findFirst: jest.Mock; findMany: jest.Mock };
  };

  beforeEach(async () => {
    // R7-02: the initiator MUST read the DECRYPTED config via getForCharge(),
    // not the redacted client-facing get() (which strips collection_url/api_key).
    gateways = { getForCharge: jest.fn().mockResolvedValue(null) };
    prisma = {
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
        }),
      },
      payments: {
        create: jest.fn().mockResolvedValue({ id: 'pay-1' }),
        // R77-02 idempotency dup-check; null => no in-flight pending row.
        findFirst: jest.fn().mockResolvedValue(null),
      },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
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
    currency: 'KES',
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
      transaction_id: 'tx-9',
      paymentId: 'pay-1',
    });
    expect(mockedAxios.post).toHaveBeenCalledWith(
      'https://momo.example/pay',
      {
        amount: 100,
        currency: 'KES',
        phone: '256772',
        externalId: 'ref-1',
        payerMessage: 'Fee payment',
      },
      {
        headers: {
          Authorization: 'Bearer k',
          'Ocp-Apim-Subscription-Key': 'sub',
        },
        timeout: 15000,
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
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-ugx' },
    } as any);

    await service.initiate(U, 'mtn', dto);

    expect(mockedAxios.post.mock.calls[0][1]).toEqual(
      expect.objectContaining({ amount: 100, currency: 'UGX' }),
    );
    expect(prisma.payments.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ amount: 100, currency: 'UGX' }),
    );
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

  it('anchors the charge to the tenant-scoped invoice and persists a pending payments row keyed by the gateway reference', async () => {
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
    // pending payments row created, keyed by payment_reference = dto.reference
    // (the externalId the webhook reads back), amount/student derived server-side
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
    expect(prisma.payments.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        tenant_id: 'tenant-1',
        invoice_id: INV,
        student_id: 'student-9',
        amount: 100,
        currency: 'KES',
        payment_method: 'airtel',
        payment_reference: 'ref-1',
        receipt_number: 'ref-1',
        status: 'pending',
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

  it('fails gracefully on a provider error (logs, no payments row)', async () => {
    const errSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockRejectedValueOnce(new Error('timeout'));
    const res = await service.initiate(U, 'airtel', dto);
    expect(res).toEqual({
      success: false,
      status: 'failed',
      error_message: 'Initiation failed',
    });
    // Phase-1 failure raised no charge — no pending row, but the outage is
    // logged (the old bare catch hid gateway outages on a money path).
    expect(prisma.payments.create).not.toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0][0]).toContain('request-to-pay failed');
    expect(errSpy.mock.calls[0][0]).not.toContain('timeout');
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });

  // R7-16 sibling: the dangerous case — the request-to-pay SUCCEEDS (it is now
  // live and can collect money) but the pending-payments INSERT throws. The old
  // single `try { ...post...persist... } catch { return failed }` swallowed this
  // into a recoverable-looking `failed` envelope, leaving an unreconcilable
  // orphan. The fix must SURFACE it (502 PAYMENT_GATEWAY_ERROR), not swallow.
  it('throws PAYMENT_GATEWAY_ERROR (does NOT swallow into a failed envelope) when the post-initiation pending row fails to persist', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);
    prisma.payments.create.mockRejectedValueOnce(new Error('db down'));

    await expect(service.initiate(U, 'mtn', dto)).rejects.toMatchObject({
      code: ErrorCode.PAYMENT_GATEWAY_ERROR,
      // 502 — the request-to-pay moved forward but we could not durably record
      // it. The orphaned externalId (reference) is carried in the details so an
      // operator can reconcile the now-live request against the missing row.
      response: { details: { reference: 'ref-1', invoiceId: INV } },
    });
  });

  it('throws a DomainException + logs the orphaned reference when the pending row fails to persist', async () => {
    const errSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);
    prisma.payments.create.mockRejectedValueOnce(new Error('db down'));

    await expect(service.initiate(U, 'airtel', dto)).rejects.toBeInstanceOf(
      DomainException,
    );
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0][0]).toContain('ref-1');
    expect(errSpy.mock.calls[0][0]).toContain('reconciliation');
    errSpy.mockRestore();
  });

  it('omits the subscription header and falls back through the id chain', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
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
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
    mockedAxios.post.mockResolvedValueOnce({ data: {} } as any);
    const res = await service.initiate(U, 'mtn', dto);
    expect(res.transaction_id).toBe('ref-1');
  });

  it('uses a default error message when the thrown error has none', async () => {
    gateways.getForCharge.mockResolvedValueOnce(enabledCfg());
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
});
