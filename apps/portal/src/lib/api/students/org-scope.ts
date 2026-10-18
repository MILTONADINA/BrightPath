/**
 * INV-TENANCY-003 — a school-scoped label MUST be a school-scoped figure.
 *
 * "A scope argument accepted by a client API function MUST be transmitted to
 * the server or removed from the signature."
 *
 * Two student-facing reads accepted an organization/school id and then threw it
 * away:
 *
 *   - `getStudentStats(organizationId)` called `GET /students/stats`, which
 *     counts `students` by `tenant_id` alone (students-core.service.ts
 *     `getStats`). The organization id never left the browser, so a
 *     two-school tenant printed the OTHER school's enrolment inside its own
 *     "Students" card.
 *   - `fetchStudentsForExport(schoolId)` / `fetchStaffForExport(schoolId)` sent
 *     the school uuid to `GET /export/{students,staff}/json` under the name
 *     `tenantId`. That endpoint binds no query parameter at all — it exports
 *     `.eq('tenant_id', req.user.tenant_id)` — so school A's "export" was a CSV
 *     of every student and every staff member in the tenant, school B's
 *     included. Transmitting a school uuid as `tenantId` is also a shape that
 *     invites a cross-tenant read the day someone binds that parameter, so the
 *     parameter is removed outright rather than renamed.
 *
 * Neither endpoint can answer an organization-scoped question today, and the
 * portal cannot narrow a tenant-wide answer client-side without inventing the
 * split. So: transmit the scope where the endpoint can carry it and verify the
 * server APPLIED it, and fail closed — loudly, with an actionable message —
 * where it cannot. A wrong number under a school heading is worse than an
 * error, because only one of the two gets investigated.
 */

/** Thrown when an organization scope was requested and cannot be honoured. */
export class OrganizationScopeUnsupportedError extends Error {
  readonly code = 'ORGANIZATION_SCOPE_UNSUPPORTED';
  readonly organizationId: string;

  constructor(what: string, organizationId: string, detail: string) {
    super(
      `${what} cannot be scoped to a single school yet: ${detail} ` +
        'Refusing to present a tenant-wide figure under a school label.',
    );
    this.name = 'OrganizationScopeUnsupportedError';
    this.organizationId = organizationId;
  }
}

/**
 * Treat blank/whitespace ids as "no scope supplied".
 *
 * Callers routinely pass `profile?.school_id || ''`, and an empty string is an
 * absent scope, not a request for the school whose id is "".
 */
export function normalizeOrganizationScope(
  organizationId?: string | null,
): string | undefined {
  const trimmed = typeof organizationId === 'string' ? organizationId.trim() : '';
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Fail closed for an endpoint that has no organization dimension.
 *
 * On a single-organization tenant the caller supplies no scope and the
 * tenant-wide answer IS the school's answer, so that path is untouched.
 */
export function assertOrganizationScopeUnsupported(
  what: string,
  organizationId: string | undefined,
  detail: string,
): void {
  if (organizationId) {
    throw new OrganizationScopeUnsupportedError(what, organizationId, detail);
  }
}

/**
 * Verify a scoped response actually came back scoped.
 *
 * Transmitting `organization_id` is necessary but not sufficient: a server that
 * ignores an unknown query parameter answers 200 with the tenant-wide figure.
 * The response must therefore name the scope it applied; anything else is
 * treated as "the server did not honour the scope" and fails closed. When the
 * backend gains organization scoping and echoes the id, this passes with no
 * further change.
 */
export function assertScopeApplied<T extends { organization_id?: string | null }>(
  what: string,
  organizationId: string,
  payload: T,
): T {
  if (payload?.organization_id !== organizationId) {
    throw new OrganizationScopeUnsupportedError(
      what,
      organizationId,
      'the server did not confirm it filtered by that organization_id.',
    );
  }
  return payload;
}
