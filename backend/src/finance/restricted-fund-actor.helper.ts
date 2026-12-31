import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { AlumniOecGrantResolver } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  principalId,
  resolveStaffActor,
} from '../alumni/alumni-onboarding-events-contribution.helper';

/** The current session's provider-owned elevation; missing is not proven. */
function secondFactorProven(req: RoleScopedRequest): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === principalId(req) &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/** J175-a: the fund routes' actor. Both fund capabilities need a second factor. */
export function fundActor(
  req: RoleScopedRequest,
  organizationId: string,
  grants: AlumniOecGrantResolver,
) {
  return resolveStaffActor(
    req,
    organizationId,
    grants,
    secondFactorProven(req),
  );
}
