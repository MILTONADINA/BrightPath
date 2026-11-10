import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateLearnerOnboardingBatchDto,
  LEARNER_ONBOARDING_BATCH_MAX_ITEMS,
} from './learner-batch.dto';

// BP-LEARNER-ONBOARD-BATCH-001 (K14 ruling; O-22-5): at most 1,500 learners per
// batch, each with a client intent id, minimum data, no guardian or enrolment.
const INTENT = '3f2b8c1e-6a4d-4b7e-9c1f-2d5e8a7b9c01';

function row(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT,
    first_name: 'Amina',
    last_name: 'Okafor',
    admission_number: 'ADM-2026-001',
    date_of_birth: '2012-03-15',
    gender: 'female',
    ...overrides,
  };
}

function batch(count: number) {
  return { learners: Array.from({ length: count }, () => row()) };
}

describe('CreateLearnerOnboardingBatchDto', () => {
  it('bounds the batch at 1,500 learners', () => {
    expect(LEARNER_ONBOARDING_BATCH_MAX_ITEMS).toBe(1500);
  });

  it('accepts a batch of exactly 1,500 learners', async () => {
    const dto = plainToInstance(
      CreateLearnerOnboardingBatchDto,
      batch(LEARNER_ONBOARDING_BATCH_MAX_ITEMS),
    );
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a batch of 1,501 learners', async () => {
    const dto = plainToInstance(
      CreateLearnerOnboardingBatchDto,
      batch(LEARNER_ONBOARDING_BATCH_MAX_ITEMS + 1),
    );
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'learners')).toBeDefined();
  });

  it('rejects an empty batch', async () => {
    const dto = plainToInstance(CreateLearnerOnboardingBatchDto, {
      learners: [],
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'learners')).toBeDefined();
  });

  it('rejects a learner without a UUID intent id', async () => {
    const dto = plainToInstance(CreateLearnerOnboardingBatchDto, {
      learners: [row({ intent_id: 'not-a-uuid' })],
    });
    const errors = await validate(dto, { forbidUnknownValues: true });
    const nested = errors.flatMap((e) => e.children ?? []);
    expect(nested.find((e) => e.property === '0')).toBeDefined();
  });

  it('rejects an unknown gender and a blank first name', async () => {
    const dto = plainToInstance(CreateLearnerOnboardingBatchDto, {
      learners: [row({ gender: 'unknown' }), row({ first_name: '   ' })],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    const rowErrors = errors.flatMap((e) => e.children ?? []);
    expect(rowErrors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['0', '1']),
    );
  });
});
