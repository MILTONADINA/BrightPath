import { format } from 'date-fns';
import { createCsvBlob } from '@/lib/exports/portal-export';
import { downloadBlob } from '@/lib/utils/download';
import { buildCsv } from '@/lib/csv/serializeCsv';
import {
  createTenantIsolationAuditSnapshot,
  readCompleteAuditSnapshot,
  type AuditFact,
  type AuditSearchFilters,
  type AuditSnapshot,
} from '@/lib/api/tenant-isolation-audit';
import { TenantIsolationRequestError } from '@/lib/api/tenant-isolation-errors';

/**
 * Feature 37 FR-009 / US-37.1 snapshot export: create one bound snapshot,
 * read every page of it, and only when the row count equals the snapshot's
 * cohort_count build a metadata-only CSV (never a payload). Offline, expired
 * or drifted means no file at all.
 *
 * Open question (s37): the spec names no export size limit or data-class
 * approval for audit exports; the traversal is bounded only by cohort_count.
 */
const COLUMNS: (keyof AuditFact)[] = [
  'created_at',
  'action',
  'resource_type',
  'resource_id',
  'user_id',
  'school_id',
  'tenant_id',
  'status',
  'id',
];

export function auditFactsToCsv(rows: readonly AuditFact[], snapshot: AuditSnapshot): string {
  return buildCsv(auditFactRows(rows, snapshot), { lineEnding: '\n' });
}

function auditFactRows(rows: readonly AuditFact[], snapshot: AuditSnapshot) {
  const header = [
    `# Snapshot ${snapshot.id} as of ${snapshot.as_of}; ${snapshot.cohort_count} record(s); complete cohort`,
  ];
  return [header, COLUMNS, ...rows.map((row) => COLUMNS.map((column) => row[column]))];
}

export async function exportAuditSnapshot(
  filters: AuditSearchFilters,
  intentId: string,
  filenamePrefix: string
): Promise<AuditSnapshot> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new TenantIsolationRequestError({ kind: 'OFFLINE', code: null, retryAfterSeconds: null });
  }
  const snapshot = await createTenantIsolationAuditSnapshot(filters, intentId);
  const rows = await readCompleteAuditSnapshot(snapshot);
  const csv = buildCsv(auditFactRows(rows, snapshot), { lineEnding: '\n' });
  downloadBlob(
    createCsvBlob(csv),
    `${filenamePrefix}-${format(new Date(), 'yyyy-MM-dd-HHmm')}.csv`
  );
  return snapshot;
}
