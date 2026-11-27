import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ProviderCustodyDecisionListQueryDto } from './provider-custody.dto';

describe('provider custody decision list query', () => {
  it('coerces limit', () => {
    const dto = plainToInstance(ProviderCustodyDecisionListQueryDto, {
      limit: '10',
    });
    expect(dto.limit).toBe(10);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
