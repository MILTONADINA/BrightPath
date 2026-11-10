import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';

/**
 * BP-RELEASE-AC-001 / FR-005 (features/feature-23-library.md, Release Status).
 *
 * Library requirement rows enabled by an approved release profile. The
 * FIRST_SCHOOL_PORTAL_V1 position of all ten library rows is "Not listed:
 * disabled", so no row is enabled and this list is empty. Enabling a row needs
 * the ADR-007 envelope and owner decisions; a row cannot be enabled by a role
 * label, a route being installed, or a client flag.
 */
export const LIBRARY_RELEASE_ENABLED_ROWS: readonly string[] = [];

/** True only when an approved profile enables at least one library row. */
export function isLibraryFamilyReleased(
  enabledRows: readonly string[] = LIBRARY_RELEASE_ENABLED_ROWS,
): boolean {
  return enabledRows.length > 0;
}

/**
 * Denies every library route while no library row is released. The denial is
 * the absence of the route (404), with a coded body and no tenant, school or
 * user identifiers. It runs before authentication so a disabled route reveals
 * nothing about the caller. Applied first on every library controller.
 */
@Injectable()
export class LibraryReleaseGuard implements CanActivate {
  canActivate(): boolean {
    if (isLibraryFamilyReleased()) return true;
    throw new NotFoundException({
      statusCode: 404,
      code: 'LIBRARY_NOT_RELEASED',
      message: 'Not found',
    });
  }
}
