import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceGatewayPaymentsController } from './finance-gateway-payments.controller';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { FinanceGatewayStripeService } from './finance-gateway-stripe.service';
import { FinanceMomoService } from './finance-momo.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceGatewayPaymentsController', () => {
  let controller: FinanceGatewayPaymentsController;
  let pay: jest.Mocked<FinanceGatewayPaymentsService>;
  let stripeSvc: jest.Mocked<FinanceGatewayStripeService>;
  let momo: jest.Mocked<FinanceMomoService>;

  beforeEach(async () => {
    pay = {
      initiateMpesa: jest.fn().mockResolvedValue({ status: 'pending' }),
      mpesaStatus: jest.fn().mockResolvedValue({ status: 'success' }),
    } as unknown as jest.Mocked<FinanceGatewayPaymentsService>;
    stripeSvc = {
      createStripeIntent: jest.fn().mockResolvedValue({ clientSecret: 'cs' }),
    } as unknown as jest.Mocked<FinanceGatewayStripeService>;
    momo = {
      initiate: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceMomoService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceGatewayPaymentsController],
      providers: [
        { provide: FinanceGatewayPaymentsService, useValue: pay },
        { provide: FinanceGatewayStripeService, useValue: stripeSvc },
        { provide: FinanceMomoService, useValue: momo },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceGatewayPaymentsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('mpesa delegates with a numeric stamp', async () => {
    const dto = { invoiceId: 'inv-1', phoneNumber: '254700', amount: 100 };
    await controller.mpesa(req, dto);
    expect(pay.initiateMpesa).toHaveBeenCalledWith(
      'u-1',
      dto,
      expect.any(Number),
    );
  });

  it('stripe delegates', async () => {
    const dto = { invoiceId: 'inv-1', amount: 50 };
    await controller.stripe(req, dto);
    expect(stripeSvc.createStripeIntent).toHaveBeenCalledWith('u-1', dto);
  });

  it('mtn + airtel delegate with the gateway key', async () => {
    const dto = { phone: '256772', amount: 100, reference: 'r' };
    await controller.mtn(req, dto);
    expect(momo.initiate).toHaveBeenCalledWith('u-1', 'mtn', dto);
    await controller.airtel(req, dto);
    expect(momo.initiate).toHaveBeenCalledWith('u-1', 'airtel', dto);
  });

  it('mpesaStatus delegates with the caller sub and checkout id', async () => {
    await controller.mpesaStatus(req, 'chk-1');
    expect(pay.mpesaStatus).toHaveBeenCalledWith('u-1', 'chk-1');
  });

  it('mpesaStatus falls back to empty sub when req.user is undefined (?. branch)', async () => {
    await controller.mpesaStatus({} as unknown as Request, 'chk-2');
    expect(pay.mpesaStatus).toHaveBeenCalledWith('', 'chk-2');
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.stripe({ user: {} } as unknown as Request, {
      invoiceId: 'i',
      amount: 1,
    });
    expect(stripeSvc.createStripeIntent).toHaveBeenCalledWith('', {
      invoiceId: 'i',
      amount: 1,
    });
  });
});
