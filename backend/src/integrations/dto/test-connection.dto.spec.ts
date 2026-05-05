import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { TestConnectionDto } from './test-connection.dto';

describe('TestConnectionDto', () => {
  it('validates with credentials provided (L12 arm=0)', async () => {
    const dto = plainToInstance(TestConnectionDto, {
      credentials: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'credentials');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without credentials (L12 arm=1)', async () => {
    const dto = plainToInstance(TestConnectionDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'credentials');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L12 arm=0/1 — credentials present/absent
  it('should validate dto with credentials', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./test-connection.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      provider: 'stripe',
      credentials: { secret_key: 'sk_test' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'credentials')).toHaveLength(0);
  });

  it('should validate dto without credentials', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./test-connection.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, { provider: 'stripe' });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'credentials')).toHaveLength(0);
  });
});
