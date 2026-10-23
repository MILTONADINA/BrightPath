/**
 * GET /admin/import-history consumer (INV-CONTRACT-035).
 *
 * The API returns persisted `audit_logs` rows: the import facts live inside
 * `changes` and the timestamp is `created_at`; `resource_id` is the import job
 * id. The Data Tools table wants a flat row, so the mapping lives here, once.
 */

export interface ImportHistoryRow {
  /** audit_logs row id (React key). */
  id: string;
  /** Import job id (`resource_id`); the details dialog loads the job by it. */
  job_id: string | null;
  file_name: string;
  import_type: string;
  records_total: number;
  records_success: number;
  records_failed: number;
  /** `completed` | `failed` | the raw server status. */
  status: string;
  /** ISO timestamp the outcome was recorded (`created_at`). */
  started_at: string;
}

export interface ImportHistoryPage {
  rows: ImportHistoryRow[];
  hasMore: boolean;
  /** Opaque `meta.nextCursor`; send it back as `after` for the next page. */
  nextCursor: string | null;
  total: number | null;
}

const ACTION_PREFIX = 'import_';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function toImportHistoryRow(raw: unknown): ImportHistoryRow {
  if (!isRecord(raw) || typeof raw.id !== 'string') {
    throw new Error('Import history row is malformed');
  }
  const changes = isRecord(raw.changes) ? raw.changes : {};
  const action = typeof raw.action === 'string' ? raw.action : '';
  const status = text(raw.status, 'unknown');
  return {
    id: raw.id,
    job_id: typeof raw.resource_id === 'string' ? raw.resource_id : null,
    file_name: text(changes.file_name, 'Bulk import'),
    import_type: text(
      changes.import_type,
      action.startsWith(ACTION_PREFIX) ? action.slice(ACTION_PREFIX.length) : 'import',
    ),
    records_total: count(changes.records_total),
    records_success: count(changes.records_success),
    records_failed: count(changes.records_failed),
    status: status === 'success' ? 'completed' : status,
    started_at: text(raw.created_at, ''),
  };
}

/**
 * `backendApi` unwraps the `{ success, data, meta }` envelope: the array is
 * `response.data` and the page meta rides on the response itself.
 */
export function toImportHistoryPage(response: unknown): ImportHistoryPage {
  if (!isRecord(response) || !Array.isArray(response.data)) {
    throw new Error('Import history response is malformed');
  }
  const meta = isRecord(response.meta) ? response.meta : {};
  return {
    rows: response.data.map(toImportHistoryRow),
    hasMore: meta.hasMore === true,
    nextCursor: typeof meta.nextCursor === 'string' ? meta.nextCursor : null,
    total: typeof meta.total === 'number' ? meta.total : null,
  };
}
