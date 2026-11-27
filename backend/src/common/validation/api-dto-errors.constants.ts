/**
 * Feature 53 (BPB-API-DTO-ERRORS) shared bounds. One declaration feeds the
 * contract-report query DTO, its OpenAPI schema and the hostile-payload spec
 * fixture, so a bound cannot drift between the published schema and the wire.
 */

/** FR-003 / API Requirements: no collection or page exceeds 100 items. */
export const API_DTO_ERRORS_COLLECTION_MAX = 100;

/** Default page size of the contract report (keyset-paginated lists: 25). */
export const API_DTO_ERRORS_DEFAULT_PAGE_SIZE = 25;
