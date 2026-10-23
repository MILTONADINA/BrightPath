import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { APP_ROLES } from '../auth/app-roles';
import { requireTenantId } from '../common/require-tenant-id';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';

/**
 * Rollout flag of the copy-level custody model (spec Rollout, step 4): server
 * evaluated per tenant and default OFF. While it is off the legacy counter-based
 * circulation (`POST /library/borrow`, `POST /library/return/:id`) is the only
 * circulation and the custody writes (`POST /library/loans`, `.../return`) are
 * answered as disabled; once a tenant switches it on, the custody transitions are
 * the source of truth and the legacy writes are answered as disabled, so one title
 * can never be lent through both systems (the legacy path keeps `available_copies`
 * and never touches a copy's custody). A flag can only narrow what the active
 * release profile admits; it never enables an operation the profile does not list.
 */
export const LIBRARY_CUSTODY_FLAG = 'library.custody';

/**
 * Reads the tenant's circulation mode. It FAILS CLOSED: when the flag cannot be
 * read nothing is written, because a write against the wrong source of truth is
 * the failure these guards exist to prevent. Must follow SupabaseGuard (it reads
 * the principal).
 */
async function custodyModeOn(
  flags: FeatureFlagsService,
  context: ExecutionContext,
): Promise<boolean> {
  const request = context
    .switchToHttp()
    .getRequest<{ user?: { tenant_id?: string | null } }>();
  // A principal with no tenant is refused (403) before any flag read: the flag is
  // evaluated per tenant and must never see an undefined one.
  const tenantId = requireTenantId(request.user?.tenant_id);
  try {
    return await flags.isEnabled(LIBRARY_CUSTODY_FLAG, tenantId);
  } catch {
    throw new ServiceUnavailableException({
      code: 'LIBRARY.CIRCULATION_MODE.UNAVAILABLE',
      message:
        'The circulation mode could not be read, so nothing was changed. Try again.',
    });
  }
}

/**
 * The single disabled-operation response (O-53-4, working label until feature 53
 * registers it): identical for every unadmitted operation.
 */
const operationDisabled = () =>
  new NotFoundException({
    statusCode: 404,
    code: 'RELEASE.OPERATION.DISABLED',
    message: 'This operation is not available.',
  });

/** Refuses a legacy circulation write for a tenant that runs on custody transitions. */
@Injectable()
export class LibraryLegacyCirculationGuard implements CanActivate {
  constructor(private readonly flags: FeatureFlagsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (await custodyModeOn(this.flags, context)) throw operationDisabled();
    return true;
  }
}

/**
 * The complement: refuses a CUSTODY circulation write (a loan or a return on a
 * copy) while the tenant still runs the legacy counters. The two systems keep
 * separate books over the same physical stock - the legacy path moves
 * `available_copies` and never a copy's custody - so a title lent through one
 * and the other at once is double-lent. Exactly one is writable per tenant.
 */
@Injectable()
export class LibraryCustodyCirculationGuard implements CanActivate {
  constructor(private readonly flags: FeatureFlagsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!(await custodyModeOn(this.flags, context))) throw operationDisabled();
    return true;
  }
}

/**
 * A LEGACY circulation write: desk roles only, and only while the tenant has not
 * switched to custody transitions. Replaces the route's `@Roles(...)`.
 */
export const LegacyCirculationRoute = (): MethodDecorator =>
  applyDecorators(
    Roles(APP_ROLES.ADMIN, APP_ROLES.LIBRARIAN),
    UseGuards(LibraryLegacyCirculationGuard),
  );

/** A CUSTODY circulation write: only once the tenant has switched to custody transitions. */
export const CustodyCirculationRoute = (): MethodDecorator =>
  UseGuards(LibraryCustodyCirculationGuard);
