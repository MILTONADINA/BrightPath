import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { BffSessionAuthenticator } from './bff-session-authenticator';
import { BFF_PRIVATE_HEADERS, BffHttpPolicy } from './bff-http-policy.helper';
import { stampCredentialChannel } from './web-credentials/credential-channel';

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
 * Composed by BffIntakeGate (app.module) before subscription, password and MFA
 * guards; not registered as a global guard on its own.
 */
export class BffRequestIntakeGuard implements CanActivate {
  constructor(
    private readonly policy: BffHttpPolicy,
    private readonly authenticator: Pick<
      BffSessionAuthenticator,
      'authenticate'
    >,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<IntakeRequest>();
    validated.delete(request);
    const handle = this.policy.sessionHandle(request);
    if (handle === null) return true; // Native/anonymous intake stays separate.
    const response = http.getResponse<Response>();
    response.set(BFF_PRIVATE_HEADERS);
    this.policy.assertRequest(request, handle);
    const principal = await this.authenticator.authenticate(
      handle,
      request as Request,
    );
    request.user = principal;
    validated.set(request, principal);
    stampCredentialChannel(request); // Feature 42 FR-004: 'BFF_SESSION'.
    return true;
  }
}
