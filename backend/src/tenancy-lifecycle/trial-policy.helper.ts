import type { TrialPolicy } from './trial-lifecycle.port';

/** Version 1 of `school_trial_lifecycle.policy` (FR-008). */
export function requireTrialPolicy(policy: TrialPolicy): void {
  if (
    !policy.version ||
    !Number.isInteger(policy.offerVersion) ||
    policy.offerVersion < 1 ||
    !Number.isInteger(policy.graceDays) ||
    policy.graceDays < 0 ||
    policy.graceDays > 366 ||
    !Number.isInteger(policy.smsAllowance) ||
    policy.smsAllowance < 0 ||
    ![...policy.trialReminderDays, ...policy.renewalReminderDays].every(
      (day) => Number.isInteger(day) && day >= 0 && day <= 366,
    )
  ) {
    throw new Error('TRIAL_POLICY_UNAVAILABLE');
  }
}
