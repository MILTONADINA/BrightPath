import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import axios from 'axios';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceGatewayPaymentsService', () => {
  let service: FinanceGatewayPaymentsService;
  let prisma: any;
  let gateways: { getForCharge: jest.Mock };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      // payment_date is @db.Date; resolveTenantLocalDate reads the tenant tz.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 's-1',
          total_amount: 1000,
          amount_paid: 0,
          currency: 'KES',
          status: 'pending',
        }),
      },
      payments: {
        create: jest.fn().mockResolvedValue({ id: 'pay-1' }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // R7-26: mpesaStatus derives the caller's roles + accessible students to
      // family-scope the read. Default = a STAFF role (admin) → no student
      // restriction, so the legacy tenant-only behaviour is preserved.
      user_roles: {
        findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
      },
      students: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      guardians: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    // R7-02: the initiator MUST read the DECRYPTED config via getForCharge(),
    // not the redacted client-facing get() (which strips consumer_secret/passkey).
    gateways = { getForCharge: jest.fn().mockResolvedValue(null) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceGatewayPaymentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: FinanceGatewaySettingsService, useValue: gateways },
      ],
    }).compile();
    service = module.get(FinanceGatewayPaymentsService);
  });

  afterEach(() => jest.clearAllMocks());

  const mpesaCfg = {
    consumer_key: 'ck',
    consumer_secret: 'cs',
    business_shortcode: '174379',
    passkey: 'pk',
    is_sandbox: true,
    is_enabled: true,
  };

  it('initiateMpesa returns failed when not configured', async () => {
    expect(
      await service.initiateMpesa(
        U,
        { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
        1_700_000_000_000,
      ),
    ).toEqual({ paymentId: '', checkoutRequestId: '', status: 'failed' });
  });

  it('initiateMpesa runs the STK push + records a pending payment', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'tok' },
    } as any);
    mockedAxios.post.mockResolvedValueOnce({
      data: { CheckoutRequestID: 'ws_CO_123' },
    } as any);
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    expect(res).toEqual({
      paymentId: 'pay-1',
      checkoutRequestId: 'ws_CO_123',
      status: 'pending',
    });
    // STK push body carries the base64 password + shortcode
    const body = mockedAxios.post.mock.calls[0][1] as any;
    expect(body.BusinessShortCode).toBe('174379');
    expect(typeof body.Password).toBe('string');
    expect(prisma.payments.create).toHaveBeenCalled();
    // Keep the short reservation after success so another gateway cannot race
    // the now-live STK prompt before its pending row is observed.
    expect(prisma.idempotency_keys.deleteMany).not.toHaveBeenCalled();
  });

  it('serializes concurrent initiations for one invoice before contacting M-Pesa', async () => {
    gateways.getForCharge.mockResolvedValue(mpesaCfg);
    mockedAxios.get.mockResolvedValue({
      data: { access_token: 'tok' },
    } as any);
    mockedAxios.post.mockResolvedValueOnce({
      data: { CheckoutRequestID: 'ws_CO_first' },
    } as any);
    prisma.payments.create.mockResolvedValueOnce({ id: 'pay-first' });
    let reservationHeld = false;
    prisma.idempotency_keys.create.mockImplementation(async () => {
      if (reservationHeld) throw { code: 'P2002' };
      reservationHeld = true;
      return {};
    });

    // Make both natural-key dedupe checks finish together. Without the atomic
    // reservation that follows this read, both requests reach the provider
    // before either pending row exists — exactly the production TOCTOU race.
    const readers: Array<(value: null) => void> = [];
    prisma.payments.findFirst.mockImplementation((query: any) => {
      // The expired-reservation safety read is a separate, unbounded pending
      // lookup. It must not join the two deliberately synchronized replay
      // reads below or this test harness itself deadlocks.
      if (!query.where.created_at) return Promise.resolve(null);
      return new Promise<null>((resolve) => {
        readers.push(resolve);
        if (readers.length === 2) readers.forEach((done) => done(null));
      });
    });

    await Promise.all([
      service.initiateMpesa(
        U,
        { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
        1_700_000_000_000,
      ),
      service.initiateMpesa(
        U,
        { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
        1_700_000_000_000,
      ),
    ]);

    // Only the reservation winner may raise a live STK prompt. Counting the
    // provider call (not just rows/read queries) proves the double-charge path.
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
  });

  it('initiateMpesa rejects a fractional amount below the invoice balance', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);

    const result = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 250.5 },
      1_700_000_000_000,
    );

    // M-Pesa collects whole shillings. Rounding here would charge and credit
    // more than the amount the payer approved.
    expect(result.status).toBe('failed');
    expect(mockedAxios.get).not.toHaveBeenCalled();
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects an exact fractional invoice balance before raising an STK prompt', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 's-1',
      total_amount: 100.5,
      amount_paid: 0,
      currency: 'KES',
      status: 'pending',
    });

    const result = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100.5 },
      1_700_000_000_000,
    );

    expect(result.status).toBe('failed');
    expect(mockedAxios.get).not.toHaveBeenCalled();
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects a non-KES invoice before reserving or contacting Daraja', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 's-1',
      total_amount: 10_000,
      amount_paid: 0,
      currency: 'NGN',
      status: 'pending',
    });

    const result = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-ngn', phoneNumber: '254700', amount: 10_000 },
      1_700_000_000_000,
    );

    expect(result.status).toBe('failed');
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
    expect(mockedAxios.get).not.toHaveBeenCalled();
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('initiateMpesa writes the tenant-LOCAL calendar date into payment_date (@db.Date), not the UTC-truncated new Date()', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'tok' },
    } as any);
    mockedAxios.post.mockResolvedValueOnce({
      data: { CheckoutRequestID: 'ws_CO_789' },
    } as any);
    // EAT (UTC+3) at 23:30 UTC -> 02:30 local next day. payment_date is
    // @db.Date; new Date() would truncate to the UTC day (2026-06-15) instead
    // of the tenant-local day (2026-06-16).
    jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));
    await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    jest.useRealTimers();
    const stored = prisma.payments.create.mock.calls[0][0].data;
    expect(stored.payment_date).toEqual(new Date('2026-06-16T00:00:00.000Z'));
  });

  it('initiateMpesa fails gracefully on a gateway error (logs, no payments row)', async () => {
    const errSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    mockedAxios.get.mockRejectedValueOnce(new Error('network'));
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    expect(res.status).toBe('failed');
    // Phase-1 failure moved no money — no pending row is written, but the
    // outage is logged (the old bare `catch {}` hid it from operators).
    expect(prisma.payments.create).not.toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0][0]).toContain('STK push failed');
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });

  // R7-16 sibling: the dangerous case — the STK prompt SUCCEEDS (it is now live
  // and can collect money) but the pending-payments INSERT throws. The old
  // single `try { ...post...persist... } catch { return failed }` swallowed this
  // into a recoverable-looking `failed`, leaving an unreconcilable orphan. The
  // fix must SURFACE the failure (502 PAYMENT_GATEWAY_ERROR) so it is reconcilable.
  it('initiateMpesa throws PAYMENT_GATEWAY_ERROR (does NOT swallow into failed) when the post-STK pending row fails to persist', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'tok' },
    } as any);
    mockedAxios.post.mockResolvedValueOnce({
      data: { CheckoutRequestID: 'ws_CO_orphan' },
    } as any);
    prisma.payments.create.mockRejectedValueOnce(new Error('db down'));

    await expect(
      service.initiateMpesa(
        U,
        { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
        1_700_000_000_000,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PAYMENT_GATEWAY_ERROR,
      // 502 — the gateway moved forward but we could not durably record it. The
      // orphaned CheckoutRequestID is carried in the details so an operator can
      // reconcile the now-live STK prompt against the missing payments row.
      response: {
        details: { checkoutRequestId: 'ws_CO_orphan', invoiceId: 'inv-1' },
      },
    });
  });

  it('initiateMpesa throws a DomainException + logs the orphaned reference when the pending row fails to persist', async () => {
    const errSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'tok' },
    } as any);
    mockedAxios.post.mockResolvedValueOnce({
      data: { CheckoutRequestID: 'ws_CO_orphan' },
    } as any);
    prisma.payments.create.mockRejectedValueOnce(new Error('db down'));

    await expect(
      service.initiateMpesa(
        U,
        { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
        1_700_000_000_000,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0][0]).toContain('ws_CO_orphan');
    expect(errSpy.mock.calls[0][0]).toContain('reconciliation');
    errSpy.mockRestore();
  });

  it('initiateMpesa uses the production base + reference fallback', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      ...mpesaCfg,
      is_sandbox: false,
    });
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'tok' },
    } as any);
    // STK response without a CheckoutRequestID → '' then mpesa-<ts> reference
    mockedAxios.post.mockResolvedValueOnce({ data: {} } as any);
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    expect(res.status).toBe('pending');
    expect(res.checkoutRequestId).toBe('');
    // production host used for the token request
    expect(mockedAxios.get.mock.calls[0][0]).toContain('api.safaricom.co.ke');
  });

  it('initiateMpesa rejects an amount over the invoice balance (no charge)', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 's-1',
      total_amount: 100,
      amount_paid: 80,
      currency: 'KES',
      status: 'partial',
    });
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 500 },
      1_700_000_000_000,
    );
    expect(res.status).toBe('failed');
    expect(mockedAxios.get).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('initiateMpesa returns failed when the invoice is not in the tenant', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-x', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    expect(res.status).toBe('failed');
    expect(mockedAxios.get).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  // R16-02: cross-family payment-authorization (IDOR). A PARENT-only caller who
  // is not linked to the invoice's student must be blocked BEFORE the STK push,
  // not merely tenant-scoped — otherwise a parent could charge/probe another
  // family's same-tenant invoice. Staff (default admin role) pass through, so
  // the other initiateMpesa tests above keep working unchanged.
  it('initiateMpesa rejects a PARENT-only caller not linked to the invoice student (403) — no STK push, no payments row', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.initiateMpesa(
        U,
        { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
        1_700_000_000_000,
      ),
    ).rejects.toThrow(/your own children/i);
    expect(mockedAxios.get).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('initiateMpesa allows a PARENT linked to the invoice student (guardian) — runs the STK push', async () => {
    gateways.getForCharge.mockResolvedValueOnce(mpesaCfg);
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce({ id: 'g-1' });
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'tok' },
    } as any);
    mockedAxios.post.mockResolvedValueOnce({
      data: { CheckoutRequestID: 'ws_CO_ok' },
    } as any);
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    expect(res.status).toBe('pending');
    expect(prisma.payments.create).toHaveBeenCalled();
  });

  it('initiateMpesa returns failed when the gateway is disabled', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      ...mpesaCfg,
      is_enabled: false,
    });
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    expect(res.status).toBe('failed');
    expect(mockedAxios.get).not.toHaveBeenCalled();
  });

  describe('mpesaStatus', () => {
    it('matches by checkout id in payment_reference OR receipt_number (tenant-scoped)', async () => {
      // payment_reference holds the CheckoutRequestID for the row's lifetime;
      // the receipt_number arm covers legacy rows settled by the old webhook,
      // which swapped the receipt into payment_reference (PR #161 P2) — so
      // polling by checkout id keeps working after the payment completes.
      prisma.payments.findFirst.mockResolvedValueOnce({
        id: 'pay-9',
        status: 'completed',
        receipt_number: 'RCP1',
        metadata: null,
      });
      const res = await service.mpesaStatus('u-1', 'ws_CO_123');
      expect(res.status).toBe('completed');
      expect(prisma.payments.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: T,
            OR: [
              { payment_reference: 'ws_CO_123' },
              { receipt_number: 'ws_CO_123' },
            ],
          },
        }),
      );
    });

    it('throws when no tenant resolves', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(service.mpesaStatus('u-1', 'x')).rejects.toThrow();
    });

    it('throws when the payment is not found', async () => {
      prisma.payments.findFirst.mockResolvedValueOnce(null);
      await expect(service.mpesaStatus('u-1', 'missing')).rejects.toThrow();
    });

    // R7-26: a PARENT-only caller must be constrained to their own/child
    // students. Without the fix the query is tenant-only and a parent could
    // read another family's payment status/receipt/metadata by guessing the
    // CheckoutRequestID.
    it('family-scopes the read for a PARENT-only caller (forwarded roles)', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
      prisma.students.findMany.mockResolvedValueOnce([{ id: 's-own' }]);
      prisma.guardians.findMany.mockResolvedValueOnce([
        { student_guardians: [{ student_id: 's-child' }] },
      ]);
      prisma.payments.findFirst.mockResolvedValueOnce({
        id: 'pay-9',
        status: 'pending',
        receipt_number: null,
        metadata: null,
        student_id: 's-own',
        organization_id: null,
      });
      await service.mpesaStatus('parent-1', 'ws_CO_123', ['parent']);
      expect(prisma.user_roles.findMany).toHaveBeenCalled();
    });

    it('derives roles from the DB when none are forwarded (parent → scoped)', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
      prisma.students.findMany.mockResolvedValueOnce([{ id: 's-own' }]);
      prisma.guardians.findMany.mockResolvedValueOnce([]);
      prisma.payments.findFirst.mockResolvedValueOnce({
        id: 'pay-9',
        status: 'pending',
        receipt_number: null,
        metadata: null,
        student_id: 's-own',
        organization_id: null,
      });
      await service.mpesaStatus('parent-1', 'ws_CO_123');
      expect(prisma.user_roles.findMany).toHaveBeenCalled();
    });

    it('fails closed for a PARENT-only caller who owns no students', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
      prisma.students.findMany.mockResolvedValueOnce([]);
      prisma.guardians.findMany.mockResolvedValueOnce([]);
      prisma.payments.findFirst.mockResolvedValueOnce({
        id: 'pay-9',
        status: 'pending',
        receipt_number: null,
        metadata: null,
        student_id: 'foreign-student',
        organization_id: null,
      });
      await expect(
        service.mpesaStatus('parent-1', 'ws_CO_123'),
      ).rejects.toThrow();
      expect(prisma.payments.findFirst).toHaveBeenCalled();
    });

    it('leaves the read tenant-wide for a STAFF caller (no student filter)', async () => {
      prisma.payments.findFirst.mockResolvedValueOnce({
        id: 'pay-9',
        status: 'completed',
        receipt_number: 'RCP1',
        metadata: null,
        student_id: 's-any',
        organization_id: null,
      });
      await service.mpesaStatus('admin-1', 'ws_CO_123', ['admin']);
      expect(prisma.user_roles.findMany).toHaveBeenCalled();
    });
  });
});
