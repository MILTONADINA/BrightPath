import type { tertiary_policy_facts } from '@prisma/client';
import {
  invalidPolicy,
  POLICY_FAMILIES,
  policyValues,
} from './registration-policies/policy-contract';
import { storedValues } from './registration-policies/policy-columns.helper';

export function registrationPolicyView(row: tertiary_policy_facts) {
  const family = POLICY_FAMILIES.find((value) => value === row.family);
  if (!family) return invalidPolicy();
  return {
    id: row.id,
    family: row.family,
    version: row.revision,
    state: row.kind,
    values: policyValues(family, storedValues(family, row)),
  };
}
