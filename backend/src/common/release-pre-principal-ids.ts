/**
 * ADR-007 section 7: "This ADR admits exactly three operations as
 * `PRE_PRINCIPAL`: `auth.bff.web_session_login` (sign-in),
 * `auth.bff.web_session_refresh` (refresh) and `auth.bff.web_session_logout`
 * (revoke). No other operation is `PRE_PRINCIPAL` until an amendment of this
 * ADR names its id".
 *
 * The one data leaf for those three. It is measured as part of the
 * `MANIFEST_VERIFIER` TCB component (`production-boot-probe.helper`), so the
 * verifier's closed list and its execution-id projection are bound by the
 * verifier digest. The catalogue vocabulary and the execution registry consume
 * it; neither lists the three again. Data only: it imports nothing.
 *
 * `execution_operation_id` is the id a manifest lists (`backend:<binding>`);
 * the census spec proves it equals the release catalogue's binding of each id.
 */
export interface PrePrincipalOperation {
  readonly catalogue_operation_id: string;
  readonly execution_operation_id: string;
}

export const PRE_PRINCIPAL_OPERATIONS: readonly PrePrincipalOperation[] =
  Object.freeze([
    Object.freeze({
      catalogue_operation_id: 'auth.bff.web_session_login',
      execution_operation_id: 'backend:POST /api/v1/auth/web-session/login',
    }),
    Object.freeze({
      catalogue_operation_id: 'auth.bff.web_session_refresh',
      execution_operation_id: 'backend:POST /api/v1/auth/web-session/refresh',
    }),
    Object.freeze({
      catalogue_operation_id: 'auth.bff.web_session_logout',
      execution_operation_id: 'backend:POST /api/v1/auth/web-session/logout',
    }),
  ]);

/** The three catalogue ids, in the signed order. */
export const PRE_PRINCIPAL_CATALOGUE_IDS: readonly string[] = Object.freeze(
  PRE_PRINCIPAL_OPERATIONS.map((op) => op.catalogue_operation_id),
);

/** The three ids as a manifest's enabled set names them. */
export const PRE_PRINCIPAL_EXECUTION_IDS: readonly string[] = Object.freeze(
  PRE_PRINCIPAL_OPERATIONS.map((op) => op.execution_operation_id),
);

/**
 * Dormant Amendment 5 implementation vocabulary, NOT the boot baseline.
 * Only setup is implemented for first-school activation; the other A5 ids
 * remain unmapped until their own conformance work. A trusted non-boot signed
 * PUBLICATION manifest and owner receipts are still required to admit setup.
 */
export const A5_SETUP_OPERATION: PrePrincipalOperation = Object.freeze({
  catalogue_operation_id: 'auth.bff.setup_complete',
  execution_operation_id:
    'backend:POST /api/v1/auth/web-session/setup/complete',
});
export const INSTALLED_PRE_PRINCIPAL_CATALOGUE_IDS: readonly string[] =
  Object.freeze([
    ...PRE_PRINCIPAL_CATALOGUE_IDS,
    A5_SETUP_OPERATION.catalogue_operation_id,
  ]);
export const INSTALLED_PRE_PRINCIPAL_EXECUTION_IDS: readonly string[] =
  Object.freeze([
    ...PRE_PRINCIPAL_EXECUTION_IDS,
    A5_SETUP_OPERATION.execution_operation_id,
  ]);
