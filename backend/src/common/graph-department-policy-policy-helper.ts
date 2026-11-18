import {
  DEPARTMENT_FAMILY_IDS,
  type DepartmentFamilyId,
} from './capabilities/department-policy.capabilities';

/**
 * Feature 13 D2 (BP-BLUEPRINT-0160-001 / BP-BLUEPRINT-0160-AC-001): the
 * non-activating catalogue-input helper for specialist department families.
 *
 * Every family operation has exactly one of two states (SC-001):
 * - `NOT_LISTED`: no route, job, export or SDK method may invoke it;
 * - `ADMITTED`: reachable only through its atomic admission mapping
 *   {operation, actor capability, scope predicate, release-profile row}.
 *
 * Nothing here reads a department name, a plan string, a job title, a
 * `hod_assignments` row, a `staff_departments` membership or a
 * `department_delegations` row: none of them is an input, so none of them can
 * enable an operation. The helper does not activate anything; ADR-007's signed
 * release profile is the later enforcer that consumes this input.
 */
export type FamilyOperationState = 'ADMITTED' | 'NOT_LISTED';

export interface FamilyAdmissionMapping {
  /** The atomic capability the actor must hold, e.g. `counseling.case.open`. */
  actorCapability: string;
  /** The scope predicate class the operation is bound to. */
  scopePredicate: 'TENANT_AND_LEAF';
  /** The release-profile row that admits the operation. */
  releaseProfileRow: string;
}

export interface FamilyOperationEntry {
  catalogueOperationId: string;
  family: DepartmentFamilyId;
  state: FamilyOperationState;
  admission?: FamilyAdmissionMapping;
}

export interface FamilyCatalogueIssue {
  catalogueOperationId: string;
  reason:
    | 'UNKNOWN_FAMILY'
    | 'DUPLICATE_OPERATION'
    | 'UNKNOWN_STATE'
    | 'ADMITTED_WITHOUT_MAPPING'
    | 'NOT_LISTED_WITH_MAPPING'
    | 'EMPTY_OPERATION_ID';
}

/**
 * The version-controlled catalogue input. Every family is `NOT_LISTED`
 * (FIRST_SCHOOL_PORTAL_V1 enables no family; LB-04, LB-06-F15). Real
 * catalogue_operation_ids are assigned by LB-09; until then each family is
 * represented by one family-wide placeholder operation, which is enough to
 * keep every family denied.
 */
export const DEPARTMENT_FAMILY_CATALOGUE_INPUT: readonly FamilyOperationEntry[] =
  Object.freeze(
    DEPARTMENT_FAMILY_IDS.map((family) =>
      Object.freeze({
        catalogueOperationId: `${family}:*`,
        family,
        state: 'NOT_LISTED' as const,
      }),
    ),
  );

/** Validate a catalogue input; an empty result means zero ambiguous states. */
export function validateFamilyCatalogue(
  entries: readonly FamilyOperationEntry[],
): FamilyCatalogueIssue[] {
  const issues: FamilyCatalogueIssue[] = [];
  const seen = new Set<string>();
  const families = new Set<string>(DEPARTMENT_FAMILY_IDS);
  for (const entry of entries) {
    const id = entry.catalogueOperationId;
    const push = (reason: FamilyCatalogueIssue['reason']) =>
      issues.push({ catalogueOperationId: id, reason });
    if (typeof id !== 'string' || id.trim() === '') push('EMPTY_OPERATION_ID');
    else if (seen.has(id)) push('DUPLICATE_OPERATION');
    seen.add(id);
    if (!families.has(entry.family)) push('UNKNOWN_FAMILY');
    if (entry.state === 'ADMITTED') {
      if (!isCompleteMapping(entry.admission)) push('ADMITTED_WITHOUT_MAPPING');
    } else if (entry.state === 'NOT_LISTED') {
      if (entry.admission !== undefined) push('NOT_LISTED_WITH_MAPPING');
    } else {
      push('UNKNOWN_STATE');
    }
  }
  return issues;
}

function isCompleteMapping(mapping: FamilyAdmissionMapping | undefined) {
  return (
    !!mapping &&
    typeof mapping.actorCapability === 'string' &&
    mapping.actorCapability.trim() !== '' &&
    mapping.scopePredicate === 'TENANT_AND_LEAF' &&
    typeof mapping.releaseProfileRow === 'string' &&
    mapping.releaseProfileRow.trim() !== ''
  );
}

/** What an invocation attempt carries. Labels are accepted only to be ignored. */
export interface FamilyInvocationAttempt {
  catalogueOperationId: string;
  /** Capabilities granted at the caller's leaf scope (OWNER-GRANT-001). */
  grantedCapabilities: readonly string[];
  /** Role labels, job titles, department names: never authority. */
  labels?: readonly string[];
}

export type FamilyInvocationDecision =
  | { allowed: true }
  | {
      allowed: false;
      reason: 'NOT_LISTED' | 'INVALID_CATALOGUE' | 'CAPABILITY_MISSING';
    };

/**
 * Decide a direct invocation (route, job, export or SDK method). Fails closed:
 * an invalid catalogue, an unknown or `NOT_LISTED` operation, or a missing
 * mapped capability denies. `labels` is never read.
 */
export function decideFamilyInvocation(
  catalogue: readonly FamilyOperationEntry[],
  attempt: FamilyInvocationAttempt,
): FamilyInvocationDecision {
  if (validateFamilyCatalogue(catalogue).length > 0) {
    return { allowed: false, reason: 'INVALID_CATALOGUE' };
  }
  const entry = catalogue.find(
    (e) => e.catalogueOperationId === attempt.catalogueOperationId,
  );
  if (!entry || entry.state !== 'ADMITTED' || !entry.admission) {
    return { allowed: false, reason: 'NOT_LISTED' };
  }
  return attempt.grantedCapabilities.includes(entry.admission.actorCapability)
    ? { allowed: true }
    : { allowed: false, reason: 'CAPABILITY_MISSING' };
}

/** True only when no family operation in the catalogue is admitted. */
export function noFamilyOperationAdmitted(
  catalogue: readonly FamilyOperationEntry[],
): boolean {
  return catalogue.every((e) => e.state === 'NOT_LISTED');
}
