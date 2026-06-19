import { Test, TestingModule } from '@nestjs/testing';
import { BillingCurrencyRatesController } from './billing-currency-rates.controller';
import { BillingCurrencyRatesService } from './billing-currency-rates.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BillingCurrencyRatesController', () => {
  let controller: BillingCurrencyRatesController;
  const svc = { getRate: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingCurrencyRatesController],
      providers: [{ provide: BillingCurrencyRatesService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BillingCurrencyRatesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getRate delegates the query to the service', () => {
    svc.getRate.mockReturnValue({ rate: 130 });
    const query: any = { from: 'USD', to: 'KES' };
    expect(controller.getRate(query)).toEqual({ rate: 130 });
    expect(svc.getRate).toHaveBeenCalledWith(query);
  });
});
