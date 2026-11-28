import { createHash } from 'node:crypto';
import { neutralizeSpreadsheetValue } from './spreadsheet-injection.util';
import { displayText } from '../common/scalar-text.helper';

/**
 * BPB-API-COHORT-EXPORT FR-006, FR-007, FR-008: frozen cohort, source-change detection,
 * safe encoding and content addressing. Pure: no I/O.
 *
 * The cohort is resolved once at SNAPSHOT_BOUND as an ordered identifier set with each
 * member's source version. Generation reads only those members; if any member's current
 * version differs from the frozen one the generator reports a typed source conflict
 * instead of rendering mixed-source bytes.
 */

export interface CohortSnapshotMember {
  source_id: string;
  source_version: string;
  organization_id: string;
}

export interface CohortSnapshot {
  members: CohortSnapshotMember[];
  cohort_row_count: number;
  cohort_digest: string;
  as_of: Date;
}

export function sha256Hex(input: string | Buffer): string {
  return createHash('sha256').update(input).digest('hex');
}

/** Bind the cohort: stable order by source id, digest over (id, version, leaf). */
export function bindCohortSnapshot(
  members: ReadonlyArray<CohortSnapshotMember>,
  asOf: Date,
): CohortSnapshot {
  const ordered = [...members].sort((a, b) =>
    a.source_id < b.source_id ? -1 : a.source_id > b.source_id ? 1 : 0,
  );
  const ids = new Set<string>();
  for (const m of ordered) {
    if (ids.has(m.source_id)) throw new Error('duplicate cohort member');
    ids.add(m.source_id);
  }
  const digest = sha256Hex(
    ordered
      .map((m) => `${m.source_id}|${m.source_version}|${m.organization_id}`)
      .join('\n'),
  );
  return {
    members: ordered,
    cohort_row_count: ordered.length,
    cohort_digest: digest,
    as_of: asOf,
  };
}

export interface SourceRowVersion {
  source_id: string;
  source_version: string;
  organization_id: string;
  tenant_id: string;
}

export type SourceCheck =
  | { ok: true }
  | {
      ok: false;
      reason: 'SOURCE_CHANGED' | 'SOURCE_MISSING' | 'CROSS_SCOPE_ROW';
      changed_count: number;
    };

/**
 * FR-007: compare the rows read for rendering with the frozen members. A changed or
 * missing row is a typed conflict; a row outside the frozen tenant/leaf is refused
 * outright (per-row scope assertion at render, Security table).
 */
export function checkSourceAgainstSnapshot(
  snapshot: CohortSnapshot,
  rows: ReadonlyArray<SourceRowVersion>,
  tenantId: string,
): SourceCheck {
  const byId = new Map(rows.map((r) => [r.source_id, r]));
  for (const r of rows) {
    if (r.tenant_id !== tenantId) {
      return { ok: false, reason: 'CROSS_SCOPE_ROW', changed_count: 1 };
    }
  }
  let changed = 0;
  let missing = 0;
  for (const m of snapshot.members) {
    const row = byId.get(m.source_id);
    if (!row) {
      missing += 1;
      continue;
    }
    if (row.organization_id !== m.organization_id) {
      return { ok: false, reason: 'CROSS_SCOPE_ROW', changed_count: 1 };
    }
    if (row.source_version !== m.source_version) changed += 1;
  }
  if (rows.length > snapshot.members.length) {
    return { ok: false, reason: 'CROSS_SCOPE_ROW', changed_count: 1 };
  }
  if (missing > 0) {
    return { ok: false, reason: 'SOURCE_MISSING', changed_count: missing };
  }
  if (changed > 0) {
    return { ok: false, reason: 'SOURCE_CHANGED', changed_count: changed };
  }
  return { ok: true };
}

/** Quote a CSV cell after formula neutralisation (FR-006 injection outcome). */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const neutral = neutralizeSpreadsheetValue(displayText(value));
  const text = String(neutral).replace(/\r\n|\r|\n/g, ' ');
  return `"${text.replace(/"/g, '""')}"`;
}

export interface RenderedCsv {
  bytes: Buffer;
  digest: string;
  row_count: number;
}

/**
 * Render rows (already restricted to the frozen members) to CSV and content-address the
 * bytes. Only `columns` are emitted, so no unlisted column can leak.
 */
export function renderCohortCsv(
  columns: readonly string[],
  rows: ReadonlyArray<Record<string, unknown>>,
  rowCap: number,
): RenderedCsv {
  const limited = rows.slice(0, Math.max(rowCap, 0));
  const lines = [columns.map(csvCell).join(',')];
  for (const row of limited) {
    lines.push(columns.map((c) => csvCell(row[c])).join(','));
  }
  const bytes = Buffer.from(`${lines.join('\r\n')}\r\n`, 'utf8');
  return { bytes, digest: sha256Hex(bytes), row_count: limited.length };
}

/** FR-006 unsafe active output: refuse HTML/script/macro markers in any non-CSV render. */
export function containsActiveContent(bytes: Buffer): boolean {
  const head = bytes.subarray(0, 1_048_576).toString('latin1').toLowerCase();
  return (
    head.includes('<script') ||
    head.includes('/javascript') ||
    head.includes('/js ') ||
    head.includes('/launch') ||
    head.includes('/openaction') ||
    head.includes('vbaproject')
  );
}

/** FR-008: the issue binding that makes a server artifact attributable. */
export interface ServerIssueBinding {
  source_digest: string;
  template_id: string;
  template_version: string;
  locale: string;
  artifact_digest: string;
}

export function issueBindingDigest(b: ServerIssueBinding): string {
  return sha256Hex(
    [
      b.source_digest,
      b.template_id,
      b.template_version,
      b.locale,
      b.artifact_digest,
    ].join('|'),
  );
}
