/**
 * INV-AUTHZ-355: the signed ADR-007 manifest admits catalogue OPERATIONS, and
 * an operation is ONE purpose. A compiled route that carries several purposes
 * (a purpose-multiplexed route) is never admitted as a whole: its operation id
 * is resolved from the purpose, and each purpose is admitted on its own.
 *
 * PURPOSE_MULTIPLEXED_ROUTES lists every such route (keyed by its compiled
 * route id) with the purposes that resolve to a catalogue operation. A purpose
 * is listed only when its requirement row is in FIRST_SCHOOL_PORTAL_V1 list A
 * AND the catalogue holds an operation of that single purpose bound to this
 * route (purpose-operation-admission.inv-authz-355.spec.ts proves both). Every
 * other purpose of the route has no entry: no operation, no row, refused in a
 * release-restricted runtime (the safe default).
 *
 * Not listed, and why (first-school journey):
 * - invitation accept: list A row 11 is `auth.bff.setup_complete` (staff
 *   purpose only, FirstSchoolInvitationSetup refuses any other purpose); the
 *   separate identity/invitations/accept handler has no catalogue operation.
 * - invitation reissue: BP-INVITATION-REISSUE-001 is not in list A.
 * - relationships and my learners: no relationship purpose row is in list A
 *   (guardian is list B, payer list C, the others are not listed).
 */
export interface PurposeOperation {
  /** The catalogue operation id of this single purpose. */
  readonly operation: string;
  /** Its requirement row (the catalogue entry's requirement_id). */
  readonly row: string;
}

export const PURPOSE_MULTIPLEXED_ROUTES: Readonly<
  Record<string, Readonly<Record<string, PurposeOperation>>>
> = Object.freeze({
  'backend:POST /api/v1/identity/invitations': Object.freeze({
    staff: Object.freeze({
      operation: 'identity.invitation.issue',
      row: 'BP-INVITATION-ISSUE-001',
    }),
  }),
  'backend:POST /api/v1/identity/invitations/accept': Object.freeze({}),
  'backend:POST /api/v1/identity/invitations/:id/reissue': Object.freeze({}),
  'backend:POST /api/v1/relationships': Object.freeze({}),
  'backend:PATCH /api/v1/relationships/:id': Object.freeze({}),
  'backend:POST /api/v1/relationships/:id/revoke': Object.freeze({}),
  'backend:GET /api/v1/learners/:learnerId/relationships': Object.freeze({}),
  'backend:GET /api/v1/relationships/me/learners': Object.freeze({}),
});

/** True when the compiled route carries several purposes. */
export function isPurposeMultiplexedRoute(routeId: string | null): boolean {
  return (
    routeId !== null &&
    Object.prototype.hasOwnProperty.call(PURPOSE_MULTIPLEXED_ROUTES, routeId)
  );
}

/**
 * The single-purpose operation a purpose of this route resolves to, or null
 * (an unlisted route, an unlisted purpose or a non-string purpose).
 */
export function purposeOperation(
  routeId: string | null,
  purpose: unknown,
): PurposeOperation | null {
  if (!isPurposeMultiplexedRoute(routeId) || typeof purpose !== 'string')
    return null;
  const purposes = PURPOSE_MULTIPLEXED_ROUTES[routeId as string];
  return Object.prototype.hasOwnProperty.call(purposes, purpose)
    ? purposes[purpose]
    : null;
}
