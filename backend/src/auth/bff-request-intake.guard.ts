import { ForbiddenException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import type { BffSessionAuthenticator } from './bff-session-authenticator';
import { BFF_PRIVATE_HEADERS, BffHttpPolicy } from './bff-http-policy.helper';
import { BFF_TRANSITION_KEY } from './bff-transition.decorator';
import {
  WEB_SESSION_REFUSED_CODE,
  webSessionRefusal,
} from './web-session-refused.registry';

type Principal = Awaited<ReturnType<BffSessionAuthenticator['authenticate']>>;
// Model the actual canonical result (including nullable pretenant scope), not
// Express's older, narrower JWT declaration. This is never a browser DTO.
type IntakeRequest = Omit<Request, 'user'> & { user?: Principal };
const validated = new WeakMap<object, Principal>();

/** Only an actual intake on this exact request can establish the bridge. */
export function hasValidatedBffPrincipal(request: { user?: unknown }): boolean {
  const principal = validated.get(request);
  return principal !== undefined && request.user === principal;
}

/**
 * Mounted application-wide through BffGlobalIntakeGuard (INV-SEC-027), after
 * release admission and BEFORE the throttler and the global subscription,
 * password and MFA guards. It is inert while the runtime is disabled.
 */
export class BffRequestIntakeGuard implements CanActivate {
  constructor(
    private readonly policy: BffHttpPolicy,
    private readonly authenticator: Pick<
      BffSessionAuthenticator,
      'authenticate'
    >,
    private readonly reflector?: Pick<Reflector, 'getAllAndOverride'>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<IntakeRequest>();
    validated.delete(request);
    // Only an explicitly marked transition route owns its own cookie policy
    // (refresh with an expired access token, logout by a historical handle).
    // @Public() and every other route still receive ordinary intake.
    if (
      this.reflector?.getAllAndOverride<boolean>(BFF_TRANSITION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) === true
    )
      return true;
    const handle = this.policy.sessionHandle(request);
    if (handle === null) return true; // Native/anonymous intake stays separate.
    const response = http.getResponse<Response>();
    response.set(BFF_PRIVATE_HEADERS);
    this.policy.assertRequest(request, handle);
    // INV-SEC-030: a cookie principal never reaches a credential-planting
    // route. Refused after the exact request contract, before any read.
    const route = (request as { route?: { path?: unknown } }).route;
    if (webSessionRefusal(request.method, route?.path))
      throw new ForbiddenException({
        statusCode: 403,
        code: WEB_SESSION_REFUSED_CODE,
        message:
          'This action is not available while signed in on the web portal.',
      });
    const principal = await this.authenticator.authenticate(handle);
    request.user = principal;
    validated.set(request, principal);
    return true;
  }
}
