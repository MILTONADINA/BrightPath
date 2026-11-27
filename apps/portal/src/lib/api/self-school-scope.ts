import { backendApi } from './backendApi';

/**
 * Guard for endpoints that are scoped to the CALLER's own school and cannot be
 * asked for a different one.
 *
 * INV-TENANCY-003: "a scope argument accepted by a client API function MUST be
 * transmitted to the server or removed from the signature". Some endpoints —
 * GET /attendance/trends is the live example — resolve the school from the
 * caller's identity and declare no school parameter at all
 * (`AttendanceTrendsQueryDto` declares only `days`, and the global
 * `forbidNonWhitelisted` pipe 400s anything else). A client function that takes
 * a `schoolId` for such an endpoint therefore cannot honour it; the only honest
 * use of the argument is to REFUSE a request for a school the response will not
 * be about, instead of labelling one school's figures with another's name.
 */

interface SelfProfileScope {
  school_id?: string | null;
  organization_id?: string | null;
}

/**
 * Resolve the caller's own school/organization id from their profile — the same
 * `/users/me/profile` payload AuthContext renders the UI from.
 */
export async function fetchCallerSchoolIds(): Promise<string[]> {
  const { data } = await backendApi.get<SelfProfileScope>('/users/me/profile');
  return [data?.organization_id, data?.school_id].filter(
    (id): id is string => typeof id === 'string' && id.length > 0,
  );
}

/**
 * Fail closed unless `schoolId` is the caller's own school. Never guesses: an
 * unresolvable profile is an error, not an implicit "any school will do".
 */
export async function assertCallerOwnSchool(
  schoolId: string | undefined,
  endpoint: string,
): Promise<void> {
  if (!schoolId) {
    throw new Error(
      `${endpoint} is scoped to the caller's own school; no school was supplied.`,
    );
  }
  const own = await fetchCallerSchoolIds();
  if (own.length === 0) {
    throw new Error(
      `${endpoint} is scoped to the caller's own school, but this account has no school on its profile, so the figures cannot be attributed to ${schoolId}.`,
    );
  }
  if (!own.includes(schoolId)) {
    throw new Error(
      `${endpoint} can only report on the caller's own school; it cannot be scoped to ${schoolId}.`,
    );
  }
}
