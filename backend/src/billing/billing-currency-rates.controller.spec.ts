import { Test, TestingModule } from '@nestjs/testing';
import { BillingCurrencyRatesController } from './billing-currency-rates.controller';
import { BillingCurrencyRatesService } from './billing-currency-rates.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PLATFORM_REPORTING_CURRENCY } from '../platform/platform-revenue-currency.helper';

describe('BillingCurrencyRatesController', () => {
  let controller: BillingCurrencyRatesController;
  const svc = { getRate: jest.fn(), listLatest: jest.fn(), upsert: jest.fn() };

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
    svc.getRate.mockReturnValue({ rate: '130' });
    const query: any = { from: 'USD', to: 'KES' };
    expect(controller.getRate(query)).toEqual({ rate: '130' });
    expect(svc.getRate).toHaveBeenCalledWith(query);
  });

  it('listLatest delegates the query to the service', () => {
    svc.listLatest.mockReturnValue([]);
    const query: any = { to: 'USD' };
    expect(controller.listLatest(query)).toEqual([]);
    expect(svc.listLatest).toHaveBeenCalledWith(query);
  });

  it('upsert delegates the body to the service', () => {
    const dto: any = { from: 'KES', to: 'USD', rate: '0.007752' };
    svc.upsert.mockReturnValue(dto);
    expect(controller.upsert(dto)).toEqual(dto);
    expect(svc.upsert).toHaveBeenCalledWith(dto);
  });

  /**
   * The reads are open to any authenticated user (every surface converts), but
   * the WRITE feeds PlatformRevenueFxService — the table every tenant's revenue
   * is converted with — so it must stay PLATFORM_ADMIN.
   */
  it('gates the write on PLATFORM_ADMIN and leaves the reads open', () => {
    const rolesOf = (m: string) =>
      Reflect.getMetadata(
        'roles',
        BillingCurrencyRatesController.prototype[m as 'upsert'],
      );
    expect(rolesOf('upsert')).toEqual(['platform_admin']);
    expect(rolesOf('getRate')).toBeUndefined();
    expect(rolesOf('listLatest')).toBeUndefined();
  });

  /**
   * The screen that WRITES these rates used to quote them into USD while
   * PlatformRevenueFxService looks up `X -> KES`, so every operator-entered
   * rate landed in a pair nothing queries and every non-KES tenant stayed
   * excluded from the platform revenue total. The unit is now served, not
   * copied — and it must be the SAME constant the FX service reads.
   */
  it('serves the unit platform reporting actually converts into', () => {
    expect(controller.reportingCurrency()).toEqual({
      currency: PLATFORM_REPORTING_CURRENCY,
    });
  });

  it('REGRESSION: that unit is the one lookupRate queries', () => {
    // Not a restatement: imported from the module the FX service imports.
    expect(PLATFORM_REPORTING_CURRENCY).toBe('KES');
    expect(controller.reportingCurrency().currency).toBe(
      PLATFORM_REPORTING_CURRENCY,
    );
  });

  it('leaves the unit readable by any authenticated caller', () => {
    expect(
      Reflect.getMetadata(
        'roles',
        BillingCurrencyRatesController.prototype.reportingCurrency,
      ),
    ).toBeUndefined();
  });
});
