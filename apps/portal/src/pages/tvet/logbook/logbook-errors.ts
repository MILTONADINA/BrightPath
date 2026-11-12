/**
 * Error classification for the placement logbook surface. Clients
 * discriminate by the registered `code` in the `{ error: { code } }` envelope,
 * never by HTTP status alone (features/README.md cross-spec convention).
 */

export type LogbookErrorKind =
  | 'stale_version'
  | 'authority_ended'
  | 'site_suspended'
  | 'disputed'
  | 'superseded'
  | 'ungranted'
  | 'sync_conflict'
  | 'case_conflict'
  | 'disabled'
  | 'unknown';

export interface LogbookErrorInfo {
  kind: LogbookErrorKind;
  code: string | null;
  status: number | null;
}

const CODE_KIND: Record<string, LogbookErrorKind> = {
  'PLACEMENT.ENTRY_VERSION.STALE': 'stale_version',
  'WORKFLOW.VERSION.STALE': 'stale_version',
  'PLACEMENT.SUPERVISOR.NOT_CURRENT': 'authority_ended',
  'PLACEMENT.SITE.SUSPENDED': 'site_suspended',
  'PLACEMENT.ENTRY.DISPUTED': 'disputed',
  'PLACEMENT.ENTRY.SUPERSEDED': 'superseded',
  'PLACEMENT.CAPABILITY.UNGRANTED': 'ungranted',
  'PLACEMENT.ACTOR.CONFLICTED': 'ungranted',
  'PLACEMENT.SYNC.DIVERGENT': 'sync_conflict',
  'PLACEMENT.SYNC.OUT_OF_ORDER': 'sync_conflict',
  'PLACEMENT.CASE.ALREADY_OPEN': 'case_conflict',
  'PLACEMENT.CASE.NOT_OPEN': 'case_conflict',
  'PLACEMENT.CASE.STATE_INVALID': 'case_conflict',
  'PLACEMENT.CASE.ROUTE_INVALID': 'case_conflict',
  RELEASE_AUTHORITY_UNAVAILABLE: 'disabled',
  'RELEASE.OPERATION.DISABLED': 'disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'disabled',
};

export function classifyLogbookError(error: unknown): LogbookErrorInfo {
  const response = (error as { response?: { status?: number; data?: unknown } } | null)
    ?.response;
  const status = typeof response?.status === 'number' ? response.status : null;
  const body = response?.data as { error?: { code?: unknown }; code?: unknown } | undefined;
  const raw = body?.error?.code ?? body?.code;
  const code = typeof raw === 'string' ? raw : null;
  return { kind: (code && CODE_KIND[code]) || 'unknown', code, status };
}

/** Plain-language message per error kind. Nothing here implies a write succeeded. */
export const LOGBOOK_ERROR_TEXT: Record<LogbookErrorKind, string> = {
  stale_version:
    'This record changed after you loaded it. Nothing was saved. Reload to see the current version, then decide again.',
  authority_ended:
    'Your supervisor authority for this placement has ended. You can no longer attest or decide here. Earlier attestations stay attributed to the people who made them.',
  site_suspended:
    'The placement site is suspended. Attestations are stopped. Use the recovery panel for emergency or transfer.',
  disputed:
    'This entry version is disputed. It cannot be attested until a person resolves the dispute.',
  superseded:
    'This entry was corrected by a newer entry. Attest the newest version instead.',
  ungranted: 'You are not authorized for this action. Nothing was saved.',
  sync_conflict:
    'The synced entry conflicts with what the server already holds. Nothing was overwritten.',
  case_conflict:
    'The recovery case is not in a state that allows this decision. Reload the case.',
  disabled: 'This operation is not enabled in the current release. Nothing was saved.',
  unknown: 'The request failed. Nothing is shown as saved. Try again.',
};

export const needsReload = (kind: LogbookErrorKind): boolean =>
  kind === 'stale_version' || kind === 'superseded' || kind === 'case_conflict';
