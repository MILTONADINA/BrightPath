import 'reflect-metadata';
import { TenancyLifecycleAuthority } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { PRICE_LIST_AUTHORITY } from './price-list-authority';
import { ApprovedPriceReader } from './approved-price.reader';
import { PlatformPricingModule } from './platform-pricing.module';

describe('PlatformPricingModule', () => {
  const declared = (key: string) =>
    Reflect.getMetadata(key, PlatformPricingModule) as unknown[];

  it('binds the commercial offer authority itself and exports the billing reader', () => {
    expect(declared('providers')).toContainEqual({
      provide: PRICE_LIST_AUTHORITY,
      useExisting: TenancyLifecycleAuthority,
    });
    expect(declared('exports')).toEqual([ApprovedPriceReader]);
  });
});
