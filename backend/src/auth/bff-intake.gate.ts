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
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from './bff-web-session.runtime';
import { BffRequestIntakeGuard } from './bff-request-intake.guard';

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
    // ADR-005: credential confusion is denied even while BFF is disabled.
    const headers = context.switchToHttp().getRequest<Request>().headers;
    if (
      headers.cookie &&
      /(?:^|;)\s*__Host-bp_session=/.test(headers.cookie) &&
      /^Bearer\s/i.test(headers.authorization ?? '')
    )
      throw new ForbiddenException('Ambiguous credentials');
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
      // Any supplied cookie/Bearer shape is still validated; no principal yet.
      policy.sessionHandle(request);
      policy.assertAnonymousUnsafe(request);
      return true;
    }
    const handle = policy.sessionHandle(request);
    if (handle === null) throw new UnauthorizedException();
    http.getResponse<Response>().set(BFF_PRIVATE_HEADERS);
    policy.assertRequest(request, handle);
    return true;
  }
}
