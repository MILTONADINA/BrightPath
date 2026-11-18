/**
 * FR-013 / FR-025: reminders are disabled by default. Only an explicit
 * `is_active = true` counts as an enabled rule; a legacy NULL (rows that
 * predate the column default) is NOT enabled. Migration
 * 18_finance_legacy_defaults sets the column default to false.
 *
 * Being enabled is necessary but never sufficient: dispatch is additionally
 * gated by `assertFeeReminderDispatchPermitted` (approved reminder policy).
 */
export function enabledFeeReminderRuleWhere() {
  return { is_active: true };
}

/** Read-model value of a rule's enabled flag: NULL is disabled. */
export function feeReminderRuleEnabled(isActive: boolean | null): boolean {
  return isActive === true;
}
