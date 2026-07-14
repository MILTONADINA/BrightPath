import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinancePaymentGatewaysController } from './finance-payment-gateways.controller';
import { FinancePaymentGatewaysService } from './finance-payment-gateways.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinancePaymentGatewaysController', () => {
  let controller: FinancePaymentGatewaysController;
  let svc: jest.Mocked<FinancePaymentGatewaysService>;

  beforeEach(async () => {
    svc = {
      listGateways: jest.fn().mockResolvedValue([]),
      listTransactions: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinancePaymentGatewaysService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancePaymentGatewaysController],
      providers: [{ provide: FinancePaymentGatewaysService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinancePaymentGatewaysController);
  });

  afterEach(() => jest.clearAllMocks());

  it('listGateways delegates with the caller sub', async () => {
    await controller.listGateways(req);
    expect(svc.listGateways).toHaveBeenCalledWith('u-1');
  });

  it('listTransactions passes parsed filters', async () => {
    await controller.listTransactions(req, 'completed', 'inv-1', '50');
    expect(svc.listTransactions).toHaveBeenCalledWith('u-1', {
      status: 'completed',
      invoiceId: 'inv-1',
      limit: 50,
    });
  });

  it('listTransactions defaults limit to 100 when absent or NaN', async () => {
    await controller.listTransactions(req);
    expect(svc.listTransactions).toHaveBeenCalledWith('u-1', {
      status: undefined,
      invoiceId: undefined,
      limit: 100,
    });
    await controller.listTransactions(req, undefined, undefined, 'abc');
    expect(svc.listTransactions).toHaveBeenLastCalledWith('u-1', {
      status: undefined,
      invoiceId: undefined,
      limit: 100,
    });
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.listGateways({ user: {} } as unknown as Request);
    expect(svc.listGateways).toHaveBeenCalledWith('');
  });
});
