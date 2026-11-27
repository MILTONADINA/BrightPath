/**
 * FR-004 / FR-006: BP-EXPORT-001 lifecycle helpers for the legacy export
 * routes (/export/students/*, /export/staff/json, /export/grades/*). Columns
 * come only from the purpose allowlist the guard derived, reads page to
 * completeness inside tenant + school, a result that stops at the ceiling
 * declares itself partial (EXPORT_PARTIAL metadata, HTTP 200, never 206) and
 * every CSV cell is neutralized for spreadsheet consumers.
 */
import type { Response } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ExportCompleteness,
  declareExportCompleteness,
  neutralizeExportCell,
} from '../common/graph-provider-data-exchange-policy-helper';
import {
  EXPORT_MAX_ROWS,
  EXPORT_PAGE_SIZE,
  PagedSelect,
} from './export-students-paging.helper';

export type LegacyExportDataset = 'students' | 'staff' | 'grades';

/** What ExportLifecycleGuard established before the handler may read anything. */
export interface ExportLifecycleGrant {
  dataset: LegacyExportDataset;
  purpose: string;
  recipientId: string;
  organizationId: string;
  columns: string[];
}

export type ExportLifecycleCarrier = { exportLifecycle?: ExportLifecycleGrant };

/** Fail closed: a handler reached without the guard's grant never exports. */
export function requireExportLifecycle(
  req: ExportLifecycleCarrier,
  dataset: LegacyExportDataset,
): ExportLifecycleGrant {
  const grant = req.exportLifecycle;
  if (!grant || grant.dataset !== dataset) {
    throw new DomainException(
      ErrorCode.EXPORT_CAPABILITY_REQUIRED,
      'This export is not admitted under the BP-EXPORT-001 lifecycle',
      { capability: 'export.generate' },
    );
  }
  return grant;
}

/** Keeps only the allowlisted columns; nothing outside the purpose leaves. */
export function projectExportColumns(
  rows: readonly Record<string, unknown>[],
  columns: readonly string[],
): Record<string, unknown>[] {
  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const col of columns) out[col] = row[col] ?? null;
    return out;
  });
}

/** RFC 4180 CSV whose every header and cell passes neutralizeExportCell(). */
export function toLifecycleCsv(
  rows: readonly Record<string, unknown>[],
  columns: readonly string[],
): string {
  const header = columns.map((c) => neutralizeExportCell(c)).join(',');
  const body = rows.map((row) =>
    columns.map((c) => neutralizeExportCell(row[c])).join(','),
  );
  return [header, ...body].join('\r\n');
}

export interface CompletePages<T> {
  data: T[] | null;
  error: { message: string } | null;
  completeness: ExportCompleteness;
}

/**
 * Pages until a short page. Reaching the ceiling is NOT an error: the rows
 * read so far are returned with partial completeness (a one-row probe tells a
 * register of exactly `maxRows` apart from a truncated one).
 */
export async function fetchPagesWithCompleteness<T>(
  runPage: PagedSelect<T>,
  pageSize = EXPORT_PAGE_SIZE,
  maxRows = EXPORT_MAX_ROWS,
): Promise<CompletePages<T>> {
  const rows: T[] = [];
  const empty = declareExportCompleteness({ rowCount: 0, totalAvailable: 0 });
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const to = Math.min(offset + pageSize, maxRows) - 1;
    const { data, error } = await runPage(offset, to);
    if (error) return { data: null, error, completeness: empty };
    const page = data || [];
    rows.push(...page);
    if (page.length < to - offset + 1) {
      return {
        data: rows,
        error: null,
        completeness: declareExportCompleteness({
          rowCount: rows.length,
          totalAvailable: rows.length,
          ceiling: maxRows + 1,
        }),
      };
    }
  }
  const probe = await runPage(maxRows, maxRows);
  if (probe.error)
    return { data: null, error: probe.error, completeness: empty };
  const more = (probe.data || []).length > 0;
  return {
    data: rows,
    error: null,
    completeness: declareExportCompleteness({
      rowCount: rows.length,
      totalAvailable: more ? rows.length + 1 : rows.length,
      ceiling: maxRows + 1,
    }),
  };
}

/** Completeness travels as response metadata so a partial file is never mistaken for a whole one. */
export function applyCompletenessHeaders(
  res: Pick<Response, 'setHeader'>,
  completeness: ExportCompleteness,
): void {
  res.setHeader(
    'X-Export-Completeness',
    completeness.isPartial ? 'PARTIAL' : 'COMPLETE',
  );
  res.setHeader('X-Export-Row-Count', String(completeness.rowCount));
  if (completeness.isPartial) {
    res.setHeader('X-Export-Code', ErrorCode.EXPORT_PARTIAL);
    res.setHeader(
      'X-Export-Partial-Reason',
      completeness.partialReason ?? 'row_ceiling',
    );
  }
}
