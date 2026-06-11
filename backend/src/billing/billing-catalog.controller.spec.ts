import { Test, TestingModule } from '@nestjs/testing';
import { BillingCatalogController } from './billing-catalog.controller';
import { BillingCatalogService } from './billing-catalog.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BillingCatalogController', () => {
  let controller: BillingCatalogController;
  const catalog = {
    listFeatures: jest.fn(),
    listParameters: jest.fn(),
    listAddons: jest.fn(),
    listPricingRules: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingCatalogController],
      providers: [{ provide: BillingCatalogService, useValue: catalog }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BillingCatalogController);
  });

  afterEach(() => jest.clearAllMocks());

  it('features delegates to listFeatures', () => {
    catalog.listFeatures.mockReturnValue(['f']);
    expect(controller.features()).toEqual(['f']);
    expect(catalog.listFeatures).toHaveBeenCalled();
  });

  it('parameters delegates to listParameters', () => {
    catalog.listParameters.mockReturnValue(['p']);
    expect(controller.parameters()).toEqual(['p']);
    expect(catalog.listParameters).toHaveBeenCalled();
  });

  it('addons delegates to listAddons', () => {
    catalog.listAddons.mockReturnValue(['a']);
    expect(controller.addons()).toEqual(['a']);
    expect(catalog.listAddons).toHaveBeenCalled();
  });

  it('pricingRules delegates to listPricingRules', () => {
    catalog.listPricingRules.mockReturnValue(['r']);
    expect(controller.pricingRules()).toEqual(['r']);
    expect(catalog.listPricingRules).toHaveBeenCalled();
  });
});
