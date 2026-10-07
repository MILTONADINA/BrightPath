import {
  Inject,
  Injectable,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';
import type { BffCredentialBinding } from './bff-session-crypto.helper';
import { projectWebSession } from './bff-web-session-projection.helper';
import {
  BffWebSessionRuntime,
  type BffWebSessionComponents,
} from './bff-web-session.runtime';
import type {
  BffCsrfResponseDto,
  BffPasswordLoginDto,
  BffWebSessionResponseDto,
} from './dto/bff-web-session.dto';

type HttpRequest = Pick<Request, 'headers' | 'rawHeaders' | 'method'>;
type HttpResponse = Pick<Response, 'set' | 'append'>;
type Issued = Pick<
  Awaited<ReturnType<BffWebSessionComponents['lifecycle']['refresh']>>,
  | 'handle'
  | 'principal'
  | 'emailConfirmedAt'
  | 'idleExpiresAt'
  | 'absoluteExpiresAt'
> & { binding: Pick<BffCredentialBinding, 'scope' | 'tenantId'> };

/**
 * ADR-005 web session transitions over the reviewed policy, lifecycle and
 * authenticator. Every method sets private no-store headers first. Provider
 * credentials never reach a response; only the opaque handle does, in the
 * Set-Cookie header. The ordinary intake guard skips these routes; each one
 * applies its own explicit Origin/Fetch-Metadata/CSRF contract here.
 */
/** Test-only clock seam; production resolves nothing and uses Date.now. */
export const BFF_CLOCK = 'BFF_WEB_SESSION_CLOCK';

@Injectable()
export class BffWebSessionService {
  private readonly now: () => number;

  constructor(
    private readonly runtime: BffWebSessionRuntime,
    @Optional() @Inject(BFF_CLOCK) now?: () => number,
  ) {
    this.now = now ?? Date.now;
  }

  private components(response: HttpResponse): BffWebSessionComponents {
    response.set(BFF_PRIVATE_HEADERS);
    const components = this.runtime.components;
    if (components === null)
      throw new ServiceUnavailableException('Web session sign-in is disabled');
    return components;
  }

  private clearCookie(response: HttpResponse): void {
    response.append(
      'Set-Cookie',
      this.components(response).policy.clearCookie(),
    );
  }

  /** Publish one issued session: allowlisted body, opaque handle only in Set-Cookie. */
  issueSession(
    response: HttpResponse,
    components: BffWebSessionComponents,
    session: Issued,
  ): BffWebSessionResponseDto {
    // Project before publishing the cookie: a rejected projection issues nothing.
    const body = projectWebSession({
      principal: session.principal,
      binding: session.binding,
      emailConfirmedAt: session.emailConfirmedAt,
      idleExpiresAt: session.idleExpiresAt,
      absoluteExpiresAt: session.absoluteExpiresAt,
      csrfToken: components.policy.csrfToken(session.handle),
    });
    response.append(
      'Set-Cookie',
      components.policy.sessionCookie(
        session.handle,
        session.absoluteExpiresAt,
        new Date(this.now()),
      ),
    );
    return body;
  }

  /** Email/password ceremony. A presented cookie is replaced, never authority. */
  async login(
    request: HttpRequest,
    response: HttpResponse,
    body: BffPasswordLoginDto,
  ): Promise<BffWebSessionResponseDto> {
    const components = this.components(response);
    const presented = components.policy.assertCeremonyRequest(request);
    const session = await components.lifecycle.passwordLogin(
      body.email,
      body.password,
    );
    // The replaced browser session is revoked only after the new one exists;
    // its holder could already revoke it, and failure never affects login.
    if (presented !== null && presented !== session.handle)
      await components.store.revoke(presented).catch(() => undefined);
    return this.issueSession(response, components, session);
  }

  /** Ordinary authenticated read of the live principal and CSRF value. */
  async current(
    request: HttpRequest,
    response: HttpResponse,
  ): Promise<BffWebSessionResponseDto> {
    const { policy, authenticator, lifecycle } = this.components(response);
    const handle = policy.sessionHandle(request);
    if (handle === null)
      throw new UnauthorizedException('Web session cookie required');
    policy.assertRequest(request, handle);
    const { principal, material } =
      await authenticator.authenticateWithMaterial(handle);
    return projectWebSession({
      principal,
      binding: material.binding,
      emailConfirmedAt: await lifecycle.emailConfirmedAt(principal.userId),
      idleExpiresAt: material.idleExpiresAt,
      absoluteExpiresAt: material.absoluteExpiresAt,
      csrfToken: policy.csrfToken(handle),
    });
  }

  /** Handle-bound CSRF probe: no database, no authentication, no authority. */
  csrf(request: HttpRequest, response: HttpResponse): BffCsrfResponseDto {
    const { policy } = this.components(response);
    const handle = policy.assertCeremonyRequest(request);
    if (handle === null)
      throw new UnauthorizedException('Web session cookie required');
    return { csrfToken: policy.csrfToken(handle) };
  }

  /** Explicit transition: the stored access token may already be expired. */
  async refresh(
    request: HttpRequest,
    response: HttpResponse,
  ): Promise<BffWebSessionResponseDto> {
    const components = this.components(response);
    const handle = components.policy.sessionHandle(request);
    if (handle === null)
      throw new UnauthorizedException('Web session cookie required');
    components.policy.assertRequest(request, handle);
    // A denied refresh never clears the cookie: a losing concurrent refresh is
    // indistinguishable from revocation here, and its late response must not
    // evict the winner's rotated cookie. Login replaces it; logout clears it.
    return this.issueSession(
      response,
      components,
      await components.lifecycle.refresh(handle),
    );
  }

  /** Revocation-only locator; a rotated historical handle may still log out. */
  async logout(request: HttpRequest, response: HttpResponse): Promise<void> {
    const components = this.components(response);
    const handle = components.policy.assertCeremonyRequest(request);
    if (handle !== null) {
      components.policy.assertRequest(request, handle); // CSRF stays mandatory.
      await components.lifecycle.logout(handle);
    }
    this.clearCookie(response);
  }
}
