/**
 * FR-008 / OWNER-EXPORT-001 Option A (FIRST_SCHOOL_PORTAL_V1): staff read rows
 * on screen. The portal must not offer client-generated CSV/XLSX/JSON/PDF of
 * loaded rows, so every such control renders only when this capability is
 * admitted. It is false in this release profile and no environment switch
 * exists. The code paths are retained (not deleted) for a later profile that
 * replaces them with a server-issued, frozen export (FR-004 to FR-006).
 */
export const CLIENT_ROW_EXPORT_ADMITTED: boolean = false;
