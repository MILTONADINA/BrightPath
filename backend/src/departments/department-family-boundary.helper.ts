import type { FamilyOperationEntry } from '../common/graph-department-policy-policy-helper';

/**
 * Feature 13 FR-004 (BP-BLUEPRINT-0160-001): the boundary between the school
 * academic/administrative department records and the eight specialist families.
 *
 * A department id, a `staff_departments` membership, a `hod_assignments` row
 * and a `department_delegations` row are descriptive facts. None of them is
 * ever accepted as authority for a family operation: not as a request value
 * (params, query, body), not as a "capability" string handed in by a job,
 * export or SDK caller, and not as the actor capability of an admission
 * mapping. The only authority is a capability grant at the caller's leaf
 * (OWNER-GRANT-001), and no grant source exists yet.
 */
export const DEPARTMENT_FACT_KINDS = [
  'department_id',
  'staff_departments',
  'hod_assignments',
  'department_delegations',
] as const;

export type DepartmentFactKind = (typeof DEPARTMENT_FACT_KINDS)[number];

/** Request keys that carry a department fact, mapped to the fact they carry. */
const DEPARTMENT_FACT_KEYS: Readonly<Record<string, DepartmentFactKind>> = {
  department_id: 'department_id',
  departmentid: 'department_id',
  department_ids: 'department_id',
  departmentids: 'department_id',
  department: 'department_id',
  staff_department_id: 'staff_departments',
  staffdepartmentid: 'staff_departments',
  staff_departments: 'staff_departments',
  membership_id: 'staff_departments',
  membershipid: 'staff_departments',
  membership: 'staff_departments',
  hod_assignment_id: 'hod_assignments',
  hodassignmentid: 'hod_assignments',
  hod_assignments: 'hod_assignments',
  delegation_id: 'department_delegations',
  delegationid: 'department_delegations',
  delegation: 'department_delegations',
  department_delegation_id: 'department_delegations',
  department_delegations: 'department_delegations',
};

/**
 * A string a caller presents as a capability that is in fact a department
 * module capability (`department.read`), a fact table name or a role label.
 */
const DEPARTMENT_FACT_SHAPED =
  /^(departments?|staff_departments?|hod_assignments?|department_delegations?|hod|head[_ ]of[_ ]department|delegat(e|ion)s?|memberships?)([.:_\s-]|$)/i;

/** What a family invocation may carry besides its operation id. */
export interface FamilyInvocationCarrier {
  params?: unknown;
  query?: unknown;
  body?: unknown;
}

/** A department fact is never authority for a family operation. Always false. */
export function isDepartmentFactAuthority(kind: DepartmentFactKind): false {
  void kind;
  return false;
}

/**
 * The department fact kinds present in a request, by kind only. Values are
 * never returned, so a log or metric built from this carries no identifier.
 */
export function departmentFactKindsIn(
  carrier: FamilyInvocationCarrier,
): DepartmentFactKind[] {
  const found = new Set<DepartmentFactKind>();
  for (const part of [carrier.params, carrier.query, carrier.body]) {
    if (typeof part !== 'object' || part === null) continue;
    for (const key of Object.keys(part)) {
      const kind = DEPARTMENT_FACT_KEYS[key.toLowerCase()];
      if (kind) found.add(kind);
    }
  }
  return DEPARTMENT_FACT_KINDS.filter((kind) => found.has(kind));
}

/** True when a presented "capability" is really a department fact or label. */
export function isDepartmentFactShaped(capability: string): boolean {
  return DEPARTMENT_FACT_SHAPED.test(capability.trim());
}

/**
 * Drop every presented capability that is a department fact, a department
 * module capability or a head-of-department label. What remains is the only
 * input the family decision may compare with an admission mapping.
 */
export function withoutDepartmentFacts(
  capabilities: readonly string[],
): string[] {
  return capabilities.filter(
    (capability) =>
      typeof capability === 'string' &&
      capability.trim() !== '' &&
      !isDepartmentFactShaped(capability),
  );
}

/**
 * The capabilities an HTTP family invocation holds. The request's params,
 * query and body are deliberately not read: a `department_id`, a delegation id
 * or a membership id found there grants nothing. No grant source is bound
 * (OWNER-GRANT-001), so the result is always empty.
 */
export function familyCapabilitiesForRequest(
  carrier: FamilyInvocationCarrier,
): readonly string[] {
  void carrier;
  return Object.freeze([]);
}

/**
 * True when an admitted family operation names a department fact as its actor
 * capability. Such a catalogue would make a department record the authority
 * for a family effect, so the caller must deny every invocation.
 */
export function catalogueBindsFamilyToDepartmentFact(
  catalogue: readonly FamilyOperationEntry[],
): boolean {
  return catalogue.some(
    (entry) =>
      entry.admission !== undefined &&
      typeof entry.admission.actorCapability === 'string' &&
      isDepartmentFactShaped(entry.admission.actorCapability),
  );
}

/** The validity facts of one `department_delegations` row. */
export interface DepartmentDelegationFacts {
  is_active?: boolean | null;
  start_date?: Date | null;
  end_date?: Date | null;
}

/**
 * Whether a delegation row is inside its validity window and not revoked
 * (`is_active = false`). This is a descriptive fact for the HOD workflows; it
 * is reported so that a reviewer can see that even a current delegation is
 * not authority (see `familyAuthorityFromDelegation`).
 */
export function delegationIsCurrent(
  delegation: DepartmentDelegationFacts,
  now: Date,
): boolean {
  if (delegation.is_active === false) return false;
  const starts = delegation.start_date?.getTime();
  if (starts !== undefined && starts > now.getTime()) return false;
  const ends = delegation.end_date?.getTime();
  if (ends !== undefined && ends <= now.getTime()) return false;
  return true;
}

/**
 * The family capabilities a `department_delegations` row confers: none.
 * An expired or revoked row is ignored outright; a current row is still a
 * descriptive duty fact, never a grant (FR-004, Edge Cases). The result is
 * always empty, so a delegation can never satisfy an admission mapping.
 */
export function familyAuthorityFromDelegation(
  delegation: DepartmentDelegationFacts,
  now: Date,
): readonly string[] {
  void delegation;
  void now;
  return Object.freeze([]);
}
