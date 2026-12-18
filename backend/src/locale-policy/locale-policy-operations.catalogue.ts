import type { LocalePolicyCapabilityId } from '../common/capabilities/locale-policy.capabilities';

/**
 * Feature 24 operation catalogue (FR-003, FR-005, FR-008).
 *
 * One row per operation: its capability, its durable idempotency contract
 * and its global-acceptance applicability. The vocabulary is defined here in the backend and published
 * through OpenAPI; clients consume it unchanged (CLAUDE.md rule 10).
 *
 * Admission (CTO ruling 2026-12-18, INV-AUTHZ-190): this file holds no
 * admission flag. In a release-restricted runtime the signed ADR-007 manifest
 * decides (LocalePolicyAdmissionGuard), and the register cells below are a
 * deny-only term. The level-structure and subject rows (FIRST_SCHOOL_PORTAL_V1
 * list A rows 16 and 17) are decided by manifest + cells. The rights and
 * erasure rows (list B, LB-08-RIGHTS-MANUAL) and LOCALE_POLICY_READ (whose
 * row mapping the profile does not settle) are withheld by the release
 * catalogue itself (`deny_only` entries in release-catalogue.entries.ts), so a
 * manifest naming one is refused at admission and by the gate.
 */
export type IdempotencyContract = 'NONE' | 'ZERO_OR_ONE';

/** BP-GLOBAL-AC-001..013 cell, as in PRODUCT_REQUIREMENT_REGISTER.csv. */
export type ApplicabilityCell = 'APPLIES' | 'PENDING';

export interface LocalePolicyOperation {
  id: string;
  requirement: string;
  capability: LocalePolicyCapabilityId | null;
  idempotency: IdempotencyContract;
}

export const LOCALE_POLICY_OPERATIONS = [
  {
    id: 'LOCALE_LEVEL_STRUCTURE_CREATE',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: 'academic.level.write',
    idempotency: 'ZERO_OR_ONE',
  },
  {
    id: 'LOCALE_LEVEL_STRUCTURE_SUPERSEDE',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: 'academic.level.write',
    idempotency: 'ZERO_OR_ONE',
  },
  {
    id: 'LOCALE_LEVEL_STRUCTURE_READ',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: 'academic.level.read',
    idempotency: 'NONE',
  },
  {
    id: 'LOCALE_SUBJECT_CREATE',
    requirement: 'BP-ACADEMIC-SUBJECT-001',
    capability: 'academic.subject.write',
    idempotency: 'ZERO_OR_ONE',
  },
  {
    id: 'LOCALE_SUBJECT_SUPERSEDE',
    requirement: 'BP-ACADEMIC-SUBJECT-001',
    capability: 'academic.subject.write',
    idempotency: 'ZERO_OR_ONE',
  },
  {
    id: 'LOCALE_SUBJECT_ARCHIVE',
    requirement: 'BP-ACADEMIC-SUBJECT-001',
    capability: 'academic.subject.write',
    idempotency: 'ZERO_OR_ONE',
  },
  {
    id: 'LOCALE_SUBJECT_READ',
    requirement: 'BP-ACADEMIC-SUBJECT-001',
    capability: 'academic.subject.read',
    idempotency: 'NONE',
  },
  {
    id: 'LOCALE_POLICY_READ',
    requirement: 'BP-ACADEMIC-LEVEL-001',
    capability: 'locale.policy.read',
    idempotency: 'NONE',
  },
  {
    id: 'PRIVACY_RIGHTS_CASE_OPEN',
    requirement: 'BP-RIGHTS-INTAKE-001',
    capability: null,
    idempotency: 'ZERO_OR_ONE',
  },
  {
    id: 'PRIVACY_RIGHTS_CASE_READ',
    requirement: 'BP-RIGHTS-INTAKE-001',
    capability: 'privacy.case.read',
    idempotency: 'NONE',
  },
  {
    id: 'PRIVACY_ERASURE_PLAN_APPROVE',
    requirement: 'BP-RIGHTS-ERASE-001',
    capability: 'privacy.erasure.approve',
    idempotency: 'ZERO_OR_ONE',
  },
  {
    id: 'PRIVACY_ERASURE_PLAN_EXECUTE',
    requirement: 'BP-RIGHTS-ERASE-001',
    capability: 'privacy.erasure.execute',
    idempotency: 'ZERO_OR_ONE',
  },
] as const satisfies readonly LocalePolicyOperation[];

export type LocalePolicyOperationId =
  (typeof LOCALE_POLICY_OPERATIONS)[number]['id'];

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

export const LOCALE_POLICY_APPLICABILITY: Record<
  string,
  Record<string, ApplicabilityCell>
> = {
  'BP-ACADEMIC-LEVEL-001': ATOMIC,
  'BP-ACADEMIC-SUBJECT-001': ATOMIC,
  'BP-RIGHTS-ERASE-001': ATOMIC,
  'BP-RIGHTS-INTAKE-001': ATOMIC,
  'BP-SAFEGUARDING-DOMAIN-BOUNDARY-001': cells([13]),
};

/** A row with any PENDING cell cannot be activated, whatever the manifest says. */
export function requirementActivatable(requirement: string): boolean {
  const row = LOCALE_POLICY_APPLICABILITY[requirement];
  if (!row) return false;
  return CRITERIA.every((c) => row[c] === 'APPLIES');
}

/** The catalogue-level term: the operation's register row has no PENDING cell. */
export function operationAdmitted(id: LocalePolicyOperationId): boolean {
  return requirementActivatable(localePolicyOperation(id).requirement);
}
