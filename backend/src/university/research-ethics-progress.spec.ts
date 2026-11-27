// BPB-RESEARCH-SUPERVISION FR-008 - progress check-ins at the programme frequency.
import {
  evaluateProgressCheckIn,
  type ProgressRule,
} from './research-ethics-progress.helper';

const T0 = Date.parse('2026-11-01T00:00:00Z');

describe('research supervision FR-008 progress check-ins at the programme frequency', () => {
  const rule: ProgressRule = {
    version: 'pg-progress-v2',
    frequencyDays: 21,
    minimumAudience: ['student_self', 'supervisor_assigned'],
  };
  const DAY = 24 * 60 * 60 * 1000;

  it('FR-008 schedules the next check-in at the programme frequency with no quarterly default', () => {
    expect(evaluateProgressCheckIn(rule, T0, T0)).toEqual({
      ok: true,
      dueAt: T0 + 21 * DAY,
      audience: ['student_self', 'supervisor_assigned'],
    });
  });

  it('FR-008 refuses to record progress when the programme has not configured a frequency', () => {
    expect(evaluateProgressCheckIn(null, null, T0)).toEqual({
      ok: false,
      code: 'RULE_NOT_CONFIGURED',
    });
    expect(
      evaluateProgressCheckIn({ ...rule, frequencyDays: null }, null, T0),
    ).toEqual({ ok: false, code: 'RULE_NOT_CONFIGURED' });
    expect(
      evaluateProgressCheckIn({ ...rule, frequencyDays: 90.5 }, null, T0),
    ).toEqual({ ok: false, code: 'RULE_NOT_CONFIGURED' });
  });
});
