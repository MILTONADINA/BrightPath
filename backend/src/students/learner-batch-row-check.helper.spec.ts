import { BadRequestException } from '@nestjs/common';
import {
  checkLearnerBatchWithinBatch,
  learnerOnboardingPayloadDigest,
  rejectLearnerBatch,
} from './learner-batch-row-check.helper';
import type { LearnerOnboardingRowDto } from './dto/learner-batch.dto';

// BP-LEARNER-ONBOARD-BATCH-001: a request that repeats an intent or admission
// number is ambiguous and is rejected whole, before anything is written.
const A = '3f2b8c1e-6a4d-4b7e-9c1f-2d5e8a7b9c01';
const B = '3f2b8c1e-6a4d-4b7e-9c1f-2d5e8a7b9c02';

function row(
  overrides: Partial<LearnerOnboardingRowDto> = {},
): LearnerOnboardingRowDto {
  return {
    intent_id: A,
    first_name: 'Amina',
    last_name: 'Okafor',
    admission_number: 'ADM-2026-001',
    date_of_birth: '2012-03-15',
    gender: 'female',
    ...overrides,
  };
}

describe('checkLearnerBatchWithinBatch', () => {
  it('accepts distinct intents and admission numbers', () => {
    expect(
      checkLearnerBatchWithinBatch([
        row(),
        row({ intent_id: B, admission_number: 'ADM-2026-002' }),
      ]),
    ).toEqual([]);
  });

  it('flags a repeated intent id on the later row, ignoring case', () => {
    const errors = checkLearnerBatchWithinBatch([
      row(),
      row({ intent_id: A.toUpperCase(), admission_number: 'ADM-2026-002' }),
    ]);
    expect(errors).toEqual([
      expect.objectContaining({ row: 1, field: 'intent_id' }),
    ]);
  });

  it('flags a repeated admission number after normalisation', () => {
    const errors = checkLearnerBatchWithinBatch([
      row(),
      row({ intent_id: B, admission_number: '  ADM-2026-001  ' }),
    ]);
    expect(errors).toEqual([
      expect.objectContaining({ row: 1, field: 'admission_number' }),
    ]);
  });
});

describe('learnerOnboardingPayloadDigest', () => {
  it('is stable for the same learner data', () => {
    expect(learnerOnboardingPayloadDigest(row(), '2012-03-15')).toBe(
      learnerOnboardingPayloadDigest(row(), '2012-03-15'),
    );
  });

  it('changes when any committed field changes, so a reused intent cannot pass as a replay', () => {
    const base = learnerOnboardingPayloadDigest(row(), '2012-03-15');
    expect(
      learnerOnboardingPayloadDigest(row({ gender: 'male' }), '2012-03-15'),
    ).not.toBe(base);
    expect(learnerOnboardingPayloadDigest(row(), '2012-03-16')).not.toBe(base);
    expect(
      learnerOnboardingPayloadDigest(
        row({ admission_number: 'ADM-2026-009' }),
        '2012-03-15',
      ),
    ).not.toBe(base);
  });

  it('treats surrounding whitespace in names as the same learner', () => {
    expect(
      learnerOnboardingPayloadDigest(
        row({ first_name: ' Amina ' }),
        '2012-03-15',
      ),
    ).toBe(learnerOnboardingPayloadDigest(row(), '2012-03-15'));
  });
});

describe('rejectLearnerBatch', () => {
  it('throws a 400 that lists every row error and writes nothing', () => {
    const errors = [{ row: 3, field: 'date_of_birth', message: 'bad' }];
    expect(() => rejectLearnerBatch(errors)).toThrow(BadRequestException);
    try {
      rejectLearnerBatch(errors);
    } catch (error) {
      expect((error as BadRequestException).getResponse()).toEqual(
        expect.objectContaining({ errors }),
      );
    }
  });
});
