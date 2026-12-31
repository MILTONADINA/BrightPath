import type { research_policy_events } from '@prisma/client';
import {
  policyValues,
  type PolicyFamily,
  type PolicyValues,
} from './policy-values.helper';

/** The values of one policy are typed columns; `conflict` is `conflict_rule`. */
export function policyColumns(values: PolicyValues) {
  if (values.family === 'supervision_rules') {
    const { family: _family, conflict, ...rest } = values;
    return { ...rest, conflict_rule: conflict };
  }
  const { family: _family, ...rest } = values;
  return rest;
}

/** Re-validated on every read, so a row outside its family's shape never leaves. */
export function storedPolicyValues(
  family: PolicyFamily,
  row: research_policy_events,
): PolicyValues {
  return policyValues(family, { ...row, conflict: row.conflict_rule });
}
