import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataHealthQueryDto } from './auth-calendar-billing.dto';

describe('DataHealthQueryDto', () => {
  it('accepts an absent tenantId (optional)', async () => {
    const dto = plainToInstance(DataHealthQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts a valid uuid tenantId', async () => {
    const dto = plainToInstance(DataHealthQueryDto, {
      tenantId: '11111111-1111-4111-8111-111111111111',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-uuid tenantId', async () => {
    const dto = plainToInstance(DataHealthQueryDto, { tenantId: 'not-a-uuid' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].constraints).toHaveProperty('isUuid');
  });
});
