import {
  Inject,
  Injectable,
  NotFoundException,
  ForbiddenException,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import {
  BFF_ROUTE_MODE_KEY,
  type BffRouteMode,
} from './bff-route-mode.decorator';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';
import type { BffWebSessionRuntime } from './bff-web-session.runtime';
import { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.token';
import { BffRequestIntakeGuard } from './bff-request-intake.guard';
import { presentedCredentials } from '../common/guards/credential-channel.guard';
import { preprincipalUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import { requestMachineClass } from '../common/machine-route.helper';

/**
 * ADR-005 / AUTH-WEB-AC-004 (F10): a portal cookie and a Bearer token in one
 * request are two credential channels for one identity, so the request is
 * refused before any guard, policy or handler can pick one.
 *
 * Shared by the always-registered `AmbiguousCredentialGuard` and by
 * `BffIntakeGate`, so the refusal holds whether or not BFF is enabled.
 */
export function assertUnambiguousCredentials(
  headers: Record<string, string | string[] | undefined>,
): void {
  const presented = presentedCredentials({ headers });
  if (presented.sessionCookiePresent && presented.bearerPresent)
    throw new ForbiddenException('Ambiguous credentials');
}

/**
 * ADR-007 section 7 (the three session routes): "a Bearer token and no portal
 * cookie is denied at stage two, before the handler, with the registered 503
 * (AC-006)". Cookie plus Bearer was refused as ambiguous before this runs.
 *
 * It runs for every route declared `@BffRoute('login')`, which is exactly six:
 * sign-in (`POST auth/web-session/login`), the two provider-ceremony routes
 * (`auth/web-session/provider/start`, `auth/web-session/provider/callback`) and
 * the three recovery-ceremony routes (`auth/web-session/recovery/start`,
 * `auth/web-session/recovery/complete`, `auth/web-session/setup/complete`); and
 * for the two cookie-handle routes, refresh and logout (mode `handle`), through
 * the branch below. The five ceremony routes are NOT named by the signed
 * sentence (the ADR admits no id for them): covering them is a deliberate
 * fail-closed widening, pinned by `adr007-bearer-alone-ceremony-routes.spec.ts`.
 * A request that lacks Origin,
 * Fetch Metadata or a CSRF token gets the same refusal, so the intake checks
 * of cookie requests cannot tell a caller anything about it.
 */
function refuseBearerAlone(request: Request): void {
  const presented = presentedCredentials(request);
  if (presented.bearerPresent && !presented.sessionCookiePresent)
    throw preprincipalUnavailable('credential_channel_refused');
}

/**
 * INV-SEC-035 keeps the BFF routes and `BffIntakeGate` registered only while
 * BFF_WEB_SESSION_ENABLED=true, so this guard is registered unconditionally in
 * its place: the cookie+Bearer refusal must hold in production wiring even when
 * BFF is disabled. It reads no runtime, owns no route and admits every request
 * that is not ambiguous.
 */
@Injectable()
export class AmbiguousCredentialGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (requestMachineClass(context.switchToHttp().getRequest<object>()))
      return true;
    assertUnambiguousCredentials(
      context.switchToHttp().getRequest<Request>().headers,
    );
    return true;
  }
}

/**
 * Global intake (registered in AppModule before the throttler, subscription,
 * password and MFA guards). Disabled: BFF routes answer 404 and every other
 * request is untouched. Enabled: BFF routes follow their declared mode; plain
 * requests without a portal cookie stay on the native Bearer path unchanged.
 */
@Injectable()
export class BffIntakeGate implements CanActivate {
  private readonly principal: BffRequestIntakeGuard | null;

  constructor(
    private readonly reflector: Reflector,
    @Inject(BFF_WEB_SESSION_RUNTIME)
    private readonly runtime: BffWebSessionRuntime | null,
  ) {
    this.principal = runtime
      ? new BffRequestIntakeGuard(runtime.policy, runtime.authenticator)
      : null;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (requestMachineClass(context.switchToHttp().getRequest<object>()))
      return true;
    // ADR-005: credential confusion is denied even while BFF is disabled.
    assertUnambiguousCredentials(
      context.switchToHttp().getRequest<Request>().headers,
    );
    const mode = this.reflector.getAllAndOverride<BffRouteMode | undefined>(
      BFF_ROUTE_MODE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!this.runtime || !this.principal) {
      if (mode !== undefined) throw new NotFoundException();
      return true;
    }
    if (mode === undefined || mode === 'principal') {
      return this.principal.canActivate(context);
    }
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const policy = this.runtime.policy;
    if (mode === 'login') {
      // ADR-007: a Bearer token and no portal cookie is the registered 503
      // before any Origin, Fetch-Metadata or CSRF check.
      refuseBearerAlone(request);
      // Any supplied cookie/Bearer shape is still validated; no principal yet.
      policy.sessionHandle(request);
      policy.assertAnonymousUnsafe(request);
      return true;
    }
    refuseBearerAlone(request);
    const handle = policy.sessionHandle(request);
    if (handle === null) throw new UnauthorizedException();
    http.getResponse<Response>().set(BFF_PRIVATE_HEADERS);
    policy.assertRequest(request, handle);
    return true;
  }
}
