import type { LocalePolicyCapabilityId } from '../common/capabilities/locale-policy.capabilities';

/**
 * Feature 24 operation catalogue (FR-003, FR-005, FR-008).
 *
 * One row per operation: its capability, its durable idempotency contract,
 * whether the active release profile admits it, and its global-acceptance
 * applicability. The vocabulary is defined here in the backend and published
 * through OpenAPI; clients consume it unchanged (CLAUDE.md rule 10).
 *
 * Admission: FIRST_SCHOOL_PORTAL_V1 is a DRAFT, unapproved profile and the
 * ADR-007 envelope is not signed, so NO operation is admitted. Rights and
 * safeguarding rows are additionally list B / not listed (LB-08-RIGHTS-MANUAL,
 * O-24-5). Changing `admitted` requires a signed release receipt, never a flag.
 * In a release-restricted runtime `admitted` is not consulted: the signed
 * ADR-007 manifest decides (INV-AUTHZ-190, LocalePolicyAdmissionGuard).
 * PROVISIONAL (feature 24 ADM-1, BM-057): outside a restricted runtime the
 * guard admits a row with no PENDING cell whatever its flag says.
 */
export type IdempotencyContract = 'NONE' | 'ZERO_OR_ONE';

/** BP-GLOBAL-AC-001..013 cell, as in PRODUCT_REQUIREMENT_REGISTER.csv. */
export type ApplicabilityCell = 'APPLIES' | 'PENDING';

export interface LocalePolicyOperation {
  id: string;
  requirement: string;
  capability: LocalePolicyCapabilityId | null;
  idempotency: IdempotencyContract;
  admitted: boolean;
}

