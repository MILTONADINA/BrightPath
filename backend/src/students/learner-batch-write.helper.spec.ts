import {
  decideLearnerOnboardingItem,
  type PreparedLearnerRow,
} from './learner-batch-write.helper';

// BP-LEARNER-ONBOARD-BATCH-001 per-item outcomes. A restart resends the same
// intents; an intent already recorded with the same payload is not created again.
function item(overrides: Partial<PreparedLearnerRow> = {}): PreparedLearnerRow {
  return {
    row: 0,
    intentId: '3f2b8c1e-6a4d-4b7e-9c1f-2d5e8a7b9c01',
    payloadDigest: 'digest-a',
    firstName: 'Amina',
    lastName: 'Okafor',
    admissionNumber: 'ADM-2026-001',
    gender: 'female',
    dateOfBirth: new Date('2012-03-15T00:00:00Z'),
    enrollmentDate: new Date('2026-11-09T00:00:00Z'),
    ...overrides,
  };
}

describe('decideLearnerOnboardingItem', () => {
  it('creates a learner for a new intent with a free admission number', () => {
    expect(decideLearnerOnboardingItem(item(), undefined, false)).toEqual({
      kind: 'create',
    });
  });

  it('reports already_recorded on restart when the intent has the same payload', () => {
    const decision = decideLearnerOnboardingItem(
      item({ row: 4 }),
      { payload_digest: 'digest-a', student_id: 'student-1' },
      // The recorded learner holds this admission number; that must not refuse a replay.
      true,
    );
    expect(decision).toEqual({
      kind: 'outcome',
      outcome: {
        row: 4,
        intent_id: '3f2b8c1e-6a4d-4b7e-9c1f-2d5e8a7b9c01',
        outcome: 'already_recorded',
        student_id: 'student-1',
      },
    });
  });

  it('refuses an intent reused with different learner data', () => {
    const decision = decideLearnerOnboardingItem(
      item(),
      { payload_digest: 'digest-b', student_id: 'student-1' },
      false,
    );
    expect(decision).toEqual({
      kind: 'outcome',
      outcome: expect.objectContaining({
        outcome: 'refused',
        reason: 'intent_conflict',
      }),
    });
  });

  it('refuses a new intent whose admission number a live learner holds', () => {
    const decision = decideLearnerOnboardingItem(
      item({ row: 2 }),
      undefined,
      true,
    );
    expect(decision).toEqual({
      kind: 'outcome',
      outcome: {
        row: 2,
        intent_id: '3f2b8c1e-6a4d-4b7e-9c1f-2d5e8a7b9c01',
        outcome: 'refused',
        reason: 'admission_number_taken',
      },
    });
  });
});
