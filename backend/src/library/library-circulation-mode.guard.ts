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
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';

/**
 * Rollout flag of the copy-level custody model (spec Rollout, step 4): server
 * evaluated per tenant and default OFF. While it is off the legacy counter-based
 * circulation (`POST /library/borrow`, `POST /library/return/:id`) is the only
 * circulation; once a tenant switches it on, the custody transitions are the
 * source of truth and the legacy writes are answered as disabled, so one title
 * can never be lent through both systems (the legacy path keeps `available_copies`
 * and never touches a copy's custody). A flag can only narrow what the active
 * release profile admits; it never enables an operation the profile does not list.
 */
export const LIBRARY_CUSTODY_FLAG = 'library.custody';

/**
 * Refuses a legacy circulation write for a tenant that runs on custody
 * transitions. It FAILS CLOSED: when the flag cannot be read the legacy write is
 * not made, because a write against the wrong source of truth is the failure this
 * guard exists to prevent. Must follow SupabaseGuard (it reads the principal).
 */
@Injectable()
export class LibraryLegacyCirculationGuard implements CanActivate {
  constructor(private readonly flags: FeatureFlagsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: { tenant_id?: string } }>();
    let custodyOn: boolean;
    try {
      custodyOn = await this.flags.isEnabled(
        LIBRARY_CUSTODY_FLAG,
        request.user?.tenant_id,
      );
    } catch {
      throw new ServiceUnavailableException({
        code: 'LIBRARY.CIRCULATION_MODE.UNAVAILABLE',
        message:
          'The circulation mode could not be read, so nothing was changed. Try again.',
      });
    }
    if (custodyOn) {
      // The single disabled-operation response (O-53-4, working label until
      // feature 53 registers it): identical for every unadmitted operation.
      throw new NotFoundException({
        statusCode: 404,
        code: 'RELEASE.OPERATION.DISABLED',
        message: 'This operation is not available.',
      });
    }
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
