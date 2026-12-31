/**
 * Feature 41 FR-009.a: the one way a test may stand in for GET /me/capabilities.
 * The server can only answer ids from the generated list, so the stand-in drops
 * every other id. A stand-in that admits more than the server hides screens
 * nobody can reach.
 */
import { SCHOOL_CAPABILITIES } from '../../../../../backend/src/auth/role-grants/school-capability.catalogue';
import generated from './capability-ids.generated.json';

/**
 * FR-009a: the named school grants no role and no other source holds. A
 * non-restricted stack answers one to its holder only, and a release runtime
 * answers none. Read from the backend catalogue, so a retired id leaves at once.
 */
export const NAMED_ONLY_CAPABILITY_IDS: ReadonlySet<string> = new Set(
  Object.keys(SCHOOL_CAPABILITIES).filter((id) => !generated.capability_ids.includes(id)),
);

export const EMITTABLE_CAPABILITY_IDS: ReadonlySet<string> = new Set([
  ...generated.capability_ids,
  ...NAMED_ONLY_CAPABILITY_IDS,
]);

/**
 * FR-009a: the named school grants no role and no other source holds. A
 * non-restricted stack answers one to its holder only, and a release runtime
 * answers none.
 */
export const NAMED_ONLY_CAPABILITY_IDS: ReadonlySet<string> = new Set([
  ...generated.staging.school_grant_holder,
  ...generated.staging.school_named_approver,
]);

/** The admitted set the server could answer for these grants. */
export function emittable(ids: Iterable<string>): Set<string> {
  return new Set([...ids].filter((id) => EMITTABLE_CAPABILITY_IDS.has(id)));
}

/** FR-009d: the pending id of one row of the backend's admissions table. */
export function pendingId(row: keyof typeof generated.pending_admissions): string {
  return generated.pending_admissions[row].id;
}

/** FR-009d: the pending ids staging answers a holder of this role; else none. */
export function pendingFor(role: string): Set<string> {
  const rows = Object.values(generated.pending_admissions);
  return emittable(rows.filter((row) => row.role === role).map((row) => row.id));
}

/**
 * What GET /me/capabilities answers a role on a non-restricted stack. A stand-in
 * for a person of that role admits nothing outside this set.
 */
export function stagingFor(role: keyof typeof generated.staging): Set<string> {
  return new Set(generated.staging[role]);
}
