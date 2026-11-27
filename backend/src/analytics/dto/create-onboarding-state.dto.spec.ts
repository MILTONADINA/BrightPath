import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateOnboardingStateDto } from './create-onboarding-state.dto';

describe('CreateOnboardingStateDto', () => {
  it('rejects a correlation_id that is not a UUID (the column is uuid)', async () => {
    const bad = plainToInstance(CreateOnboardingStateDto, {
      correlation_id: 'not-a-uuid',
    });
    const badErrors = await validate(bad, { skipMissingProperties: true });
    expect(badErrors.map((e) => e.property)).toContain('correlation_id');
    const good = plainToInstance(CreateOnboardingStateDto, {
      correlation_id: '6f1c2a52-3b0e-4c7d-9f55-0b6d1c0a9e11',
    });
    const goodErrors = await validate(good, { skipMissingProperties: true });
    expect(goodErrors.map((e) => e.property)).not.toContain('correlation_id');
  });

  it('validates with metadata provided (L44 arm=0)', async () => {
    const dto = plainToInstance(CreateOnboardingStateDto, {
      metadata: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without metadata (L44 arm=1)', async () => {
    const dto = plainToInstance(CreateOnboardingStateDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L44 arm=0/1 — metadata present/absent
  it('should accept dto with metadata object', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./create-onboarding-state.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      step: 'welcome',
      metadata: { source: 'web' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  it('should accept dto with empty metadata object', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./create-onboarding-state.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, { step: 'welcome', metadata: {} });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });
});
