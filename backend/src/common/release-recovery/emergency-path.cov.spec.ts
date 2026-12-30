import {
  decideEmergencyAction,
  type EmergencyActionRequest,
} from './emergency-path.helper';

const NOW = Date.parse('2026-11-12T12:00:00.000Z');
const req = (
  over: Partial<EmergencyActionRequest> = {},
): EmergencyActionRequest =>
  ({
    kind: 'DISABLE_OPERATIONS',
    intent_id: 'i1',
    profile_id: 'p1',
    reason_code: 'incident',
    current_operations: ['op.a', 'op.b'],
    operations_to_disable: ['op.a'],
    review_by: '2026-11-13T12:00:00.000Z',
    ...over,
  }) as EmergencyActionRequest;

describe('decideEmergencyAction coverage gaps', () => {
  it('refuses a null request and an unknown kind as malformed', () => {
    expect(decideEmergencyAction(null as never, NOW)).toMatchObject({
      accepted: false,
      refusal: 'REQUEST_MALFORMED',
    });
    expect(
      decideEmergencyAction(req({ kind: 'RESUME' as never }), NOW),
    ).toMatchObject({
      accepted: false,
      refusal: 'REQUEST_MALFORMED',
    });
  });

  it('refuses when the clock is unavailable', () => {
    expect(decideEmergencyAction(req(), Number.NaN)).toMatchObject({
      accepted: false,
      refusal: 'CLOCK_UNAVAILABLE',
    });
  });

  it('refuses a review date beyond the policy window but accepts one inside it', () => {
    expect(
      decideEmergencyAction(req(), NOW, { max_review_window_ms: 1000 }),
    ).toMatchObject({
      accepted: false,
      refusal: 'REVIEW_BY_EXCEEDS_POLICY_WINDOW',
    });
    expect(
      decideEmergencyAction(req(), new Date(NOW), {
        max_review_window_ms: 48 * 3600 * 1000,
      }),
    ).toMatchObject({
      accepted: true,
      review_policy_approved: true,
    });
  });

  it('suspends the whole profile, removing every current operation', () => {
    const d = decideEmergencyAction(
      req({ kind: 'SUSPEND_PROFILE', operations_to_disable: undefined }),
      NOW,
    );
    expect(d).toMatchObject({
      accepted: true,
      removed_operations: ['op.a', 'op.b'],
      remaining_operations: [],
      review_policy_approved: false,
      activates: false,
    });
  });

  it('refuses to disable an operation that is not enabled, or nothing at all', () => {
    expect(
      decideEmergencyAction(req({ operations_to_disable: ['op.zzz'] }), NOW),
    ).toMatchObject({
      accepted: false,
      refusal: 'OPERATION_NOT_CURRENTLY_ENABLED',
    });
    expect(
      decideEmergencyAction(req({ operations_to_disable: [] }), NOW),
    ).toMatchObject({
      accepted: false,
      refusal: 'NOTHING_TO_REMOVE',
    });
  });
});
