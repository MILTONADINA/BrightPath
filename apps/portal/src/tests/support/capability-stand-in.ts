/**
 * Feature 41 FR-009.a: the one way a test may stand in for GET /me/capabilities.
 * The server can only answer ids from the generated list, so the stand-in drops
 * every other id. A stand-in that admits more than the server hides screens
 * nobody can reach.
 */
import generated from './capability-ids.generated.json';

export const EMITTABLE_CAPABILITY_IDS: ReadonlySet<string> = new Set(generated.capability_ids);

/** The admitted set the server could answer for these grants. */
export function emittable(ids: Iterable<string>): Set<string> {
  return new Set([...ids].filter((id) => EMITTABLE_CAPABILITY_IDS.has(id)));
}

/**
 * What GET /me/capabilities answers a role on a non-restricted stack. A stand-in
 * for a person of that role admits nothing outside this set.
 */
export function stagingFor(role: keyof typeof generated.staging): Set<string> {
  return new Set(generated.staging[role]);
}
