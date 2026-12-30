import { readSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { schoolGrantsOf } from '../leaf-school-resolution.helper';
import { isRequestSnapshot } from '../request-authorization-snapshot.helper';
import type { RoleCapability } from './first-school-role.catalogue';
import {
  schoolCapabilityGrants,
  schoolCapabilityGrantsFrom,
  type SchoolCapabilityClient,
  type SchoolCapabilityGrant,
} from './school-capability-grants.helper';

/**
 * INV-SCALE-001 ("The same row MUST NOT be read twice in one request"; "A
 * duplicate MAY be removed only by memoisation whose lifetime is the one
 * request"): SchoolCapabilityGuard's current-grant answer for this request.
 *
 * When THIS request's authorization snapshot already read the principal's
 * current SCHOOL grants (the grant-only principal, for its ADR-007 leaf), the
 * answer is derived from those same rows. The snapshot is built per request
 * and attached to the request object only, so nothing survives to the next
 * request and a revocation is seen at the next boundary. The rows are reused
 * only for the same subject and the same tenant; anything else, or no such
 * read, falls back to the live grant-store read with its full predicate.
 */
export function requestSchoolCapabilityGrants(
  client: SchoolCapabilityClient,
  request: object,
  input: {
    tenantId: string;
    principalId: string;
    capabilities: readonly RoleCapability[];
  },
): Promise<SchoolCapabilityGrant[]> {
  const snapshot = readSnapshot(request);
  const read =
    isRequestSnapshot(snapshot) &&
    snapshot.subjectId === input.principalId &&
    snapshot.principalTenantId === input.tenantId
      ? schoolGrantsOf(snapshot)
      : null;
  const reused = read
    ? schoolCapabilityGrantsFrom(read, input.capabilities)
    : null;
  return reused
    ? Promise.resolve(reused)
    : schoolCapabilityGrants(client, input);
}
