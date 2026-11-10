import {
  chunkLearnerRows,
  LEARNER_ONBOARDING_CHUNK_SIZE,
  prepareLearnerRows,
  summarizeLearnerOnboarding,
} from './learner-batch-plan.helper';
import { learnerOnboardingPayloadDigest } from './learner-batch-row-check.helper';
import type { LearnerOnboardingRowDto } from './dto/learner-batch.dto';

// BP-LEARNER-ONBOARD-BATCH-001: bounded commit chunks, prepared rows, and the
// per-item result list a client uses to resume.
const INTENT = '3F2B8C1E-6A4D-4B7E-9C1F-2D5E8A7B9C01';

function row(
  overrides: Partial<LearnerOnboardingRowDto> = {},
): LearnerOnboardingRowDto {
  return {
    intent_id: INTENT,
    first_name: ' Amina ',
    last_name: 'Okafor',
    admission_number: '  ADM-2026-001 ',
    date_of_birth: '2012-03-15',
    gender: 'female',
    ...overrides,
  };
}

describe('chunkLearnerRows', () => {
  it('splits into bounded chunks, last one short', () => {
    const sizes = chunkLearnerRows(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
      5,
    ).map((c) => c.length);
    expect(sizes).toEqual([5, 5, 3]);
  });

  it('returns no chunks for an empty batch', () => {
    expect(chunkLearnerRows([], LEARNER_ONBOARDING_CHUNK_SIZE)).toEqual([]);
  });

  it('keeps a 1,500-learner batch to bounded transactions', () => {
    const items = Array.from({ length: 1500 }, (_, i) => i);
    const chunks = chunkLearnerRows(items, LEARNER_ONBOARDING_CHUNK_SIZE);
    expect(chunks.length).toBe(1500 / LEARNER_ONBOARDING_CHUNK_SIZE);
    expect(chunks.every((c) => c.length <= LEARNER_ONBOARDING_CHUNK_SIZE)).toBe(
      true,
    );
    expect(chunks.flat()).toEqual(items);
  });
});

describe('prepareLearnerRows', () => {
  it('normalises intent, names and admission number and digests the request data', () => {
    const dates = new Map([
      [
        0,
        {
          dateOfBirth: new Date('2012-03-15T00:00:00Z'),
          enrollmentDate: new Date('2026-11-09T00:00:00Z'),
        },
      ],
    ]);
    const [prepared] = prepareLearnerRows([row()], dates);
    expect(prepared).toEqual({
      row: 0,
      intentId: INTENT.toLowerCase(),
      payloadDigest: learnerOnboardingPayloadDigest(row(), '2012-03-15'),
      firstName: 'Amina',
      lastName: 'Okafor',
      admissionNumber: 'ADM-2026-001',
      gender: 'female',
      dateOfBirth: new Date('2012-03-15T00:00:00Z'),
      enrollmentDate: new Date('2026-11-09T00:00:00Z'),
    });
  });

  it('refuses to prepare a row that was not date-validated', () => {
    expect(() => prepareLearnerRows([row()], new Map())).toThrow(
      'Learner batch row was not validated',
    );
  });
});

describe('summarizeLearnerOnboarding', () => {
  it('counts each outcome and returns learners in request order', () => {
    const summary = summarizeLearnerOnboarding([
      {
        row: 2,
        intent_id: 'c',
        outcome: 'refused',
        reason: 'seat_quota_exhausted',
      },
      { row: 0, intent_id: 'a', outcome: 'created', student_id: 's1' },
      { row: 1, intent_id: 'b', outcome: 'already_recorded', student_id: 's2' },
    ]);
    expect(summary).toEqual({
      created: 1,
      already_recorded: 1,
      refused: 1,
      learners: [
        { row: 0, intent_id: 'a', outcome: 'created', student_id: 's1' },
        {
          row: 1,
          intent_id: 'b',
          outcome: 'already_recorded',
          student_id: 's2',
        },
        {
          row: 2,
          intent_id: 'c',
          outcome: 'refused',
          reason: 'seat_quota_exhausted',
        },
      ],
    });
  });
});
