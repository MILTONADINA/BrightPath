import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { LogEntitlementDenialDto } from './log-denial.dto';

describe('LogEntitlementDenialDto', () => {
  it('validates with metadata provided (L24 arm=0)', async () => {
    const dto = plainToInstance(LogEntitlementDenialDto, {
      metadata: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without metadata (L24 arm=1)', async () => {
    const dto = plainToInstance(LogEntitlementDenialDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L24 arm=0/1 — metadata present/absent
  it('should accept dto with metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./log-denial.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      feature: 'export',
      tenant_id: 't1',
      metadata: { reason: 'limit reached' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  it('should accept dto without metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./log-denial.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      feature: 'export',
      tenant_id: 't1',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });
});
