import { plainToInstance } from 'class-transformer';
import { ProviderOperationListQueryDto } from './provider-money-messages-identity.dto';

describe('ProviderOperationListQueryDto', () => {
  it('coerces limit from a query string', () => {
    const dto = plainToInstance(ProviderOperationListQueryDto, {
      organization_id: '11111111-1111-4111-8111-111111111111',
      limit: '25',
    });
    expect(dto.limit).toBe(25);
  });
});
