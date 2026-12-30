/**
 * FR-005 / US-62.3: per-institution policy resolution.
 *
 * Pure functions, no I/O. Policy is resolved from the SUBJECT's current
 * relationship to the leaf and the policy version effective at the instant.
 * Institution type is deliberately not an input: a minor in a tertiary profile
 * and an adult without a guardian grant in a school profile both follow the
 * institution's current policy, never a taxonomy stereotype.
 */

/** Every element and field a publishable policy version must carry. */
export const REQUIRED_POLICY_FIELDS = {
  age: ['age_of_majority_years'],
  guardian: ['minor_requires_guardian', 'adult_guardian_access'],
  calendar: ['calendar_ref', 'timezone'],
  grading: ['grading_scheme_ref'],
  attendance: ['attendance_mode', 'notify_guardian_of_minor_absence'],
} as const;

export type PolicyElement = keyof typeof REQUIRED_POLICY_FIELDS;

export type PolicyDraft = Partial<
  Record<PolicyElement, Record<string, unknown> | undefined>
>;

/**
 * Names each missing element ("guardian") or field ("age.age_of_majority_years")
 * so the client can show exactly what is incomplete. Empty means complete.
 * No element has a code default: an absent value is missing, never assumed.
 */
export function findMissingPolicyElements(draft: PolicyDraft): string[] {
  const missing: string[] = [];
  for (const element of Object.keys(
    REQUIRED_POLICY_FIELDS,
  ) as PolicyElement[]) {
    const value = draft[element];
    if (!value) {
      missing.push(element);
      continue;
    }
    for (const field of REQUIRED_POLICY_FIELDS[element]) {
      const v = value[field];
      if (v === undefined || v === null || v === '') {
        missing.push(`${element}.${field}`);
      }
    }
  }
  return missing;
}

export interface PolicyVersionFacts {
  readonly version_no: number;
  readonly effective_from: Date;
  readonly effective_to: Date | null;
  readonly age_policy: { readonly age_of_majority_years: number };
  readonly guardian_policy: {
    readonly minor_requires_guardian: boolean;
    readonly adult_guardian_access: 'explicit_grant_only' | 'none';
  };
  readonly attendance_policy: {
    readonly attendance_mode: 'daily' | 'per_session';
    readonly notify_guardian_of_minor_absence: boolean;
  };
}

export interface SubjectRelationshipFacts {
  readonly dateOfBirth: Date | null;
  /** The subject's CURRENT relationship to this leaf (enrolment, staff, ...). */
  readonly relationship: {
    readonly kind: string;
    readonly active: boolean;
  } | null;
  /**
   * Current guardian relationship: for a minor, an active guardian link; for
   * an adult, the adult's own explicit grant. Absent means none.
   */
  readonly guardianGrant: { readonly active: boolean } | null;
}

export type PolicyResolution =
  | {
      readonly resolved: true;
      readonly policy_version_no: number;
      readonly is_minor: boolean;
      readonly guardian_required: boolean;
      readonly guardian_requirement_met: boolean;
      readonly guardian_access: 'allowed' | 'denied';
      readonly attendance_mode: 'daily' | 'per_session';
      readonly notify_guardian_of_absence: boolean;
    }
  | {
      readonly resolved: false;
      readonly reason:
        'no_current_relationship' | 'no_effective_policy' | 'age_unknown';
    };

/** The version whose window [from, min(to, next.from)) contains `at`. */
export function effectivePolicyVersion<T extends PolicyVersionFacts>(
  versions: readonly T[],
  at: Date,
): T | null {
  let chosen: T | null = null;
  for (const v of versions) {
    if (v.effective_from.getTime() > at.getTime()) continue;
    if (
      !chosen ||
      v.effective_from.getTime() > chosen.effective_from.getTime()
    ) {
      chosen = v;
    }
  }
  if (!chosen) return null;
  if (chosen.effective_to && chosen.effective_to.getTime() <= at.getTime()) {
    return null;
  }
  return chosen;
}

/** Whole years between birth and `at`, in UTC. */
export function ageInYears(dateOfBirth: Date, at: Date): number {
  let age = at.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    at.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (at.getUTCMonth() === dateOfBirth.getUTCMonth() &&
      at.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function resolvePolicyForSubject(
  versions: readonly PolicyVersionFacts[],
  subject: SubjectRelationshipFacts,
  at: Date,
): PolicyResolution {
  if (!subject.relationship?.active) {
    return { resolved: false, reason: 'no_current_relationship' };
  }
  const policy = effectivePolicyVersion(versions, at);
  if (!policy) return { resolved: false, reason: 'no_effective_policy' };
  if (!subject.dateOfBirth) return { resolved: false, reason: 'age_unknown' };

  const isMinor =
    ageInYears(subject.dateOfBirth, at) <
    policy.age_policy.age_of_majority_years;
  const grantActive = subject.guardianGrant?.active === true;
  const guardianRequired =
    isMinor && policy.guardian_policy.minor_requires_guardian;
  const guardianAccess = isMinor
    ? grantActive
    : policy.guardian_policy.adult_guardian_access === 'explicit_grant_only' &&
      grantActive;

  return {
    resolved: true,
    policy_version_no: policy.version_no,
    is_minor: isMinor,
    guardian_required: guardianRequired,
    guardian_requirement_met: !guardianRequired || grantActive,
    guardian_access: guardianAccess ? 'allowed' : 'denied',
    attendance_mode: policy.attendance_policy.attendance_mode,
    notify_guardian_of_absence:
      isMinor &&
      grantActive &&
      policy.attendance_policy.notify_guardian_of_minor_absence,
  };
}
