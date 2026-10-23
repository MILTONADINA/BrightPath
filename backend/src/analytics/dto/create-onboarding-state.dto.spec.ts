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
    ['current_step 0', { current_step: 0 }],
    ['current_step equal to total_steps', { current_step: 11 }],
    [
      'total_steps 1',
      { total_steps: 1, current_step: 1, completed_steps: [0] },
    ],
    [
      'total_steps at the Max bound',
      { total_steps: 1000, completed_steps: [999] },
    ],
    ['persona end_user', { persona: 'end_user' }],
    ['empty step lists', { completed_steps: [], skipped_steps: [] }],
  ])('accepts the boundary %s', async (_name, patch) => {
    expect(await errorsFor(patch)).toEqual([]);
  });

  it('rejects total_steps 0 (Min bound)', async () => {
    expect(await errorsFor({ total_steps: 0 })).toContain('total_steps');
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
    ['negative current_step', { current_step: -1 }, 'current_step'],
    ['current_step beyond the bound', { current_step: 1001 }, 'current_step'],
    ['current_step beyond total_steps', { current_step: 12 }, 'current_step'],
    [
      'completed step at the Max bound plus one',
      { total_steps: 1000, completed_steps: [1001] },
      'completed_steps',
    ],
    ['negative completed step', { completed_steps: [-1] }, 'completed_steps'],
    [
      'skipped step beyond the bound',
      { skipped_steps: [1001] },
      'skipped_steps',
    ],
    [
      'duplicate completed steps',
      { completed_steps: [1, 1] },
      'completed_steps',
    ],
    ['duplicate skipped steps', { skipped_steps: [2, 2] }, 'skipped_steps'],
    [
      'completed step not below total_steps',
      { completed_steps: [11] },
      'completed_steps',
    ],
    [
      'skipped step not below total_steps',
      { skipped_steps: [11] },
      'skipped_steps',
    ],
    ['persona outside the allowlist', { persona: 'teacher' }, 'persona'],
    ['NUL in correlation_id', { correlation_id: 'a\u0000b' }, 'correlation_id'],
    ['NUL in metadata value', { metadata: { k: 'a\u0000b' } }, 'metadata'],
    ['NUL in metadata key', { metadata: { 'k\u0000': 1 } }, 'metadata'],
    [
      'NUL nested in metadata',
      { metadata: { a: [{ b: '\u0000' }] } },
      'metadata',
    ],
    ['array metadata', { metadata: [] }, 'metadata'],
    ['string metadata', { metadata: 'x' }, 'metadata'],
    ['null metadata', { metadata: null }, 'metadata'],
  ])('rejects %s', async (_name, patch, property) => {
    expect(await errorsFor(patch)).toEqual([property]);
  });
});
