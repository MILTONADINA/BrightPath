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
      payments: { create: jest.fn().mockResolvedValue({ id: 'pay-1' }) },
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
});
