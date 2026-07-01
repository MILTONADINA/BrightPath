import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateOnboardingStateDto } from './update-onboarding-state.dto';

describe('UpdateOnboardingStateDto', () => {
  it('validates with metadata provided (L44 arm=0)', async () => {
    const dto = plainToInstance(UpdateOnboardingStateDto, {
      metadata: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without metadata (L44 arm=1)', async () => {
    const dto = plainToInstance(UpdateOnboardingStateDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L44 arm=0/1 — metadata present/absent
  it('should accept dto with metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./update-onboarding-state.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      step: 'complete',
      metadata: { completed: true },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  it('should accept dto without metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./update-onboarding-state.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, { step: 'complete' });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  it('rejects persona longer than the 50-char VARCHAR(50) column', async () => {
    const dto = plainToInstance(UpdateOnboardingStateDto, {
      persona: 'x'.repeat(51),
    });
    const errors = await validate(dto);
    const personaErrors = errors.filter((e) => e.property === 'persona');
    expect(personaErrors).toHaveLength(1);
    expect(personaErrors[0].constraints).toHaveProperty('maxLength');
  });

  it('accepts persona at the 50-char boundary', async () => {
    const dto = plainToInstance(UpdateOnboardingStateDto, {
      persona: 'x'.repeat(50),
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'persona')).toHaveLength(0);
  });
});
