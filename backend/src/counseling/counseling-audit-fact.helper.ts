/**
 * The audit fact of every counseling read, write and denial (FR-008,
 * BP-AUDIT-WRITE-001). A fact carries the partition (category), the scope class,
 * and the purpose under which the operation ran (the capability id, or the
 * assignment/system purpose of an internal job). It never carries note text, a
 * risk label, a learner id or any free text: every value is a closed code, a
 * number or a boolean, and a string that is not a closed code is replaced by
 * REDACTED before the fact leaves this helper.
 */

/** The counseling partitions (FR-002 keeps them separate; FR-008 names them). */
export const COUNSELING_AUDIT_CATEGORY = {
  REFERRAL: 'referral',
  CASE: 'case',
  NOTE: 'note',
  SUPPORT_PLAN: 'support_plan',
  SAFETY_ACTION: 'safety_action',
  DISCLOSURE: 'disclosure',
  SAFEGUARDING: 'safeguarding',
  POLICY: 'policy',
  SESSION: 'session',
  WELFARE: 'welfare',
  STATISTICS: 'statistics',
} as const;

export type CounselingAuditCategory =
  (typeof COUNSELING_AUDIT_CATEGORY)[keyof typeof COUNSELING_AUDIT_CATEGORY];

/** Purposes of operations that run without a caller capability. */
export const COUNSELING_AUDIT_PURPOSE = {
  /** The share re-check run when a class assignment or consent changes (FR-006). */
  ASSIGNMENT_RECHECK: 'assignment_change.recheck',
  /** The internal safeguarding hold expiry path (FR-005). */
  HOLD_EXPIRY: 'safeguarding.retention_expiry',
  /** A RolesGuard denial: no capability was evaluated, only a role gate. */
  ROLE_GATE: 'legacy.role_gate',
  /** A release-profile denial: the operation is not admitted (FR-009). */
  RELEASE_PROFILE: 'release_profile.admission',
} as const;

export const AUDIT_FACT_REDACTED = 'REDACTED';

/** A closed code: lowercase/uppercase words joined by . _ : - /, no spaces. */
const CLOSED_CODE = /^[A-Za-z0-9_.:/{}-]{1,120}$/;
/** An operation label `METHOD /route/:template` from the denial filter. */
const ROUTE_OPERATION = /^[A-Z]{3,7} [A-Za-z0-9_.:/{}-]{1,160}$/;

export type AuditFactValue = string | number | boolean;

export interface CounselingAuditFactInput {
  category: CounselingAuditCategory;
  /** Closed scope class, e.g. `hold.placed` or `case_denied`. */
  scope: string;
  /** The capability id used, or a COUNSELING_AUDIT_PURPOSE value. */
  purpose: string;
  /** Closed operation id, when the fact describes a denial. */
  operation?: string;
  /** Closed codes, counts and flags only (e.g. version, state, reason_code). */
  extra?: Readonly<Record<string, AuditFactValue>>;
}

function closed(value: string, pattern: RegExp = CLOSED_CODE): string {
  return pattern.test(value) ? value : AUDIT_FACT_REDACTED;
}

function minimal(value: AuditFactValue): AuditFactValue {
  return typeof value === 'string' ? closed(value) : value;
}

/** Keys that name content and may never appear in a counseling audit fact. */
const FORBIDDEN_KEYS = new Set([
  'body',
  'note',
  'text',
  'action',
  'reason',
  'reason_short',
  'risk',
  'risk_label',
  'learner_id',
  'student_id',
  'name',
]);

/**
 * Builds the `changes` object of a counseling audit row. Category, scope and
 * purpose are always present; operation and extras are added only as closed
 * codes. A forbidden content key is dropped rather than written.
 */
