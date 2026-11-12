/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION D2 - policy-bound transitions (FR-001,
 * US-84.1). Pure: no Prisma, no Nest, no clock.
 *
 * Every dependent transition names the approved policies it needs. A policy
 * that is absent from the profile, or whose version the caller supplied is no
 * longer the current published one, refuses the transition and NAMES the
 * policy. No country or numeric example supplies a replacement: there is no
 * default value anywhere in this file or in the policy bodies it validates.
 */

export const TERTIARY_FEATURE = 'BPB-TERTIARY-ADMISSION-PROGRESSION';

export const TERTIARY_POLICY_KINDS = [
  'qualification',
  'programme',
  'grading',
  'award',
  'fee',
  'accommodation',
  'examination',
  'waitlist',
  'standing',
  'deferral',
  'clearance',
  'admission_number_format',
  'alumni_invitation',
] as const;
export type TertiaryPolicyKind = (typeof TERTIARY_POLICY_KINDS)[number];

/** Transition -> the approved policies that must exist before it may run. */
export const TERTIARY_TRANSITIONS = {
  'admission.review': ['qualification', 'programme'],
  'admission.equivalency': ['qualification', 'programme'],
  'admission.waitlist': ['waitlist', 'programme'],
  'enrolment.commit': ['programme', 'fee', 'accommodation'],
  'enrolment.identifier': ['admission_number_format'],
  'progression.standing': ['grading', 'examination', 'standing'],
  'deferral.decide': ['deferral', 'programme'],
  'deferral.reinstate': ['deferral', 'programme'],
  'clearance.restrict': ['clearance'],
  'award.classify': ['grading', 'award'],
  'award.record': ['award'],
  'certificate.issue': ['award'],
  'alumni.invite': ['alumni_invitation'],
} as const satisfies Record<string, readonly TertiaryPolicyKind[]>;
export type TertiaryTransition = keyof typeof TERTIARY_TRANSITIONS;

export interface TertiaryPolicyRef {
  id: string;
  version_no: number;
  status: 'published' | 'superseded';
  body: Record<string, unknown>;
}
/** The approved profile: the current policy per kind, when one exists. */
export type TertiaryProfile = Partial<
  Record<TertiaryPolicyKind, TertiaryPolicyRef>
>;
/** Policy version ids a caller saw and decided against (exact-version rule). */
export type SuppliedPolicyVersions = Partial<
  Record<TertiaryPolicyKind, string>
>;

export type PolicyVerdict =
  | { ok: true; policies: Record<string, TertiaryPolicyRef> }
  | { ok: false; reason: 'missing' | 'stale'; policy: TertiaryPolicyKind };

/** `policyForTransition(transition, profile)` of the spec's D2 helper list. */
export function policyForTransition(
  transition: TertiaryTransition,
  profile: TertiaryProfile,
  supplied: SuppliedPolicyVersions = {},
): PolicyVerdict {
  const policies: Record<string, TertiaryPolicyRef> = {};
  for (const kind of TERTIARY_TRANSITIONS[transition]) {
    const current = profile[kind];
    if (!current || current.status !== 'published') {
      return { ok: false, reason: 'missing', policy: kind };
    }
    const named = supplied[kind];
    if (named !== undefined && named !== current.id) {
      return { ok: false, reason: 'stale', policy: kind };
    }
    policies[kind] = current;
  }
  return { ok: true, policies };
}

/** Standalone lifecycle ids a reconciliation must keep traceable (FR-001). */
export const TERTIARY_STANDALONE_IDS = {
  admission: 'BP-BLUEPRINT-0546-001',
  enrolment: 'BP-BLUEPRINT-0547-001',
  progression: 'BP-BLUEPRINT-0550-001',
} as const;

/** Coverage validation: a family label must not hide a missing outcome. */
export function validateReconciliationCoverage(ids: readonly string[]): {
  ok: boolean;
  missing: string[];
} {
  const present = new Set(ids);
  const missing = Object.values(TERTIARY_STANDALONE_IDS).filter(
    (id) => !present.has(id),
  );
  return { ok: missing.length === 0, missing };
}
