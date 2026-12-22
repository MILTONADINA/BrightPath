import {
  Inject,
  Injectable,
  Optional,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { TenantProvisioningStepUpGuard } from '../../domain-persistence/tenant-provisioning-step-up.guard';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { invitationElevationRoute } from './invitation-elevation.helper';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.runtime';
import { deriveCredentialChannel } from './credential-channel';
import {
  delegatesProvisioningElevation,
  elevationPurposeFor,
} from './elevation-purpose-routes';
import {
  requirePurposeElevation,
  type PurposeElevationRuntime,
} from './purpose-elevation.helper';

/**
 * Feature 42 FR-009 / US-42.4 global elevation stage.
 *
 * Not registered as an APP_GUARD: PurposeElevationInterceptor runs this
 * decision after every guard (release gates and authorization first,
 * INV-SEC-276) and before every other interceptor and the handler. For a
 * route named in
 * ELEVATION_PURPOSE_ROUTES and a request on the BFF_SESSION channel, a live
 * elevation for that exact purpose, session, principal and tenant is required
 * (403 AUTH.ELEVATION.REQUIRED). This is how tenant-lifecycle routes are
 * protected without growing their controller.
 *
 * Other channels are untouched here: a native Bearer principal is only
 * established later by the route's SupabaseGuard, and its existing behaviour
 * (RecentReauthGuard proof on role-grant routes) is unchanged. Unmapped
 * routes are left to RecentReauthGuard, which denies them on the BFF channel.
 */
@Injectable()
export class PurposeElevationGuard implements CanActivate {
  constructor(
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: PurposeElevationRuntime | null = null,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const routeGuards: unknown = Reflect.getMetadata(
      GUARDS_METADATA,
      context.getHandler(),
    );
    // This route's guard checks the exact operation/intent/body binding; the
    // general verifier deliberately excludes bound first-school elevations.
    // Missing route-guard wiring never creates a delegation bypass.
    if (
      delegatesProvisioningElevation(
        context.getClass()?.name,
        context.getHandler()?.name,
      ) &&
      Array.isArray(routeGuards) &&
      routeGuards.includes(TenantProvisioningStepUpGuard)
    )
      return true;
    const purpose = elevationPurposeFor(
      context.getClass()?.name,
      context.getHandler()?.name,
    );
    if (purpose === null) return true;
    // The named route guard atomically spends the exact request binding before
    // the service path. No delegation if that guard is absent.
    if (
      invitationElevationRoute(
        context.getClass()?.name,
        context.getHandler()?.name,
      ) &&
      Array.isArray(routeGuards) &&
      routeGuards.includes(RecentReauthGuard)
    )
      return true;
    const request = context.switchToHttp().getRequest<Request>();
    if (deriveCredentialChannel(request) !== 'BFF_SESSION') return true;
    await requirePurposeElevation(this.runtime ?? null, request, purpose);
    return true;
  }
}
