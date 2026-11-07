import { q, requireUuid } from '../seed/sql-literal';

/**
 * Run a call and put its real write back afterwards, whether the call returned or threw.
 * A failing undo never hides the call's own failure: it is thrown only when the call succeeded.
 */
export async function withUndo<T>(undo: (() => void) | undefined, run: () => Promise<T>): Promise<T> {
  let result: T;
  try {
    result = await run();
  } catch (failure) {
    try {
      undo?.();
    } catch {
      // the call's own failure is the one worth reporting
    }
    throw failure;
  }
  undo?.();
  return result;
}

/**
 * PATCH /auth/session-settings upserts the tenant_settings row
 * (tenant_id, 'session_settings') with the whole body. The owner call in the
 * matrix is a real write, so the row is read before and put back after.
 */
export const readSessionSettingsSql = (tenantId: string): string =>
  `select settings::text from tenant_settings where tenant_id = ${q(requireUuid('tenant id', tenantId))} and setting_category = 'session_settings'`;

/** Put the row back as it was; no row before means no row after. */
export function restoreSessionSettingsSql(tenantId: string, before: string | undefined): string {
  const tenant = q(requireUuid('tenant id', tenantId));
  if (before === undefined) return `delete from tenant_settings where tenant_id = ${tenant} and setting_category = 'session_settings';`;
  return `update tenant_settings set settings = ${q(before)}::jsonb where tenant_id = ${tenant} and setting_category = 'session_settings';`;
}

/**
 * The cross-scope PATCH probes write a marker into one column of a foreign
 * record. A backend that wrongly accepted the call would leave it there, and
 * the next run's "the probe field must not hold the marker" precondition would
 * then fail. The column is read before the call and put back after it, but only
 * while it still holds the marker, so a refused call changes nothing.
 */
export const TAMPER_COLUMNS = {
  student: { table: 'students', column: 'first_name' },
  class: { table: 'classes', column: 'name' },
  invoice: { table: 'invoices', column: 'notes' },
} as const;

export type TamperKind = keyof typeof TAMPER_COLUMNS;

/**
 * One row: whether the column is null, and its value as a JSON string (`null` when null). JSON keeps a
 * multi-line value (a note with a line break) on ONE output line: psql prints a raw newline as a new
 * line, which the row parser would split into two rows and truncate the value.
 */
export function readTamperColumnSql(kind: TamperKind, id: string, tenantId: string): string {
  const { table, column } = TAMPER_COLUMNS[kind];
  return `select (${column} is null)::text, coalesce(to_json(${column})::text, 'null') from ${table} where id = ${q(requireUuid('record id', id))} and tenant_id = ${q(requireUuid('tenant id', tenantId))}`;
}

/** Put the column back, only where it holds the marker. `before` is the row read by readTamperColumnSql (value JSON-encoded). */
export function restoreTamperColumnSql(kind: TamperKind, id: string, tenantId: string, marker: string, before: string[] | undefined): string {
  const { table, column } = TAMPER_COLUMNS[kind];
  let value = 'null';
  if (before !== undefined) {
    const [isNull, text, ...extra] = before;
    if (isNull === undefined || text === undefined || extra.length > 0) throw new Error('tamper column read-back is malformed: expected a null flag and a value');
    if (isNull !== 'true') {
      let decoded: unknown;
      try {
        decoded = JSON.parse(text);
      } catch {
        decoded = undefined;
      }
      if (typeof decoded !== 'string') throw new Error('tamper column read-back is malformed: the value is not a JSON string');
      value = q(decoded);
    }
  }
  return `update ${table} set ${column} = ${value} where id = ${q(requireUuid('record id', id))} and tenant_id = ${q(requireUuid('tenant id', tenantId))} and ${column} = ${q(marker)};`;
}
