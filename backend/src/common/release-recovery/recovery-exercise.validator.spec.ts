import { RELEASE_FAILURE_KINDS } from './failure-catalogue';
import {
  RECOVERY_EXERCISE_PHASES,
  validateProfileRecoveryExercise,
  type ProfileRecoveryExercise,
} from './recovery-exercise.validator';

function exercise(): Record<string, any> {
  const base = Date.parse('2026-06-01T00:00:00Z');
  return {
    exercise_id: 'ex-1',
    profile_id: 'prof-1',
    started_at: '2026-06-01T00:00:00Z',
    completed_at: '2026-06-01T08:00:00Z',
    failures_introduced: [...RELEASE_FAILURE_KINDS],
    phases: Object.fromEntries(
      RECOVERY_EXERCISE_PHASES.map((p, i) => [
        p,
        {
          completed_at: new Date(base + (i + 1) * 3_600_000).toISOString(),
          receipt_id: `rcpt-${p}`,
        },
      ]),
    ),
    approved_operations: ['a.read', 'b.read'],
    operations_enabled_during: ['a.read'],
    operations_enabled_after: ['a.read', 'b.read'],
    business_history: { before: 10, after: 12 },
    audit_history: { before: 5, after: 9 },
    user_notice_sent: true,
    operator_notice_sent: true,
    control_plane_observations: [
      {
        observed_at: '2026-06-01T01:00:00Z',
        status: 'UNREACHABLE',
        reported_profile_health: 'UNHEALTHY',
      },
      {
        observed_at: '2026-06-01T02:00:00Z',
        status: 'REACHABLE',
        reported_profile_health: 'HEALTHY',
      },
    ],
  };
}
const errors = (fn: (e: Record<string, any>) => void = () => undefined) => {
  const e = exercise();
  fn(e);
  return [
    ...validateProfileRecoveryExercise(e as ProfileRecoveryExercise).errors,
  ];
};