export function counselingAuditFact(
  input: CounselingAuditFactInput,
): Record<string, AuditFactValue> {
  const fact: Record<string, AuditFactValue> = {};
  for (const [key, value] of Object.entries(input.extra ?? {})) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    fact[key] = minimal(value);
  }
  fact.category = input.category;
  fact.scope = closed(input.scope);
  fact.purpose = closed(input.purpose);
  if (input.operation !== undefined) {
    fact.operation = ROUTE_OPERATION.test(input.operation)
      ? input.operation
      : closed(input.operation);
  }
  return fact;
}

/**
 * The partition of a closed operation id (`counseling.<partition>.<verb>`).
 * Used where a caller names its operation but not its category; an unknown
 * partition word falls back to the case partition, the most restricted.
 */
export function categoryOfOperation(
  operation: string,
): CounselingAuditCategory {
  const words: Readonly<Record<string, CounselingAuditCategory>> = {
    referral: COUNSELING_AUDIT_CATEGORY.REFERRAL,
    case: COUNSELING_AUDIT_CATEGORY.CASE,
    note: COUNSELING_AUDIT_CATEGORY.NOTE,
    plan: COUNSELING_AUDIT_CATEGORY.SUPPORT_PLAN,
    safety: COUNSELING_AUDIT_CATEGORY.SAFETY_ACTION,
    disclosure: COUNSELING_AUDIT_CATEGORY.DISCLOSURE,
    disclose: COUNSELING_AUDIT_CATEGORY.DISCLOSURE,
    safeguarding: COUNSELING_AUDIT_CATEGORY.SAFEGUARDING,
    policy: COUNSELING_AUDIT_CATEGORY.POLICY,
    session: COUNSELING_AUDIT_CATEGORY.SESSION,
    welfare: COUNSELING_AUDIT_CATEGORY.WELFARE,
    'welfare-records': COUNSELING_AUDIT_CATEGORY.WELFARE,
    statistics: COUNSELING_AUDIT_CATEGORY.STATISTICS,
  };
  const parts = operation.split('.');
  const word = parts[0] === 'counseling' ? parts[1] : parts[0];
  return word !== undefined && Object.prototype.hasOwnProperty.call(words, word)
    ? words[word]
    : COUNSELING_AUDIT_CATEGORY.CASE;
}

/**
 * The partition a counseling route template belongs to, for denials that are
 * seen only as an HTTP route (the denial filter). Ordered: the most specific
 * partition segment wins. Every counseling controller route is covered; a
 * template outside them falls back to the case partition, the most restricted.
 */
export function categoryOfRoute(template: string): CounselingAuditCategory {
  const rules: ReadonlyArray<[RegExp, CounselingAuditCategory]> = [
    [/\/safeguarding-holds/, COUNSELING_AUDIT_CATEGORY.SAFEGUARDING],
    [/\/safety-actions/, COUNSELING_AUDIT_CATEGORY.SAFETY_ACTION],
    [/\/support-plan/, COUNSELING_AUDIT_CATEGORY.SUPPORT_PLAN],
    [/\/disclosures/, COUNSELING_AUDIT_CATEGORY.DISCLOSURE],
    [/\/cases\/[^/]+\/notes/, COUNSELING_AUDIT_CATEGORY.NOTE],
    [/\/policy-drafts/, COUNSELING_AUDIT_CATEGORY.POLICY],
    [/\/welfare-records/, COUNSELING_AUDIT_CATEGORY.WELFARE],
    [/\/statistics/, COUNSELING_AUDIT_CATEGORY.STATISTICS],
    [/\/referrals\/[^/]+\/case/, COUNSELING_AUDIT_CATEGORY.CASE],
    [/\/referrals/, COUNSELING_AUDIT_CATEGORY.REFERRAL],
    [/\/cases/, COUNSELING_AUDIT_CATEGORY.CASE],
    [/\/(sessions|students|counselors)/, COUNSELING_AUDIT_CATEGORY.SESSION],
  ];
  for (const [pattern, category] of rules) {
    if (pattern.test(template)) return category;
  }
  return COUNSELING_AUDIT_CATEGORY.CASE;
}
