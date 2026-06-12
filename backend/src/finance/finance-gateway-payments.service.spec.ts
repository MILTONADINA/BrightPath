import { Test, TestingModule } from '@nestjs/testing';
import axios from 'axios';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceGatewayPaymentsService', () => {
  let service: FinanceGatewayPaymentsService;
  let prisma: any;
  let gateways: { get: jest.Mock };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      invoices: {
        findFirst: jest.fn().mockResolvedValue({ student_id: 's-1' }),
      },
      payments: {
        create: jest.fn().mockResolvedValue({ id: 'pay-1' }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    gateways = { get: jest.fn().mockResolvedValue(null) };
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
    gateways.get.mockResolvedValueOnce(mpesaCfg);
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
  });

  it('initiateMpesa fails gracefully on a gateway error', async () => {
    gateways.get.mockResolvedValueOnce(mpesaCfg);
    mockedAxios.get.mockRejectedValueOnce(new Error('network'));
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    expect(res.status).toBe('failed');
  });

  it('initiateMpesa uses the production base + reference fallback, null payment id', async () => {
    gateways.get.mockResolvedValueOnce({ ...mpesaCfg, is_sandbox: false });
    // invoice not found → pendingPayment returns null → paymentId '' fallback
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'tok' },
    } as any);
    // STK response without a CheckoutRequestID → '' then mpesa-<ts> reference
    mockedAxios.post.mockResolvedValueOnce({ data: {} } as any);
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-x', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    expect(res).toEqual({
      paymentId: '',
      checkoutRequestId: '',
      status: 'pending',
    });
    // production host used for the token request
    expect(mockedAxios.get.mock.calls[0][0]).toContain('api.safaricom.co.ke');
    // pendingPayment never created a row (invoice missing)
    expect(prisma.payments.create).not.toHaveBeenCalled();
  });

  it('initiateMpesa returns failed when the gateway is disabled', async () => {
    gateways.get.mockResolvedValueOnce({ ...mpesaCfg, is_enabled: false });
    const res = await service.initiateMpesa(
      U,
      { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 },
      1_700_000_000_000,
    );
    expect(res.status).toBe('failed');
    expect(mockedAxios.get).not.toHaveBeenCalled();
  });

  it('createStripeIntent returns the client secret on success', async () => {
    gateways.get.mockResolvedValueOnce({ secret_key: 'sk', is_enabled: true });
    mockedAxios.post.mockResolvedValueOnce({
      data: { client_secret: 'cs_123', id: 'pi_123' },
    } as any);
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: 50,
    });
    expect(res).toEqual({ clientSecret: 'cs_123', paymentIntentId: 'pi_123' });
    // amount converted to cents
    expect(mockedAxios.post.mock.calls[0][1] as string).toContain(
      'amount=5000',
    );
  });

  it('createStripeIntent returns empty when not configured / on error', async () => {
    expect(
      await service.createStripeIntent(U, { invoiceId: 'i', amount: 1 }),
    ).toEqual({
      clientSecret: '',
      paymentIntentId: '',
    });
    gateways.get.mockResolvedValueOnce({ secret_key: 'sk', is_enabled: true });
    mockedAxios.post.mockRejectedValueOnce(new Error('bad key'));
    expect(
      await service.createStripeIntent(U, { invoiceId: 'i', amount: 1 }),
    ).toEqual({
      clientSecret: '',
      paymentIntentId: '',
    });
  });

  it('createStripeIntent blanks missing client_secret/id fields', async () => {
    gateways.get.mockResolvedValueOnce({ secret_key: 'sk', is_enabled: true });
    mockedAxios.post.mockResolvedValueOnce({ data: {} } as any);
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: 50,
    });
    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
  });

  it('createStripeIntent returns empty when the gateway is disabled', async () => {
    gateways.get.mockResolvedValueOnce({ secret_key: 'sk', is_enabled: false });
    const res = await service.createStripeIntent(U, {
      invoiceId: 'inv-1',
      amount: 50,
    });
    expect(res).toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(mockedAxios.post).not.toHaveBeenCalled();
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
  });
});
