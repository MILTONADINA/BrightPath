import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LibraryReleaseGuard } from './library-release-gate.guard';
import { LibraryCapabilityGuard } from './library-capability.guard';

/**
 * Guard chain shared by every library controller. The release gate is first:
 * while no library row is released (FR-005) it denies before authentication
 * and before any role check can apply. The capability guard is last: the role
 * guard derives the school scope, and the capability grant is the authority
 * (FR-001; no role label grants it).
 */
export const LIBRARY_ROUTE_GUARDS = [
  LibraryReleaseGuard,
  SupabaseGuard,
  RolesGuard,
  LibraryCapabilityGuard,
] as const;
