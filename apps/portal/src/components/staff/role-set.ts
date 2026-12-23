/**
 * BM-064: a role save replaces a whole set, so it names the set it was built on
 * and the server refuses it when that set is no longer the stored one.
 */
import { normalizeRoles } from '@/contexts/auth-utils';
import { USER_ROLES } from '@/lib/constants/roles';

export interface RoleRow {
  role: string;
  organization_id?: string | null;
}

/** The toast for a refused save, said even after its dialog has closed. */
export const STALE_ROLES_MESSAGE = 'Nothing was saved: these roles changed after you opened them.';

/** The server's stale-read refusal, told by its code: another 409 means something else. */
export function isStaleRoleSave(error: unknown): boolean {
  const response = (
    error as { response?: { status?: number; data?: { error?: { code?: unknown } } } } | null
  )?.response;
  return response?.status === 409 && response.data?.error?.code === 'SYNC.CONFLICT';
}

/** The stored role names of one school, or of the tenant-wide set when none is named. */
export function rolesIn(rows: RoleRow[], organizationId?: string | null): string[] {
  return rows
    .filter((row) => (row.organization_id ?? null) === (organizationId ?? null))
    .map((row) => row.role);
}

/** The school every row belongs to; none when there are no rows, several schools or a tenant-wide row. */
export function soleSchool(rows: RoleRow[]): string | undefined {
  const first = rows[0]?.organization_id ?? undefined;
  return rows.every((row) => (row.organization_id ?? undefined) === first) ? first : undefined;
}

export function canonicalNames(roles: string[]): string[] {
  return [...new Set(normalizeRoles(roles.map((role) => ({ role }))).map((row) => row.role))];
}

const label = (role: string) => USER_ROLES.find((entry) => entry.value === role)?.label ?? role;

/** Which roles were added and removed between the set read before and the one read now. */
export function describeRoleChange(before: string[], after: string[]): string {
  const was = canonicalNames(before);
  const now = canonicalNames(after);
  const added = now.filter((role) => !was.includes(role)).map(label);
  const removed = was.filter((role) => !now.includes(role)).map(label);
  return [
    added.length > 0 ? `Added: ${added.join(', ')}.` : '',
    removed.length > 0 ? `Removed: ${removed.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
