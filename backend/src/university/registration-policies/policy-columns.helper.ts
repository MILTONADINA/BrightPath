import type { Prisma, tertiary_policy_facts } from '@prisma/client';
import { policyValues, type PolicyFamily } from './policy-contract';

/** The ledger holds each rule value in its own typed column, never as JSON. */
export function policyColumns(
  family: PolicyFamily,
  values: Prisma.InputJsonObject,
) {
  switch (family) {
    case 'workload':
      return { ...policyValues('workload', values) };
    case 'section':
      return { section_mode: policyValues('section', values).mode };
    case 'browse':
      return { ...policyValues('browse', values) };
    case 'waitlist':
      return { ...policyValues('waitlist', values) };
    case 'registration': {
      const parsed = policyValues('registration', values);
      const limits = Object.entries(parsed.load_limits);
      return {
        load_kinds: limits.map(([kind]) => kind),
        load_maximums: limits.map(([, maximum]) => Number(maximum)),
        accommodation_authority: parsed.accommodation_authority,
      };
    }
    case 'late_transition':
      return { ...policyValues('late_transition', values) };
  }
}

/** The family's rule values, as published by the API and the projections. */
export function storedValues(
  family: PolicyFamily,
  row: tertiary_policy_facts,
): Prisma.InputJsonObject {
  switch (family) {
    case 'workload':
      return {
        max_courses: row.max_courses,
        max_credit_hundredths: row.max_credit_hundredths,
      };
    case 'section':
      return { mode: row.section_mode };
    case 'browse':
      return { categories: row.categories };
    case 'waitlist':
      return { offer_expiry_hours: row.offer_expiry_hours };
    case 'registration':
      return {
        load_limits: Object.fromEntries(
          row.load_kinds.map((kind, at) => [kind, row.load_maximums[at]]),
        ),
        accommodation_authority: row.accommodation_authority,
      };
    case 'late_transition':
      return {
        transition_kinds: row.transition_kinds,
        academic_notation: row.academic_notation,
        notice_decision_required: row.notice_decision_required,
        refund_decision_required: row.refund_decision_required,
      };
  }
}
