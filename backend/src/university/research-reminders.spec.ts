// BPB-RESEARCH-SUPERVISION FR-019 / US-77.11 - reminders and delivery separation.
import {
  academicFindingFor,
  evaluateReminderDispatch,
  recordReminderDelivery,
  REMINDER_DELIVERY_FAILED_METRIC,
  type ReminderRule,
} from './research-reminders.helper';

const rule: ReminderRule = {
  ruleId: 'thesis-due-1',
  version: 'pg-reminder-v1',
  dueWork: 'thesis_submission',
  leadDays: 14,
};
const consented = {
  recipientId: 'student-1',
  consentActive: true,
  consentPurpose: 'reminder' as const,
};

describe('research supervision FR-019 reminder dispatch rules', () => {
  it('FR-019 dispatches a reminder for an exact approved due-work rule to a consented recipient', () => {
    expect(evaluateReminderDispatch(rule, consented)).toEqual({
      dispatch: true,
      ruleVersion: 'pg-reminder-v1',
    });
  });

  it('FR-019 denies dispatch after consent is withdrawn, and for a wrong purpose', () => {
    expect(
      evaluateReminderDispatch(rule, { ...consented, consentActive: false }),
    ).toEqual({
      dispatch: false,
      code: 'CONSENT_REQUIRED',
    });
    expect(
      evaluateReminderDispatch(rule, { ...consented, consentPurpose: 'other' }),
    ).toEqual({
      dispatch: false,
      code: 'PURPOSE_MISMATCH',
    });
  });

  it('FR-019 never dispatches without a configured programme cadence (no default)', () => {
    expect(evaluateReminderDispatch(null, consented)).toEqual({
      dispatch: false,
      code: 'RULE_NOT_CONFIGURED',
    });
    expect(
      evaluateReminderDispatch({ ...rule, leadDays: null }, consented),
    ).toEqual({
      dispatch: false,
      code: 'RULE_NOT_CONFIGURED',
    });
  });
});

describe('research supervision US-77.11 delivery failure is never noncompliance', () => {
  it('US-77.11 records a failed thesis reminder as a delivery failure with no academic finding', () => {
    const state = recordReminderDelivery('failed');
    expect(state).toBe('delivery_failed');
    expect(academicFindingFor(state)).toBeNull();
  });

  it('US-77.11 keeps the delivered outcome free of findings and names a separate delivery metric', () => {
    expect(academicFindingFor(recordReminderDelivery('delivered'))).toBeNull();
    expect(REMINDER_DELIVERY_FAILED_METRIC).toBe(
      'reminder_delivery_failed_total',
    );
  });
});
