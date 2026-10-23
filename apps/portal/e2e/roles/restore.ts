import { q, requireUuid } from '../seed/sql-literal';

/** Run a call and put its real write back afterwards, whether the call returned or threw. */
export async function withUndo<T>(undo: (() => void) | undefined, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } finally {
    undo?.();
  }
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
