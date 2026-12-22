import 'reflect-metadata';
import {
  OperatorGrantPriceListAuthority,
  PRICE_LIST_AUTHORITY,
} from './price-list-authority';
import { ApprovedPriceReader } from './approved-price.reader';
import { PlatformPricingModule } from './platform-pricing.module';

describe('PlatformPricingModule', () => {
  const declared = (key: string) =>
    Reflect.getMetadata(key, PlatformPricingModule) as unknown[];

  it('binds the authority to the operator-grant adapter and exports the billing reader', () => {
    expect(declared('providers')).toContainEqual({
      provide: PRICE_LIST_AUTHORITY,
      useClass: OperatorGrantPriceListAuthority,
    });
    expect(declared('exports')).toEqual([ApprovedPriceReader]);
  });
});
