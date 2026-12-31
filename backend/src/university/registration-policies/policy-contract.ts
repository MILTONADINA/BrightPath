import { UnprocessableEntityException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export const POLICY_FAMILIES = [
  'workload',
  'section',
  'browse',
  'waitlist',
  'registration',
  'late_transition',
] as const;
export type PolicyFamily = (typeof POLICY_FAMILIES)[number];
export type PolicyScope = {
  tenant_id: string;
  organization_id: string;
  family: PolicyFamily;
  programme_key: string;
};
export interface PolicyDraftInput {
  organization_id: string;
  family: PolicyFamily;
  programme_key: string;
  base_id: string | null;
  intent_id: string;
  reason: string;
  evidence: string[];
  effective_from: Date;
  effective_to: Date;
  values: Prisma.InputJsonObject;
}
export interface PolicyDecisionInput {
  organization_id: string;
  family: PolicyFamily;
  programme_key: string;
  base_id: string | null;
  draft_id: string;
  intent_id: string;
  reason: string;
  evidence: string[];
}
export function invalidPolicy(): never {
  throw new UnprocessableEntityException({ code: 'TERTIARY_POLICY_INVALID' });
}
export function text(value: unknown, max = 500): value is string {
  return (
    typeof value === 'string' && value.trim().length > 0 && value.length <= max
  );
}
export function strings(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 100 &&
    value.every((v) => text(v, 128)) &&
    new Set(value).size === value.length
  );
}
export function integer(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= 2147483647
  );
}
type FamilyValues = {
  workload: { max_courses: number; max_credit_hundredths: number };
  section: { mode: 'learner_choice' | 'administrator_placement' };
  browse: { categories: string[] };
  waitlist: { offer_expiry_hours: number };
  registration: {
    load_limits: Prisma.InputJsonObject;
    accommodation_authority: string | null;
  };
  late_transition: {
    transition_kinds: string[];
    academic_notation: string | null;
    notice_decision_required: boolean;
    refund_decision_required: boolean;
  };
};
export function policyValues<F extends PolicyFamily>(
  family: F,
  values: Prisma.JsonValue | Prisma.InputJsonObject,
): FamilyValues[F];
export function policyValues(
  family: PolicyFamily,
  values: Prisma.JsonValue | Prisma.InputJsonObject,
): Prisma.InputJsonObject {
  if (!values || typeof values !== 'object' || Array.isArray(values))
    invalidPolicy();
  const fields: Record<PolicyFamily, string[]> = {
    workload: ['max_courses', 'max_credit_hundredths'],
    section: ['mode'],
    browse: ['categories'],
    waitlist: ['offer_expiry_hours'],
    registration: ['load_limits', 'accommodation_authority'],
    late_transition: [
      'transition_kinds',
      'academic_notation',
      'notice_decision_required',
      'refund_decision_required',
    ],
  };
  if (
    !POLICY_FAMILIES.includes(family) ||
    Object.keys(values).length !== fields[family].length ||
    Object.keys(values).some((k) => !fields[family].includes(k))
  )
    invalidPolicy();
  switch (family) {
    case 'workload':
      if (
        !integer(values.max_courses) ||
        !integer(values.max_credit_hundredths)
      )
        invalidPolicy();
      break;
    case 'section':
      if (
        values.mode !== 'learner_choice' &&
        values.mode !== 'administrator_placement'
      )
        invalidPolicy();
      break;
    case 'browse':
      if (!strings(values.categories)) invalidPolicy();
      break;
    case 'waitlist':
      if (!integer(values.offer_expiry_hours)) invalidPolicy();
      break;
    case 'registration': {
      const limits = values.load_limits;
      if (
        !limits ||
        typeof limits !== 'object' ||
        Array.isArray(limits) ||
        Object.keys(limits).length === 0 ||
        Object.keys(limits).length > 100 ||
        Object.entries(limits).some(([k, v]) => !text(k, 64) || !integer(v)) ||
        (values.accommodation_authority !== null &&
          !text(values.accommodation_authority, 64))
      )
        invalidPolicy();
      break;
    }
    case 'late_transition':
      if (
        !strings(values.transition_kinds) ||
        values.transition_kinds.some((k) => k !== 'drop' && k !== 'swap') ||
        (values.academic_notation !== null &&
          !text(values.academic_notation, 64)) ||
        typeof values.notice_decision_required !== 'boolean' ||
        typeof values.refund_decision_required !== 'boolean'
      )
        invalidPolicy();
  }
  return values;
}
export function validateScope(
  input: Pick<PolicyDraftInput, 'family' | 'programme_key'>,
): void {
  if (!POLICY_FAMILIES.includes(input.family)) invalidPolicy();
  const programmeScoped = ['section', 'browse', 'waitlist'].includes(
    input.family,
  );
  if (
    programmeScoped
      ? !text(input.programme_key, 64)
      : input.programme_key !== ''
  )
    invalidPolicy();
}
export function validateEvidence(input: {
  reason: string;
  evidence: string[];
  intent_id: string;
}): void {
  if (
    !text(input.reason) ||
    !strings(input.evidence) ||
    !text(input.intent_id, 128)
  )
    invalidPolicy();
}
