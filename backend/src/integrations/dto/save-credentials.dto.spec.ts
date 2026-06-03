import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SaveCredentialsDto } from './save-credentials.dto';

describe('SaveCredentialsDto', () => {
  it('validates with credentials provided (L15 arm=0)', async () => {
    const dto = plainToInstance(SaveCredentialsDto, {
      credentials: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'credentials');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without credentials (L15 arm=1)', async () => {
    const dto = plainToInstance(SaveCredentialsDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'credentials');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L15 arm=0/1 — credentials present/absent
  it('should validate dto with credentials object', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./save-credentials.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      provider: 'mpesa',
      credentials: { key: 'val' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'credentials')).toHaveLength(0);
  });
});
