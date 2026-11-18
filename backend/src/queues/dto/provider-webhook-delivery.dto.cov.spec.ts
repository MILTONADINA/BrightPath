import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ProviderSandboxRecordsQueryDto } from './provider-webhook-delivery.dto';

describe('sandbox records query', () => {
  it('coerces limit', () => {
    const dto = plainToInstance(ProviderSandboxRecordsQueryDto, { limit: '5' });
    expect(dto.limit).toBe(5);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
