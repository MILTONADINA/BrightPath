/** Legacy NULL predates the column default and is canonically enabled. */
export function enabledFeeReminderRuleWhere() {
  return {
    OR: [{ is_active: true }, { is_active: null }],
  };
}
