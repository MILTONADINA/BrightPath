import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LibraryReleaseGuard } from './library-release-gate.guard';

/**
 * Guard chain shared by every library controller. The release gate is first:
 * while no library row is released (FR-005) it denies before authentication
 * and before any role check can apply.
 */
export const LIBRARY_ROUTE_GUARDS = [
  LibraryReleaseGuard,
  SupabaseGuard,
  RolesGuard,
] as const;
