import { plainToInstance } from 'class-transformer';
import { ProviderDataExchangeListQueryDto } from './provider-data-exchange-list.dto';

describe('ProviderDataExchangeListQueryDto', () => {
  it('coerces limit', () => {
    expect(
      plainToInstance(ProviderDataExchangeListQueryDto, { limit: '15' }).limit,
    ).toBe(15);
  });
});