describe('validateProfileRecoveryExercise', () => {
  it('accepts a complete exercise: every failure, ordered receipted phases, nothing unapproved, history intact', () => {
    const v = validateProfileRecoveryExercise(
      exercise() as ProfileRecoveryExercise,
    );
    expect(v).toEqual({ valid: true, errors: [] });
    expect(Object.isFrozen(v)).toBe(true);
    expect(Object.isFrozen(v.errors)).toBe(true);
  });
  it.each<[string, (e: Record<string, any>) => void]>([
    ['no id', (e) => (e.exercise_id = '')],
    ['no profile', (e) => delete e.profile_id],
    ['failures not a list', (e) => (e.failures_introduced = 'all')],
    ['approved operations not a list', (e) => (e.approved_operations = null)],
    ['during not a list', (e) => (e.operations_enabled_during = undefined)],
    ['after not a list', (e) => (e.operations_enabled_after = {})],
    ['observations not a list', (e) => (e.control_plane_observations = 'x')],
    ['phases missing', (e) => delete e.phases],
    ['phases null', (e) => (e.phases = null)],
  ])('is malformed when %s', (_n, fn) => {
    expect(errors(fn)).toEqual(['EXERCISE_MALFORMED']);
  });
  it('a null exercise is malformed', () => {
    expect([...validateProfileRecoveryExercise(null as never).errors]).toEqual([
      'EXERCISE_MALFORMED',
    ]);
  });
  it('times must parse and not run backwards', () => {
    expect(errors((e) => (e.started_at = 'never'))).toContain(
      'EXERCISE_TIMES_INVALID',
    );
    expect(errors((e) => (e.completed_at = 'never'))).toContain(
      'EXERCISE_TIMES_INVALID',
    );
    expect(errors((e) => (e.completed_at = '2026-05-31T00:00:00Z'))).toContain(
      'EXERCISE_TIMES_INVALID',
    );
  });
  it('every catalogued failure kind must have been introduced', () => {
    expect(RELEASE_FAILURE_KINDS.length).toBeGreaterThan(0);
    expect(errors((e) => (e.failures_introduced = []))).toEqual(
      RELEASE_FAILURE_KINDS.map((k) => `FAILURE_NOT_EXERCISED:${k}`),
    );
    expect(errors((e) => e.failures_introduced.pop())).toEqual([
      `FAILURE_NOT_EXERCISED:${RELEASE_FAILURE_KINDS[RELEASE_FAILURE_KINDS.length - 1]}`,
    ]);
  });
  describe('phases', () => {
    it('each of the seven must be present', () => {
      expect(Array.from(RECOVERY_EXERCISE_PHASES).length).toBeGreaterThan(0);
      for (const phase of RECOVERY_EXERCISE_PHASES) {
        expect(errors((e) => delete e.phases[phase])).toEqual([
          `PHASE_MISSING:${phase}`,
        ]);
      }
    });
    it('each needs a receipt', () => {
      expect(errors((e) => (e.phases.RESTORATION.receipt_id = ' '))).toEqual([
        'PHASE_RECEIPT_MISSING:RESTORATION',
      ]);
    });
    it('each must complete inside the exercise window and in order', () => {
      expect(
        errors(
          (e) => (e.phases.DETECTION.completed_at = '2026-05-31T00:00:00Z'),
        ),
      ).toContain('PHASE_OUT_OF_ORDER:DETECTION');
      expect(
        errors(
          (e) => (e.phases.RESTORATION.completed_at = '2026-06-02T00:00:00Z'),
        ),
      ).toContain('PHASE_OUT_OF_ORDER:RESTORATION');
      expect(
        errors(
          (e) =>
            (e.phases.KEY_CATALOGUE_REPAIR.completed_at =
              e.phases.DETECTION.completed_at),
        ),
      ).toContain('PHASE_OUT_OF_ORDER:KEY_CATALOGUE_REPAIR');
      expect(
        errors((e) => (e.phases.EMERGENCY_SUSPENSION.completed_at = 'later')),
      ).toContain('PHASE_OUT_OF_ORDER:EMERGENCY_SUSPENSION');
    });
    it('simultaneous consecutive phases are in order', () => {
      expect(
        errors(
          (e) =>
            (e.phases.EMERGENCY_SUSPENSION.completed_at =
              e.phases.DETECTION.completed_at),
        ),
      ).toEqual([]);
    });
    it('an invalid start time disables the lower ordering bound but still bounds against completion', () => {
      expect(errors((e) => (e.started_at = 'never'))).toEqual([
        'EXERCISE_TIMES_INVALID',
      ]);
    });
  });
  it('an operation enabled during or after that was never approved is refused', () => {
    expect(
      errors((e) => e.operations_enabled_during.push('secret.write')),
    ).toEqual(['UNAPPROVED_OPERATION_ENABLED']);
    expect(
      errors((e) => e.operations_enabled_after.push('secret.write')),
    ).toEqual(['UNAPPROVED_OPERATION_ENABLED']);
    expect(errors((e) => (e.operations_enabled_after = []))).toEqual([]);
  });
  it('business and audit history must never shrink or be unreadable', () => {
    expect(
      errors((e) => (e.business_history = { before: 10, after: 9 })),
    ).toEqual(['BUSINESS_HISTORY_ERASED']);
    expect(errors((e) => (e.audit_history = { before: 5, after: 4 }))).toEqual([
      'AUDIT_HISTORY_ERASED',
    ]);
    expect(
      errors((e) => (e.business_history = { before: 10, after: 10 })),
    ).toEqual([]);
    for (const bad of [
      undefined,
      null,
      { before: 'x', after: 1 },
      { before: 1, after: 1.5 },
      { before: 1, after: NaN },
    ]) {
      expect(errors((e) => (e.audit_history = bad))).toEqual([
        'AUDIT_HISTORY_ERASED',
      ]);
    }
  });
  it('both notices must be sent, literally true', () => {
    expect(errors((e) => (e.user_notice_sent = false))).toEqual([
      'USER_NOTICE_MISSING',
    ]);
    expect(errors((e) => (e.operator_notice_sent = 'yes'))).toEqual([
      'OPERATOR_NOTICE_MISSING',
    ]);
  });
  it('a control-plane outage must have been exercised and reported unhealthy', () => {
    expect(errors((e) => (e.control_plane_observations = []))).toEqual([
      'CONTROL_PLANE_OUTAGE_NOT_EXERCISED',
    ]);
    expect(
      errors(
        (e) =>
          (e.control_plane_observations = [e.control_plane_observations[1]]),
      ),
    ).toEqual(['CONTROL_PLANE_OUTAGE_NOT_EXERCISED']);
    expect(
      errors(
        (e) =>
          (e.control_plane_observations[0].reported_profile_health = 'HEALTHY'),
      ),
    ).toEqual(['CONTROL_PLANE_UNAVAILABILITY_TREATED_AS_HEALTHY']);
  });
  it('reports every defect at once', () => {
    const all = errors((e) => {
      e.user_notice_sent = false;
      e.business_history = { before: 2, after: 1 };
      e.control_plane_observations = [];
    });
    expect(all).toEqual([
      'BUSINESS_HISTORY_ERASED',
      'USER_NOTICE_MISSING',
      'CONTROL_PLANE_OUTAGE_NOT_EXERCISED',
    ]);
  });
});
