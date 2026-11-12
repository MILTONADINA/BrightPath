import { Test, TestingModule } from '@nestjs/testing';
import axios from 'axios';
import { PaymentsGatewayService } from './payments-gateway.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceMomoService } from './finance-momo.service';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceProviderGate } from './finance-provider-decision-gate.helper';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;
/** Feature-75 FR-014: every provider effect needs an admitting decision; this unit admits. */
const providerGate = { admit: async () => 'dec-provider-1' };

const U = 'u-1';
const T = 'tenant-1';

describe('PaymentsGatewayService', () => {
  let service: PaymentsGatewayService;
  let prisma: any;
  let gateways: { getForCharge: jest.Mock };
  let momo: { initiate: jest.Mock };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payments: {
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      idempotency_keys: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoices: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest
          .fn()
          .mockResolvedValue({ amount_paid: 0, total_amount: 10000 }),
      },
      refunds: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([{ role: 'admin' }]),
      },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      guardians: { findMany: jest.fn().mockResolvedValue([]) },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn().mockImplementation((query) => {
        const text = query.strings.join(' ');
        if (text.includes('locked_payment AS MATERIALIZED')) {
          return [{ payments: 1n }];
        }
        if (text.includes('poisoned_payment_relation')) {
          return [
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ];
        }
        if (text.includes('FROM public.stripe_financial_effects AS effect')) {
          return [];
        }
        return [{ id: 'pay-1' }];
      }),
    };
    prisma.$transaction = jest.fn((work: (tx: typeof prisma) => unknown) =>
      work(prisma),
    );
    gateways = { getForCharge: jest.fn().mockResolvedValue(null) };
    momo = { initiate: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsGatewayService,
        { provide: PrismaService, useValue: prisma },
        { provide: FinanceGatewaySettingsService, useValue: gateways },
        { provide: FinanceMomoService, useValue: momo },
        { provide: FinanceProviderGate, useValue: providerGate },
      ],
    }).compile();
    service = module.get(PaymentsGatewayService);
  });

  afterEach(() => jest.clearAllMocks());

  const payRow = {
    id: 'pay-1',
    status: 'completed',
    amount: '5000.00',
    currency: 'KES',
    payment_reference: 'pi_123',
    updated_at: new Date('2026-01-02T03:04:05.000Z'),
    student_id: 's-1',
    organization_id: null,
  };

  // ---- findByReference ----

  it('findByReference returns null when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.findByReference(U, 'pi_123', ['admin'])).toBeNull();
    expect(prisma.payments.findFirst).not.toHaveBeenCalled();
  });

  it('findByReference maps a found staff row with exact money and ISO updated_at', async () => {
    prisma.payments.findFirst.mockResolvedValue(payRow);
    const res = await service.findByReference(U, 'pi_123', ['admin']);
    expect(res).toEqual({
      id: 'pay-1',
      status: 'completed',
      amount: '5000.00',
      currency: 'KES',
      payment_reference: 'pi_123',
      updated_at: '2026-01-02T03:04:05.000Z',
    });
    const where = prisma.payments.findFirst.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(T);
    expect(where.deleted_at).toBeNull();
    expect(where.student_id).toBeUndefined(); // staff = no family restriction
  });

  it('FR-009: never substitutes a currency for a row that records none', async () => {
    prisma.payments.findFirst.mockResolvedValue({ ...payRow, currency: null });
    await expect(
      service.findByReference(U, 'pi_123', ['admin']),
    ).resolves.toMatchObject({ amount: '5000.00', currency: null });
  });

  it('preserves a non-default payment currency beside the exact amount', async () => {
    prisma.payments.findFirst.mockResolvedValue({ ...payRow, currency: 'UGX' });
    await expect(
      service.findByReference(U, 'pi_123', ['admin']),
    ).resolves.toMatchObject({ amount: '5000.00', currency: 'UGX' });
  });

  it('derives a legacy null payment organization from its linked invoice', async () => {
    prisma.user_roles.findMany.mockResolvedValueOnce([
      { role: 'finance', organization_id: 'school-1' },
    ]);
    prisma.payments.findFirst.mockResolvedValueOnce({
      ...payRow,
      invoices: { organization_id: 'school-1' },
    });

    await expect(
      service.findByReference(U, 'pi_123', ['finance']),
    ).resolves.toMatchObject({ id: 'pay-1' });
  });

  it('uses the linked invoice currency for legacy payment rows', async () => {
    prisma.payments.findFirst.mockResolvedValueOnce({
      ...payRow,
      currency: 'KES',
      invoices: { organization_id: null, currency: 'USD' },
    });

    await expect(
      service.findByReference(U, 'pi_123', ['admin']),
    ).resolves.toMatchObject({ currency: 'USD' });
  });

  it('findByReference returns null when no row matches', async () => {
    prisma.payments.findFirst.mockResolvedValue(null);
    expect(await service.findByReference(U, 'pi_x', ['admin'])).toBeNull();
  });

  it('findByReference short-circuits to null for an end-user with no students', async () => {
    prisma.payments.findFirst.mockResolvedValue(payRow);
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'parent' }]);
    const res = await service.findByReference(U, 'pi_123', ['parent']);
    expect(res).toBeNull();
    expect(prisma.payments.findFirst).toHaveBeenCalled();
  });

  it('findByReference admits only a payment for an accessible student', async () => {
    prisma.students.findMany.mockResolvedValue([{ id: 's-1' }]);
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
    prisma.payments.findFirst.mockResolvedValue(payRow);
    await expect(
      service.findByReference(U, 'pi_123', ['student']),
    ).resolves.toMatchObject({ id: 'pay-1' });
  });

  it('findByReference resolves roles from the DB when none are forwarded', async () => {
    prisma.payments.findFirst.mockResolvedValue(payRow);
    await service.findByReference(U, 'pi_123');
    expect(prisma.user_roles.findMany).toHaveBeenCalled();
  });

  it('findByReference rejects a tenant member with no authorized role', async () => {
    prisma.user_roles.findMany.mockResolvedValue([]);
    prisma.payments.findFirst.mockResolvedValue(payRow);

    expect(await service.findByReference(U, 'pi_roleless_887')).toBeNull();
    expect(prisma.payments.findFirst).toHaveBeenCalled();
  });

  it('findByReference rejects malformed stored money instead of fabricating zero', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      ...payRow,
      amount: { corrupted: true },
    });

    await expect(
      service.findByReference(U, 'pi_123', ['admin']),
    ).rejects.toThrow('Payment contains malformed stored money');
  });

  // ---- airtelInitiate ----

  it('airtelInitiate maps a successful momo result', async () => {
    momo.initiate.mockResolvedValue({
      success: true,
      paymentId: 'pay-9',
      transaction_id: 'txn-9',
    });
    const dto = {
      invoiceId: 'inv-1',
      reference: 'AIRTEL-1',
      phoneNumber: '256772123456',
      amount: 5000,
    };
    const res = await service.airtelInitiate(U, dto);
    expect(momo.initiate).toHaveBeenCalledWith(
      U,
      'airtel',
      {
        invoiceId: 'inv-1',
        phone: '256772123456',
        amount: 5000,
        reference: 'AIRTEL-1',
      },
      undefined,
    );
    expect(res).toEqual({
      id: 'pay-9',
      transactionId: 'txn-9',
      error: undefined,
    });
  });

  it('airtelInitiate surfaces a failed momo result as an error envelope', async () => {
    momo.initiate.mockResolvedValue({
      success: false,
      error_message: 'Gateway not configured',
    });
    const res = await service.airtelInitiate(U, {
      invoiceId: 'inv-1',
      reference: 'AIRTEL-1',
      phoneNumber: '256772123456',
      amount: 5000,
    });
    expect(res).toEqual({
      id: '',
      transactionId: undefined,
      error: 'Gateway not configured',
    });
  });

  // ---- stripeRefund ----

  const refundDto = {
    transactionId: 'pay-1',
    payment_intent_id: 'pi_123',
    amount: 5000,
  };
  const REFUND_OPERATION = '22222222-2222-4222-8222-222222222222';
  const stripeCfg = { is_enabled: true, secret_key: 'sk_test' };

  it('stripeRefund fails closed before Stripe when no operation id is supplied', async () => {
    expect(await service.stripeRefund(U, refundDto)).toEqual({
      success: false,
      refund_id: '',
      status: 'failed',
    });
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('stripeRefund fails when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.stripeRefund(U, refundDto, REFUND_OPERATION)).toEqual({
      success: false,
      refund_id: '',
      status: 'failed',
    });
  });

  it('stripeRefund fails when the payment is not found', async () => {
    prisma.payments.findFirst.mockResolvedValue(null);
    expect(await service.stripeRefund(U, refundDto, REFUND_OPERATION)).toEqual({
      success: false,
      refund_id: '',
      status: 'failed',
    });
    expect(gateways.getForCharge).not.toHaveBeenCalled();
  });

  it('stripeRefund fails when the gateway is unconfigured/disabled', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
    });
    gateways.getForCharge.mockResolvedValue({ is_enabled: false });
    expect(await service.stripeRefund(U, refundDto, REFUND_OPERATION)).toEqual({
      success: false,
      refund_id: '',
      status: 'failed',
    });
  });

  it('stripeRefund fails when there is no PaymentIntent to refund', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: null,
      currency: 'USD',
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    expect(
      await service.stripeRefund(
        U,
        { transactionId: 'pay-1' },
        REFUND_OPERATION,
      ),
    ).toEqual({ success: false, refund_id: '', status: 'failed' });
  });

  it('stripeRefund preserves an ambiguous operation when Stripe throws', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockRejectedValue(new Error('stripe down'));
    expect(await service.stripeRefund(U, refundDto, REFUND_OPERATION)).toEqual({
      success: false,
      refund_id: `refund_operation_${REFUND_OPERATION}`,
      status: 'pending',
      failure_reason:
        'Provider outcome is pending confirmation; retry this operation',
    });
  });

  it('never re-POSTs an unresolved Stripe refund operation', async () => {
    const paymentId = '11111111-1111-4111-8111-111111111111';
    prisma.payments.findFirst.mockResolvedValue({
      id: paymentId,
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
      status: 'completed',
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockRejectedValueOnce(new Error('response lost'));

    const exactDto = { ...refundDto, transactionId: paymentId };
    const first = await service.stripeRefund(U, exactDto, REFUND_OPERATION);
    const reservation = prisma.idempotency_keys.create.mock.calls[0][0].data;
    prisma.idempotency_keys.findUnique.mockResolvedValue({
      response: reservation.response,
    });
    const replay = await service.stripeRefund(U, exactDto, REFUND_OPERATION);

    expect(replay).toEqual(first);
    expect(replay.status).toBe('pending');
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
  });

  it('stripeRefund keeps an unusable 2xx result reserved as ambiguous', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({ data: {} });
    expect(await service.stripeRefund(U, refundDto, REFUND_OPERATION)).toEqual({
      success: false,
      refund_id: '',
      status: 'pending',
      failure_reason: 'Provider returned an indeterminate refund response',
    });
  });

  it('stripeRefund issues the refund and leaves ledger booking to charge.refunded', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
      invoice_id: 'inv-1',
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: { id: 're_1', status: 'succeeded' },
    });
    const res = await service.stripeRefund(U, refundDto, REFUND_OPERATION);
    expect(res).toEqual({
      success: true,
      refund_id: 're_1',
      status: 'completed',
    });
    const body = mockedAxios.post.mock.calls[0][1] as string;
    expect(body).toContain('payment_intent=pi_123');
    expect(body).toContain('amount=500000'); // 5000 USD -> minor units
    expect(
      prisma.idempotency_keys.create.mock.invocationCallOrder[0],
    ).toBeLessThan(mockedAxios.post.mock.invocationCallOrder[0]);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    // The webhook is the one cumulative-delta ledger writer. An eager local
    // flip makes a partial refund terminal before that webhook can match it.
    expect(prisma.payments.updateMany).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('returns pending and retains the operation when the provider result cannot be committed', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-reservation-write-failed',
      payment_reference: 'pi_reservation_write_failed',
      currency: 'USD',
      amount: '100.00',
      status: 'completed',
    });
    prisma.idempotency_keys.updateMany.mockResolvedValue({ count: 0 });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: { id: 're_ambiguous', status: 'succeeded' },
    });

    await expect(
      service.stripeRefund(
        U,
        {
          transactionId: 'pay-reservation-write-failed',
          payment_intent_id: 'pi_reservation_write_failed',
          amount: '40.00',
        },
        REFUND_OPERATION,
      ),
    ).resolves.toEqual({
      success: false,
      refund_id: `refund_operation_${REFUND_OPERATION}`,
      status: 'pending',
      failure_reason:
        'Provider outcome is pending confirmation; retry this operation',
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('returns pending for an asynchronous refund and durably records its provider identity', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-pending-731',
      payment_reference: 'pi_pending_731',
      currency: 'USD',
      amount: 1000,
      invoice_id: 'inv-pending-731',
      status: 'completed',
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: { id: 're_pending_731', status: 'pending' },
    });

    const result = await service.stripeRefund(
      U,
      {
        transactionId: 'pay-pending-731',
        payment_intent_id: 'pi_pending_731',
        amount: 731.25,
      },
      REFUND_OPERATION,
    );

    expect(result).toEqual({
      success: true,
      refund_id: 're_pending_731',
      status: 'pending',
    });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const sql = prisma.$executeRaw.mock.calls[0][0] as { values: unknown[] };
    const record = JSON.parse(
      sql.values.find(
        (value): value is string =>
          typeof value === 'string' && value.includes('provider_refund_id'),
      ) ?? '{}',
    );
    expect(record).toMatchObject({
      provider_refund_id: 're_pending_731',
      provider_status: 'pending',
      requested_amount: '731.25',
    });
  });

  it('keeps the durable provider result when payment metadata persistence fails', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-unrecorded-613',
      payment_reference: 'pi_unrecorded_613',
      currency: 'USD',
      amount: 1000,
      invoice_id: 'inv-unrecorded-613',
      status: 'completed',
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: { id: 're_unrecorded_613', status: 'pending' },
    });
    prisma.$executeRaw.mockResolvedValue(0);

    await expect(
      service.stripeRefund(
        U,
        {
          transactionId: 'pay-unrecorded-613',
          payment_intent_id: 'pi_unrecorded_613',
          amount: 613.47,
        },
        REFUND_OPERATION,
      ),
    ).resolves.toEqual({
      success: true,
      refund_id: 're_unrecorded_613',
      status: 'pending',
    });
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(prisma.payments.updateMany).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('returns and records a provider-declined refund as failed, never completed', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-failed-419',
      payment_reference: 'pi_failed_419',
      currency: 'USD',
      amount: 1000,
      invoice_id: 'inv-failed-419',
      status: 'completed',
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: {
        id: 're_failed_419',
        status: 'failed',
        failure_reason: 'lost_or_stolen_card',
      },
    });

    const result = await service.stripeRefund(
      U,
      {
        transactionId: 'pay-failed-419',
        payment_intent_id: 'pi_failed_419',
        amount: 419.87,
      },
      REFUND_OPERATION,
    );

    expect(result).toEqual({
      success: false,
      refund_id: 're_failed_419',
      status: 'failed',
      failure_reason: 'lost_or_stolen_card',
    });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('uses the linked invoice UGX exponent for legacy rows defaulted to KES', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-legacy',
      payment_reference: 'pi_ugx',
      currency: 'KES',
      amount: 500,
      invoice_id: 'inv-ugx',
      status: 'completed',
      invoices: { currency: 'UGX', tenant_id: T },
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: { id: 're_ugx', status: 'succeeded' },
    });

    await service.stripeRefund(
      U,
      {
        transactionId: 'pay-legacy',
        payment_intent_id: 'pi_ugx',
        amount: 100,
      },
      REFUND_OPERATION,
    );

    const body = mockedAxios.post.mock.calls[0][1] as string;
    expect(new URLSearchParams(body).get('payment_intent')).toBe('pi_ugx');
    // Stripe represents whole-only 100 UGX with two compatibility zeroes.
    expect(new URLSearchParams(body).get('amount')).toBe('10000');
  });

  it('rejects a fractional UGX refund before Stripe can round and over-refund it', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-ugx-fraction',
      payment_reference: 'pi_ugx_fraction',
      currency: 'UGX',
      amount: '10.00',
      invoice_id: 'inv-ugx',
      status: 'completed',
      invoices: { currency: 'UGX', tenant_id: T },
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);

    await expect(
      service.stripeRefund(
        U,
        {
          transactionId: 'pay-ugx-fraction',
          payment_intent_id: 'pi_ugx_fraction',
          amount: 1.5,
        },
        REFUND_OPERATION,
      ),
    ).rejects.toThrow('cannot be represented exactly in UGX');
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('stripeRefund sends a stable Stripe Idempotency-Key so a retried/concurrent refund cannot move money twice', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
      invoice_id: 'inv-1',
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: { id: 're_1', status: 'succeeded' },
    });
    await service.stripeRefund(U, refundDto, REFUND_OPERATION);
    const opts = mockedAxios.post.mock.calls[0][2] as {
      headers: Record<string, string>;
    };
    // The logical operation is hashed into a bounded, stable Stripe key.
    expect(opts.headers['Idempotency-Key']).toMatch(
      /^refund_pay-1_[a-f0-9]{64}$/,
    );
  });

  it('stripeRefund is a safe no-op (never calls Stripe) when the payment is already refunded', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
      invoice_id: 'inv-1',
      status: 'refunded',
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    const res = await service.stripeRefund(U, refundDto, REFUND_OPERATION);
    expect(res).toEqual({ success: false, refund_id: '', status: 'failed' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('stripeRefund keeps a partial payment locally untouched for the webhook', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
      invoice_id: 'inv-1',
      status: 'completed',
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: { id: 're_1', status: 'succeeded' },
    });
    const res = await service.stripeRefund(
      U,
      {
        ...refundDto,
        amount: 1000,
      },
      REFUND_OPERATION,
    );
    expect(res).toEqual({
      success: true,
      refund_id: 're_1',
      status: 'completed',
    });
    expect(prisma.payments.updateMany).not.toHaveBeenCalled();
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('stripeRefund issues a full refund (no amount param) when amount omitted', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: { id: 're_2', status: 'succeeded' },
    });
    await service.stripeRefund(U, { transactionId: 'pay-1' }, REFUND_OPERATION);
    const body = mockedAxios.post.mock.calls[0][1] as string;
    expect(body).not.toContain('amount=');
  });

  it('stripeRefund does not perform a competing local status write', async () => {
    prisma.payments.findFirst.mockResolvedValue({
      id: 'pay-1',
      payment_reference: 'pi_123',
      currency: 'USD',
      amount: 5000,
    });
    gateways.getForCharge.mockResolvedValue(stripeCfg);
    mockedAxios.post.mockResolvedValue({
      data: { id: 're_3', status: 'succeeded' },
    });
    expect(await service.stripeRefund(U, refundDto, REFUND_OPERATION)).toEqual({
      success: true,
      refund_id: 're_3',
      status: 'completed',
    });
    expect(prisma.payments.updateMany).not.toHaveBeenCalled();
  });
});
