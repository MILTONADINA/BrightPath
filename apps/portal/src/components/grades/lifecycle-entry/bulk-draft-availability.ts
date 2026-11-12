/**
 * FR-005 / SC-007: the bulk grade-draft control is ABSENT unless the server
 * reports the operation enabled. FIRST_SCHOOL_PORTAL_V1 profile-denies
 * `academic-publication.grade.bulk-draft.preview/confirm` at the server, and
 * no backend route reports per-operation availability to the portal yet, so
 * availability is deny-by-default. When a server capability report exists,
 * map it here; never infer availability from a role label.
 */
export interface BulkDraftAvailability {
  enabled: boolean;
  reason: string;
}

export interface ServerOperationReport {
  /** Catalogue operation ids the server reports as admitted for this caller. */
  enabledOperations?: readonly string[];
}

export const BULK_DRAFT_OPERATIONS = [
  'academic-publication.grade.bulk-draft.preview',
  'academic-publication.grade.bulk-draft.confirm',
] as const;

export function resolveBulkDraftAvailability(
  report: ServerOperationReport | null | undefined,
): BulkDraftAvailability {
  const enabled = report?.enabledOperations;
  if (!enabled) {
    return { enabled: false, reason: 'The server has not reported this operation as enabled' };
  }
  const all = BULK_DRAFT_OPERATIONS.every((op) => enabled.includes(op));
  return all
    ? { enabled: true, reason: 'Enabled by the server' }
    : { enabled: false, reason: 'Not enabled in this release profile' };
}
