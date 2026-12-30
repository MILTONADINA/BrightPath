import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import axios, { AxiosHeaders, type AxiosResponse } from 'axios';
import { FinanceGatewayStripeService } from './finance-gateway-stripe.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceProviderGate } from './finance-provider-decision-gate.helper';
import {
  committedAidHeadroomTables,
  emptyObligationHeadroomTables,
} from '../common/testing/empty-obligation-headroom.spec-helper';

jest.mock('axios');
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));
const mockedAxios = axios as jest.Mocked<typeof axios>;
/** Feature-75 FR-014: every provider effect needs an admitting decision; this unit admits. */
const providerGate = { admit: async () => 'dec-provider-1' };

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceGatewayStripeService', () => {
  let service: FinanceGatewayStripeService;
  let prisma: any;
  let gateways: { getForCharge: jest.Mock };

  beforeEach(async () => {
    prisma = {
      ...emptyObligationHeadroomTables(),
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 's-1',
          total_amount: 1000,
          amount_paid: 0,
          currency: 'KES',
          status: 'pending',
          organization_id: 'school-1',
        }),
      },
      payments: {
        create: jest.fn().mockResolvedValue({ id: 'pay-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        // R77-02 idempotency dup-check; null => no in-flight pending row.
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockImplementation(({ data }: any) =>
          Promise.resolve({
            count: data?.response?.requestState === 'indeterminate' ? 1 : 0,
          }),
        ),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // payment_date is @db.Date; resolveTenantLocalDate reads the tenant tz.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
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
      $queryRaw: jest.fn().mockResolvedValue([
        {
          status: 'pending',
          total_amount: '999999999999.00',
          amount_paid: '0.00',
          organization_id: 'school-1',
        },
      ]),
      $transaction: jest.fn((work: (tx: unknown) => unknown) => work(prisma)),
    };
    // R7-02: the initiator MUST read the DECRYPTED config via getForCharge(),
    // not the redacted client-facing get() (which strips secret_key et al.).
    gateways = { getForCharge: jest.fn().mockResolvedValue(null) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceGatewayStripeService,
        { provide: PrismaService, useValue: prisma },
        { provide: FinanceGatewaySettingsService, useValue: gateways },
        { provide: FinanceProviderGate, useValue: providerGate },
      ],
    }).compile();
    service = module.get(FinanceGatewayStripeService);
  });

  afterEach(() => jest.clearAllMocks());

  it('charges in the invoice currency (NOT hardcoded usd) on success', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_123', id: 'pi_123' },
    } as any);
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(res).toEqual({
      clientSecret: 'cs_123',
      paymentIntentId: 'pi_123',
      publishableKey: 'pk_test_tenant',
      paymentId: 'pay-1',
      currency: 'KES',
    });
    const body = mockedAxios.post.mock.calls[0][1] as string;
    expect(body).toContain('amount=5000'); // cents
    expect(body).toContain('currency=kes'); // from the invoice, not usd
    expect(body).not.toContain('currency=usd');
    // R4-03: the Stripe metadata invoice key the webhook reconciles on is
    // snake_case (metadata.invoice_id), NOT camelCase, or the invoice-paid
    // update silently no-ops.
    expect(decodeURIComponent(body)).toContain('metadata[invoice_id]=inv-1');
    expect(body).not.toContain('invoiceId');
    expect(prisma.payments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ organization_id: 'school-1' }),
      }),
    );
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
  });

  it('creates an exact positive sub-unit intent when the currency represents it', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 's-subunit',
      total_amount: '0.50',
      amount_paid: '0.00',
      currency: 'KES',
      status: 'pending',
      organization_id: 'school-1',
    });
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_subunit', id: 'pi_subunit' },
    } as any);

    await expect(
      service.createStripeIntent(U, {
        invoiceId: 'inv-subunit',
        amount: '0.50',
      }),
    ).resolves.toMatchObject({ paymentIntentId: 'pi_subunit' });
    expect(
      new URLSearchParams(mockedAxios.post.mock.calls[0][1] as string).get(
        'amount',
      ),
    ).toBe('50');
    expect(prisma.payments.create.mock.calls[0][0].data.amount).toBe('0.5');
  });

  it('binds the configured live mode to the pending payment', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk_live_tenant',
      publishable_key: 'pk_live_tenant',
      is_enabled: true,
      is_test_mode: false,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_live', id: 'pi_live' },
    } as any);

    await service.createStripeIntent(U, {
      invoiceId: 'inv-live',
      amount: '50.00',
    });

    expect(prisma.payments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          payment_reference: 'pi_live',
          metadata: { stripe_livemode: true },
        }),
      }),
    );
  });

  it('persists the authoritative invoice currency on the pending Stripe row', async () => {
    prisma.invoices.findFirst.mockResolvedValue({
      student_id: 's-1',
      total_amount: 1000,
      amount_paid: 0,
      organization_id: 'school-1',
      currency: 'UGX',
      status: 'pending',
    });
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_ugx', id: 'pi_ugx' },
    } as any);

    await service.createStripeIntent(
      U,
      { invoiceId: 'inv-ugx', amount: '100.00' },
      ['admin'],
    );

    expect(prisma.payments.create.mock.calls[0][0].data.currency).toBe('UGX');
  });

  /**
   * The card-confirmation UI (apps/portal StripeCardForm) printed a "KES"
   * literal on the amount and the pay button, because this response carried no
   * unit for it to use. A Ugandan parent was asked to confirm "Pay 250,000 KES"
   * for a UGX charge. The unit is not the client's to guess — it comes from the
   * invoice, here.
   */
  it('returns the invoice currency so the confirmation UI can label the charge', async () => {
    prisma.invoices.findFirst.mockResolvedValue({
      student_id: 's-1',
      total_amount: 1000,
      amount_paid: 0,
      organization_id: 'school-1',
      currency: 'UGX',
      status: 'pending',
    });
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_ugx', id: 'pi_ugx' },
    } as any);

    const res = await service.createStripeIntent(
      U,
      { invoiceId: 'inv-ugx', amount: '100.00' },
      ['admin'],
    );

    // Upper-cased for display; Stripe itself was sent the lower-cased form.
    expect(res.currency).toBe('UGX');
    expect(
      new URLSearchParams(mockedAxios.post.mock.calls[0][1] as string).get(
        'currency',
      ),
    ).toBe('ugx');
  });

  it('charges exactly 50,000 UGX at Stripe while persisting 50,000 UGX in the ledger', async () => {
    prisma.invoices.findFirst.mockResolvedValue({
      student_id: 'student-ugx-50000',
      total_amount: '50000.00',
      amount_paid: '0.00',
      organization_id: 'school-1',
      currency: 'UGX',
      status: 'pending',
    });
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk_ugx_tagged',
      publishable_key: 'pk_ugx_tagged',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_ugx_50000', id: 'pi_ugx_50000' },
    } as any);

    await service.createStripeIntent(
      U,
      { invoiceId: 'invoice-ugx-50000', amount: '50000.00' },
      ['admin'],
    );

    const providerBody = new URLSearchParams(
      mockedAxios.post.mock.calls[0][1] as string,
    );
    expect(providerBody.get('currency')).toBe('ugx');
    expect(providerBody.get('amount')).toBe('5000000');
    expect(prisma.payments.create.mock.calls[0][0].data).toMatchObject({
      invoice_id: 'invoice-ugx-50000',
      amount: '50000',
      currency: 'UGX',
      payment_reference: 'pi_ugx_50000',
      status: 'pending',
    });
  });

  it('rejects a fractional zero-decimal charge before Stripe or local persistence', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 's-1',
      total_amount: 1000.5,
      amount_paid: 0,
      organization_id: 'school-1',
      currency: 'UGX',
      status: 'pending',
    });
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });

    await expect(
      service.createStripeIntent(U, {
        invoiceId: 'inv-ugx-fraction',
        amount: '1000.50',
      }),
    ).resolves.toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('does not create a Stripe intent when another gateway holds the invoice reservation', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    prisma.idempotency_keys.create.mockRejectedValueOnce({ code: 'P2002' });

    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });

    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('reuses a live Stripe intent even after the five-minute replay window', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    prisma.payments.findMany.mockResolvedValueOnce([
      { id: 'pay-old', payment_reference: 'pi-old' },
    ]);
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        id: 'pi-old',
        client_secret: 'cs-old',
        status: 'requires_payment_method',
        amount: 5000,
        currency: 'kes',
        livemode: false,
        metadata: { invoice_id: 'inv-1' },
      },
    } as any);

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).resolves.toEqual({
      clientSecret: 'cs-old',
      paymentIntentId: 'pi-old',
      publishableKey: 'pk_test_tenant',
      // The replay path returns the EXISTING row's id, not a new one.
      paymentId: 'pay-old',
      // …and the unit the ORIGINAL intent was raised in, so the replayed
      // confirmation UI labels the same charge the same way.
      currency: 'KES',
    });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('reuses a retryable failed Stripe intent instead of creating a second charge', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    prisma.payments.findMany.mockResolvedValueOnce([
      { id: 'pay-failed', payment_reference: 'pi-retryable' },
    ]);
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        id: 'pi-retryable',
        client_secret: 'cs-retryable',
        status: 'requires_payment_method',
        amount: 5000,
        currency: 'kes',
        livemode: false,
        metadata: { invoice_id: 'inv-1' },
      },
    } as any);

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).resolves.toMatchObject({
      paymentId: 'pay-failed',
      paymentIntentId: 'pi-retryable',
      clientSecret: 'cs-retryable',
    });
    expect(prisma.payments.findMany.mock.calls[0][0].where.status).toEqual({
      in: ['pending', 'failed'],
    });
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('creates a replacement only after Stripe cancellation closes the local attempt', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    prisma.payments.findMany.mockResolvedValueOnce([
      {
        id: 'pay-cancelled-provider',
        payment_reference: 'pi-cancelled-provider',
      },
    ]);
    mockedAxios.get.mockResolvedValueOnce({
      data: {
        id: 'pi-cancelled-provider',
        status: 'canceled',
        amount: 5000,
        currency: 'kes',
        livemode: false,
        metadata: { invoice_id: 'inv-1' },
      },
    } as any);
    mockedAxios.post.mockResolvedValueOnce({
      data: { id: 'pi-replacement', client_secret: 'cs-replacement' },
    } as any);

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).resolves.toMatchObject({ paymentIntentId: 'pi-replacement' });
    expect(prisma.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'pay-cancelled-provider' }),
        data: expect.objectContaining({ status: 'cancelled' }),
      }),
    );
    expect(prisma.payments.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      mockedAxios.post.mock.invocationCallOrder[0],
    );
  });

  it('R7-02: reads the DECRYPTED secret via getForCharge() and sends it as the Bearer token (not Bearer undefined)', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_123', id: 'pi_123' },
    } as any);
    await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    // The redacted get() is never used on the charge path.
    expect((gateways as any).get).toBeUndefined();
    expect(gateways.getForCharge).toHaveBeenCalledWith(U, 'stripe');
    const opts = mockedAxios.post.mock.calls[0][2] as any;
    expect(opts.headers.Authorization).toBe('Bearer sk');
    expect(opts.headers.Authorization).not.toContain('undefined');
  });

  it('R4-03: persists a pending payments row keyed by the PaymentIntent id (webhook has a row to credit), and does NOT credit it', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_123', id: 'pi_abc' },
    } as any);
    // EAT (UTC+3) at 23:30 UTC -> 02:30 local next day. payment_date is
    // @db.Date; new Date() would truncate to the UTC day (2026-06-15) instead
    // of the tenant-local day (2026-06-16).
    jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));
    await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
    const arg = prisma.payments.create.mock.calls[0][0];
    expect(arg.data).toMatchObject({
      tenant_id: T,
      invoice_id: 'inv-1',
      student_id: 's-1',
      amount: '50',
      payment_method: 'stripe',
      // payment_reference MUST be the PaymentIntent id — the key the
      // stripe-webhook's reconcileFeePayment(.eq('payment_reference', id)) and
      // logTenantId lookup both match on.
      payment_reference: 'pi_abc',
      // payment_date MUST be the tenant-LOCAL calendar date (@db.Date), not the
      // UTC-truncated new Date().
      payment_date: new Date('2026-06-16T00:00:00.000Z'),
      // status MUST be 'pending' — the webhook transitions pending -> completed.
      // Crediting (completed) here would let the webhook double-credit.
      status: 'pending',
    });
    jest.useRealTimers();
  });

  it('R4-03: does NOT persist a payments row when Stripe returns no PaymentIntent id', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_123' },
    } as any);
    await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('persists a known intent without a secret and blocks a second generation', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { id: 'pi_no_secret' },
    } as any);

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).rejects.toMatchObject({ code: ErrorCode.PAYMENT_GATEWAY_ERROR });
    expect(prisma.payments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ payment_reference: 'pi_no_secret' }),
      }),
    );
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
  });

  it('returns empty when not configured / on a provider error', async () => {
    expect(
      await service.createStripeIntent(U, { invoiceId: 'i', amount: '1.00' }),
    ).toEqual({ clientSecret: '', paymentIntentId: '' });

    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockRejectedValueOnce(new Error('bad key'));
    expect(
      await service.createStripeIntent(U, { invoiceId: 'i', amount: '1.00' }),
    ).toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(prisma.idempotency_keys.deleteMany).not.toHaveBeenCalled();
  });

  it('blanks missing client_secret/id fields', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({ data: {} } as any);
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
  });

  it('returns empty when the gateway is disabled (no charge)', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: false,
    });
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('never creates a real invoice intent while tenant Stripe is in test mode', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk_test_tenant',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
      is_test_mode: true,
    });

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).resolves.toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(prisma.invoices.findFirst).not.toHaveBeenCalled();
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('does not create an unusable intent when the tenant publishable key is absent', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      is_enabled: true,
    });

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).resolves.toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('rejects an amount over the invoice balance (no charge)', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    prisma.invoices.findFirst.mockResolvedValueOnce({
      student_id: 's-1',
      total_amount: 100,
      amount_paid: 80,
      organization_id: 'school-1',
      currency: 'KES',
      status: 'partial',
    });
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '500.00',
    });
    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  // --- R16-02 regression: cross-family payment-authorization (IDOR) ---

  it('R16-02: rejects a PARENT-only caller not linked to the invoice student (403) — no Stripe intent, no payments row', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).rejects.toThrow(/your own children/i);
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('checks foreign-family authority before revealing an over-balance amount', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '5000.00' }),
    ).rejects.toThrow(/your own children/i);
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('R16-02: allows a PARENT linked to the invoice student (guardian) — creates the intent', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    prisma.user_roles.findMany.mockResolvedValueOnce([{ role: 'parent' }]);
    prisma.students.findFirst.mockResolvedValueOnce(null);
    prisma.guardians.findFirst.mockResolvedValueOnce({ id: 'g-1' });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_ok', id: 'pi_ok' },
    } as any);
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(res).toEqual({
      clientSecret: 'cs_ok',
      paymentIntentId: 'pi_ok',
      publishableKey: 'pk_test_tenant',
      // OUR payments row id — the portal tracks status with this, never with
      // the Stripe `pi_…` id (GET /finance/payments/:id is ParseUUIDPipe'd).
      paymentId: 'pay-1',
      currency: 'KES',
    });
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
  });

  it('returns empty when the invoice is not in the caller tenant', async () => {
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    const res = await service.createStripeIntent(U, {
      invoiceId: 'foreign',
      amount: '50.00',
    });
    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('returns empty when the caller has no tenant (profile lookup null)', async () => {
    // tenant() returns null => the `!t` short-circuit fires before any charge.
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('returns empty when the caller profile has a null tenant_id', async () => {
    // u exists but u.tenant_id is null => `?? null` falsy branch => tenant null.
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('R7-16: throws PAYMENT_GATEWAY_ERROR (does NOT swallow into empty) when the post-creation pending payments row fails to persist', async () => {
    // The dangerous case: Stripe SUCCEEDS (an intent with metadata[invoice_id]
    // now exists and can collect money) but the pending-payments INSERT throws.
    // The old bare `catch { return empty; }` swallowed this, leaving an
    // unreconcilable orphan. The fix must surface the failure to the caller.
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_123', id: 'pi_orphan' },
    } as any);
    prisma.payments.create.mockRejectedValueOnce(new Error('db down'));

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).rejects.toMatchObject({
      code: ErrorCode.PAYMENT_GATEWAY_ERROR,
      // 502 — the gateway moved forward but we could not durably record it.
      response: {
        details: { paymentIntentId: 'pi_orphan', invoiceId: 'inv-1' },
      },
    });
    await expect(
      (async () => {
        gateways.getForCharge.mockResolvedValueOnce({
          secret_key: 'sk',
          publishable_key: 'pk_test_tenant',
          is_enabled: true,
        });
        mockedAxios.post.mockResolvedValueOnce({
          data: { client_secret: 'cs_123', id: 'pi_orphan' },
        } as any);
        prisma.payments.create.mockRejectedValueOnce(new Error('db down'));
        return service.createStripeIntent(U, {
          invoiceId: 'inv-1',
          amount: '50.00',
        });
      })(),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('R7-16: logs the orphaned PaymentIntent id at error level when the pending row fails to persist (operator can reconcile)', async () => {
    const errSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_123', id: 'pi_orphan' },
    } as any);
    prisma.payments.create.mockRejectedValueOnce(new Error('db down'));

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0][0]).toContain('pi_orphan');
    expect(errSpy.mock.calls[0][0]).toContain('reconciliation');
    errSpy.mockRestore();
  });

  it('R7-16: logs (does NOT silently swallow) a Stripe API failure before returning empty', async () => {
    const errSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockRejectedValueOnce(new Error('stripe 500'));

    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
    // No DB write attempted (no intent id was returned).
    expect(prisma.payments.create).not.toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(errSpy.mock.calls[0][0]).toContain(
      'Stripe PaymentIntent creation failed',
    );
    expect(errSpy.mock.calls[0][0]).toContain('inv-1');
    errSpy.mockRestore();
  });

  it('reuses the exact Stripe idempotency key after an indeterminate timeout', async () => {
    mockedAxios.post.mockReset();
    gateways.getForCharge.mockResolvedValue({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockRejectedValueOnce(
      Object.assign(new Error('timeout'), {
        code: 'ETIMEDOUT',
      }),
    );

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).resolves.toEqual({ clientSecret: '', paymentIntentId: '' });
    const originalKey = (mockedAxios.post.mock.calls[0][2] as any).headers[
      'Idempotency-Key'
    ];
    expect(originalKey).toMatch(/^[0-9a-f-]{36}$/i);

    prisma.$queryRaw.mockImplementation((query: any) => {
      const sql = (query?.strings ?? []).join(' ');
      if (sql.includes('poisoned_invoice_relation')) {
        return Promise.resolve([
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ]);
      }
      if (sql.includes('SELECT status, total_amount, amount_paid')) {
        return Promise.resolve([
          {
            status: 'pending',
            total_amount: '1000.00',
            amount_paid: '0.00',
            organization_id: 'school-1',
          },
        ]);
      }
      if (sql.includes('SELECT response FROM public.idempotency_keys')) {
        return Promise.resolve([
          {
            response: {
              __idempotencyIndeterminate: true,
              __feePaymentAttempt: true,
              token: originalKey,
              paymentMethod: 'stripe',
              requestState: 'indeterminate',
            },
          },
        ]);
      }
      return Promise.resolve([]);
    });
    prisma.idempotency_keys.updateMany.mockResolvedValue({ count: 1 });
    mockedAxios.post.mockResolvedValueOnce({
      data: { id: 'pi_timeout_recovered', client_secret: 'cs_recovered' },
    } as any);

    const recovered = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: '50.00',
    });
    expect(recovered).toMatchObject({
      paymentIntentId: 'pi_timeout_recovered',
      clientSecret: 'cs_recovered',
    });
    const retryKey = (mockedAxios.post.mock.calls[1][2] as any).headers[
      'Idempotency-Key'
    ];
    expect(retryKey).toBe(originalKey);
    expect(prisma.idempotency_keys.create).toHaveBeenCalledTimes(1);
    expect(prisma.payments.create).toHaveBeenCalledTimes(1);
  });

  it('releases the exact indeterminate reservation after a definitive 400', async () => {
    mockedAxios.post.mockReset();
    gateways.getForCharge.mockResolvedValueOnce({
      secret_key: 'sk',
      publishable_key: 'pk_test_tenant',
      is_enabled: true,
    });
    mockedAxios.post.mockRejectedValueOnce({
      message: 'invalid amount',
      response: { status: 400 },
    });

    await expect(
      service.createStripeIntent(U, { invoiceId: 'inv-1', amount: '50.00' }),
    ).resolves.toEqual({ clientSecret: '', paymentIntentId: '' });
    const key = (mockedAxios.post.mock.calls[0][2] as any).headers[
      'Idempotency-Key'
    ];
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: T,
        response: {
          equals: expect.objectContaining({
            token: key,
            paymentMethod: 'stripe',
            requestState: 'indeterminate',
          }),
        },
      }),
    });
  });

  // B65 sweep (INV-MONEY-043): 80.00 of committed aid on a 100.00 obligation
  // leaves 20.00 payable; a 100.00 card charge must never reach Stripe.
  describe('aid-aware chargeable balance', () => {
    const aidRow = {
      student_id: 's-1',
      total_amount: '100.00',
      amount_paid: '0.00',
      currency: 'KES',
      status: 'pending',
      organization_id: 'school-1',
    };
    beforeEach(() => {
      Object.assign(prisma, committedAidHeadroomTables('KES', 8000n));
      prisma.invoices.findFirst.mockResolvedValue(aidRow);
      gateways.getForCharge.mockResolvedValue({
        secret_key: 'sk',
        publishable_key: 'pk_test_tenant',
        is_enabled: true,
      });
    });

    it('refuses a 100.00 intent after 80.00 aid: nothing sent to Stripe, nothing persisted', async () => {
      await expect(
        service.createStripeIntent(U, {
          invoiceId: 'inv-aid',
          amount: '100.00',
        }),
      ).resolves.toMatchObject({ clientSecret: '', paymentIntentId: '' });
      expect(mockedAxios.post).not.toHaveBeenCalled();
      expect(prisma.payments.create).not.toHaveBeenCalled();
    });

    it('still allows the remaining 20.00', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { client_secret: 'cs_aid', id: 'pi_aid' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: { headers: new AxiosHeaders() },
      } satisfies AxiosResponse<{ client_secret: string; id: string }>);
      await expect(
        service.createStripeIntent(U, {
          invoiceId: 'inv-aid',
          amount: '20.00',
        }),
      ).resolves.toMatchObject({ paymentIntentId: 'pi_aid' });
    });
  });
});
