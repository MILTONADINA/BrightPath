/**
 * Portal compatibility bridge for canonical shared RBAC contracts.
 * New cross-surface role changes belong in the backend contract and shared
 * package, not in a portal-only copy.
 */
export {
  APP_ROLES,
  PERMISSIONS,
  ROLE_ALIASES,
  ROLE_HIERARCHY,
  assertValidRole,
  getAllRoles,
  isValidRole,
  normalizeRole,
  selectHighestAuthorityRole,
} from '@brightpath/shared/roles';
export type { AppRole } from '@brightpath/shared/roles';
