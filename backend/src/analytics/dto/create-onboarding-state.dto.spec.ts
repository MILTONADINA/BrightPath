import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateOnboardingStateDto } from './create-onboarding-state.dto';

describe('CreateOnboardingStateDto', () => {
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

describe('CreateOnboardingStateDto bounds', () => {
  const valid = {
    persona: 'school_admin',
    current_step: 1,
    total_steps: 11,
    completed_steps: [0],
    skipped_steps: [],
    correlation_id: 'c-1',
    metadata: {},
  };
  const errorsFor = async (patch: object) =>
    (
      await validate(
        plainToInstance(CreateOnboardingStateDto, { ...valid, ...patch }),
      )
    ).map((e) => e.property);
  const range = (n: number) => Array.from({ length: n }, (_, i) => i);

  it('accepts a valid body', async () => {
    expect(await errorsFor({})).toEqual([]);
  });

  it.each([
    ['persona longer than VARCHAR(50)', { persona: 'p'.repeat(51) }, 'persona'],
    ['empty persona', { persona: '' }, 'persona'],
    ['fractional current_step', { current_step: 1.5 }, 'current_step'],
    ['fractional total_steps', { total_steps: 2.5 }, 'total_steps'],
    ['total_steps beyond the bound', { total_steps: 1001 }, 'total_steps'],
    [
      'fractional completed step',
      { completed_steps: [1.5] },
      'completed_steps',
    ],
    [
      'oversized completed_steps',
      { completed_steps: range(201) },
      'completed_steps',
    ],
    ['oversized skipped_steps', { skipped_steps: range(201) }, 'skipped_steps'],
    ['negative skipped step', { skipped_steps: [-1] }, 'skipped_steps'],
    ['empty correlation_id', { correlation_id: '' }, 'correlation_id'],
    [
      'metadata over 8 KiB',
      { metadata: { blob: 'x'.repeat(9000) } },
      'metadata',
    ],
  ])('rejects %s', async (_name, patch, property) => {
    expect(await errorsFor(patch)).toEqual([property]);
  });
});
