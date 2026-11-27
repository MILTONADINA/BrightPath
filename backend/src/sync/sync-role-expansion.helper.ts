import {
  AppRole,
  expandRoleImplications,
  normalizeRole,
} from '../auth/app-roles';

/**
 * The role set the per-table sync gates must match against.
 *
 * `RolesGuard` deliberately puts the ASSIGNED, UNEXPANDED roles on
 * `request.userRoles` (roles.guard.ts) while authorizing the ROUTE against
 * `expandRoleImplications(...)`. That split is right for per-role policy
 * tables, where an implied role must never become a loophole around an
 * explicit deny — but it is wrong for a gate that mirrors an online CREATE's
 * `@Roles(...)` set, because that set is itself evaluated post-expansion.
 *
 * The consequence was a dead-end: a `class_teacher` passed
 * `@Roles(...SYNC_WRITE_ROLES)` on POST /sync/record/attendance_records (the
 * list contains CLASS_TEACHER), then hit `UPSERT_ROLE_MAP.attendance_records =
 * ['admin','teacher']` and got a 403 — for a register the ONLINE endpoint
 * accepts from the same teacher, because app-roles.ts declares
 * `CLASS_TEACHER → TEACHER`. Offline, that 403 does not surface as a rejected
 * request; it dead-letters the queued register.
 *
 * Expanding here does not over-grant: the runner still calls
 * assertCanMarkClass, which confines a non-privileged teacher to a class that
 * is actually theirs.
 */
export function expandSyncRoles(roles: string[] | undefined): string[] {
  const canonical = (roles ?? [])
    .map((role) => normalizeRole(role))
    .filter((role): role is AppRole => role !== null);
  const expanded = expandRoleImplications(canonical) as string[];
  // Keep any raw string the normaliser did not recognise: the per-table maps
  // are plain strings, and dropping an unknown role here would silently widen
  // nothing but could narrow an existing grant.
  for (const raw of roles ?? []) {
    if (!expanded.includes(raw)) expanded.push(raw);
  }
  return expanded;
}