export const LOCALE_POLICY_OPERATIONS = [
  {
    id: 'LOCALE_LEVEL_STRUCTURE_CREATE',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: 'academic.level.write',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'LOCALE_LEVEL_STRUCTURE_SUPERSEDE',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: 'academic.level.write',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'LOCALE_LEVEL_STRUCTURE_READ',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: 'academic.level.read',
    idempotency: 'NONE',
    admitted: false,
  },
  {
    id: 'LOCALE_SUBJECT_CREATE',
    requirement: 'BP-ACADEMIC-SUBJECT-001',
    capability: 'academic.subject.write',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'LOCALE_SUBJECT_SUPERSEDE',
    requirement: 'BP-ACADEMIC-SUBJECT-001',
    capability: 'academic.subject.write',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'LOCALE_SUBJECT_ARCHIVE',
    requirement: 'BP-ACADEMIC-SUBJECT-001',
    capability: 'academic.subject.write',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'LOCALE_SUBJECT_READ',
    requirement: 'BP-ACADEMIC-SUBJECT-001',
    capability: 'academic.subject.read',
    idempotency: 'NONE',
    admitted: false,
  },
  {
    id: 'LOCALE_POLICY_READ',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: 'locale.policy.read',
    idempotency: 'NONE',
    admitted: false,
  },
  {
    id: 'PRIVACY_RIGHTS_CASE_OPEN',
    requirement: 'BP-RIGHTS-INTAKE-001',
    capability: null,
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'PRIVACY_RIGHTS_CASE_READ',
    requirement: 'BP-RIGHTS-INTAKE-001',
    capability: 'privacy.case.read',
    idempotency: 'NONE',
    admitted: false,
  },
  {
    id: 'PRIVACY_ERASURE_PLAN_APPROVE',
    requirement: 'BP-RIGHTS-ERASE-001',
    capability: 'privacy.erasure.approve',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'PRIVACY_ERASURE_PLAN_EXECUTE',
    requirement: 'BP-RIGHTS-ERASE-001',
    capability: 'privacy.erasure.execute',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  // Record lifecycles (LC-006). The control-plane operations carry no school
  // capability: platform-operator grant plus the family authority port.
  // Their routes are unmounted; the services keep these ids for intent records.
  {
    id: 'LOCALE_VARIANT_DRAFT',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: null,
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'LOCALE_VARIANT_PUBLISH',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: null,
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'LOCALE_VARIANT_VERSION_READ',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: null,
    idempotency: 'NONE',
    admitted: false,
  },
  {
    id: 'LOCALE_JURISDICTION_DRAFT',
    requirement: 'BP-JURISDICTION-PROFILE-PUBLISH-001',
    capability: null,
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'LOCALE_JURISDICTION_PUBLISH',
    requirement: 'BP-JURISDICTION-PROFILE-PUBLISH-001',
    capability: null,
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'LOCALE_JURISDICTION_VERSION_READ',
    requirement: 'BP-JURISDICTION-PROFILE-PUBLISH-001',
    capability: null,
    idempotency: 'NONE',
    admitted: false,
  },
  {
    id: 'PRIVACY_HOLD_DRAFT',
    requirement: 'BP-PRIVACY-LEGAL-HOLD-001',
    capability: 'privacy.erasure.approve',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'PRIVACY_HOLD_PUBLISH',
    requirement: 'BP-PRIVACY-LEGAL-HOLD-001',
    capability: 'privacy.case.read',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'PRIVACY_HOLD_LIFT',
    requirement: 'BP-PRIVACY-LEGAL-HOLD-001',
    capability: 'privacy.case.read',
    idempotency: 'ZERO_OR_ONE',
    admitted: false,
  },
  {
    id: 'PRIVACY_HOLD_READ',
    requirement: 'BP-PRIVACY-LEGAL-HOLD-001',
    capability: 'privacy.case.read',
    idempotency: 'NONE',
    admitted: false,
  },
] as const satisfies readonly LocalePolicyOperation[];

export type LocalePolicyOperationId =
  (typeof LOCALE_POLICY_OPERATIONS)[number]['id'];

/**
 * No route mounts these (their controllers are not part of the join); the
 * services keep the ids for intent records. Admission refuses them in every
 * runtime.
 */
export const UNMOUNTED_LOCALE_OPERATIONS: ReadonlySet<LocalePolicyOperationId> =
  new Set([
    'LOCALE_VARIANT_DRAFT',
    'LOCALE_VARIANT_PUBLISH',
    'LOCALE_VARIANT_VERSION_READ',
  ]);

export function localePolicyOperation(
  id: LocalePolicyOperationId,
): LocalePolicyOperation {
  const found = LOCALE_POLICY_OPERATIONS.find((o) => o.id === id);
  if (!found) throw new Error('Unknown locale-policy operation');
  return found;
}

/**
 * Applicability register (FR-008, BP-GLOBAL-AC-013): exactly one cell per global
 * criterion and requirement, copied from the spec's generated table. A PENDING
 * cell blocks activation of its row.
 */
const CRITERIA = Array.from(
  { length: 13 },
  (_, i) => `BP-GLOBAL-AC-${String(i + 1).padStart(3, '0')}`,
);

function cells(applies: number[]): Record<string, ApplicabilityCell> {
  return Object.fromEntries(
    CRITERIA.map((c, i) => [
      c,
      applies.includes(i + 1) ? 'APPLIES' : 'PENDING',
    ]),
  );
}

const ATOMIC = cells([1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 13]);
// BP-ACADEMIC-LEVEL-001 AC-005 and AC-006 settled APPLIES by the owner's signed receipt
// docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md (STRUCT-GLOBAL-AC-PENDING).
const OWNER_SETTLED_ALL_APPLIES = cells([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
]);

// Set by a builder for two pending requirement ids (LH-1, JP-1), PROVISIONAL.
// No signed receipt covers these cells: the owner confirms before main.
const BUILDER_SET_UNSIGNED_ALL_APPLIES = cells([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
]);

export const LOCALE_POLICY_APPLICABILITY: Record<
  string,
  Record<string, ApplicabilityCell>
> = {
  'BP-ACADEMIC-LEVEL-001': OWNER_SETTLED_ALL_APPLIES,
  'BP-ACADEMIC-SUBJECT-001': ATOMIC,
  'BP-RIGHTS-ERASE-001': ATOMIC,
  'BP-RIGHTS-INTAKE-001': ATOMIC,
  'BP-PRIVACY-LEGAL-HOLD-001': BUILDER_SET_UNSIGNED_ALL_APPLIES,
  'BP-JURISDICTION-PROFILE-PUBLISH-001': BUILDER_SET_UNSIGNED_ALL_APPLIES,
  'BP-SAFEGUARDING-DOMAIN-BOUNDARY-001': cells([13]),
};

/** A row with any PENDING cell cannot be activated, whatever `admitted` says. */
export function requirementActivatable(requirement: string): boolean {
  const row = LOCALE_POLICY_APPLICABILITY[requirement];
  if (!row) return false;
  return CRITERIA.every((c) => row[c] === 'APPLIES');
}

/** Admitted only with a release admission AND a fully dispositioned register row. */
export function operationAdmitted(id: LocalePolicyOperationId): boolean {
  const op = localePolicyOperation(id);
  return op.admitted && requirementActivatable(op.requirement);
}
