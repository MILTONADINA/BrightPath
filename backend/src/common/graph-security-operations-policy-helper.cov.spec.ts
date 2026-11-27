import {
  bindVisitorIdentity,
  evaluateRoundCompletion,
  parseRoundCompletionRule,
  retentionExpiryFrom,
  type RoundCompletionInput,
} from './graph-security-operations-policy-helper';

const START = new Date('2026-03-02T08:00:00Z');
const END = new Date('2026-03-02T09:00:00Z');

const round = (
  rule: RoundCompletionInput['rule'],
  observation: { capturedAt: Date; late?: boolean; locationPresent?: boolean },
) =>
  evaluateRoundCompletion({
    requiredCheckpoints: ['gate'],
    windowStart: START,
    windowEnd: END,
    rule,
    observations: [
      {
        checkpoint: 'gate',
        locationPresent: true,
        late: false,
        ...observation,
      },
    ],
  });

describe('security operations policy remaining branches', () => {
  it('names the required identity fields a visitor entry omits', () => {
    expect(
      bindVisitorIdentity(
        { phone: ' ' },
        {
          version: 1,
          requiredFields: ['phone', 'email'],
          retentionClass: 'standard',
          dayBoundaryMinutes: 0,
        },
      ),
    ).toEqual({
      ok: false,
      refusal: 'identity_required',
      fields: ['phone', 'email'],
    });
  });

  it('falls back to the strict rule unless every flag is a boolean', () => {
    const strict = parseRoundCompletionRule(null);
    expect(
      parseRoundCompletionRule({
        requireLocationFix: true,
        requireCaptureInWindow: 'yes',
        allowLate: false,
      }),
    ).toEqual(strict);
    expect(
      parseRoundCompletionRule({
        requireLocationFix: false,
        requireCaptureInWindow: false,
        allowLate: true,
      }),
    ).toEqual({
      requireLocationFix: false,
      requireCaptureInWindow: false,
      allowLate: true,
    });
  });

  it('flags a checkpoint captured outside the window when the rule requires it inside', () => {
    const rule = {
      requireLocationFix: false,
      requireCaptureInWindow: true,
      allowLate: true,
    };
    expect(
      round(rule, { capturedAt: new Date('2026-03-02T09:00:01Z') }),
    ).toMatchObject({
      state: 'flagged',
      nonQualifying: ['gate'],
    });
    expect(
      round(rule, { capturedAt: new Date('2026-03-02T07:59:59Z') }).state,
    ).toBe('flagged');
    expect(round(rule, { capturedAt: START }).state).toBe('completed');
  });

  it('flags a late capture unless late captures are allowed', () => {
    const at = new Date('2026-03-02T08:30:00Z');
    const base = { requireLocationFix: false, requireCaptureInWindow: false };
    expect(
      round({ ...base, allowLate: false }, { capturedAt: at, late: true })
        .state,
    ).toBe('flagged');
    expect(
      round({ ...base, allowLate: true }, { capturedAt: at, late: true }).state,
    ).toBe('completed');
  });

  it('computes retention expiry only from a valid positive whole-day period', () => {
    const created = new Date('2026-03-01T00:00:00Z');
    expect(retentionExpiryFrom(created, null)).toBeNull();
    expect(retentionExpiryFrom(created, { period_days: 0 })).toBeNull();
    expect(retentionExpiryFrom(created, { period_days: 1.5 })).toBeNull();
    expect(retentionExpiryFrom(created, { period_days: 30 })).toEqual(
      new Date('2026-03-31T00:00:00Z'),
    );
  });
});
