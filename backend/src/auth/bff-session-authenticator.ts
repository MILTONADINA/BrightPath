import { UnauthorizedException } from '@nestjs/common';
import type { BffSessionStore } from './bff-session.store';
import type { SupabaseStrategy } from './supabase.strategy';
import type { Request } from 'express';

type Principal = Awaited<
  ReturnType<SupabaseStrategy['validateProviderAccessToken']>
>;
type SessionBinding = { sessionId: string; generation: number };

/** The BFF session each principal this authenticator returned was loaded from. */
const bffSessions = new WeakMap<object, SessionBinding>();

export function bffSessionBindingOf(principal: object): SessionBinding | null {
  return bffSessions.get(principal) ?? null;
}

/**
 * The caller's own BFF session id, only for a principal produced by an actual
 * BFF intake (never from a request field); null for a bearer principal.
 */
export function bffSessionIdOf(principal: unknown): string | null {
  return typeof principal === 'object' && principal !== null
    ? (bffSessions.get(principal)?.sessionId ?? null)
    : null;
}

/** Base BFF identity intake. HTTP policy and resource guards remain mandatory. */
export class BffSessionAuthenticator {
  constructor(
    private readonly store: Pick<BffSessionStore, 'load'>,
    private readonly strategy: Pick<
      SupabaseStrategy,
      'validateProviderAccessToken'
    >,
    private readonly elevation?: (
      principal: Principal,
      sessionId: string,
      request?: Request,
    ) => Promise<Principal>,
  ) {}

  async authenticate(handle: string, request?: Request): Promise<Principal> {
    const material = await this.store.load(handle);
    const principal = await this.strategy.validateProviderAccessToken(
      material.credentials.accessToken,
    );
    if (
      principal.userId !== material.binding.userId ||
      principal.tenant_id !== material.binding.tenantId
    ) {
      throw new UnauthorizedException(
        'BFF session identity changed; sign in again',
      );
    }
    // Account validation is asynchronous. Recheck durable session authority
    // before returning; logout/rotation during that work must invalidate it.
    const effective = this.elevation
      ? await this.elevation(principal, material.binding.sessionId, request)
      : principal;
    const current = await this.store.load(handle);
    if (
      current.binding.sessionId !== material.binding.sessionId ||
      current.binding.userId !== material.binding.userId ||
      current.binding.tenantId !== material.binding.tenantId ||
      current.binding.scope !== material.binding.scope ||
      current.binding.generation !== material.binding.generation
    ) {
      throw new UnauthorizedException('BFF session changed during validation');
    }
    // This is a backend principal, not a browser response projection.
    // Subsequent role/subscription/MFA/resource guards are not bypassed here.
    bffSessions.set(effective, {
      sessionId: current.binding.sessionId,
      generation: current.binding.generation,
    });
    return effective;
  }
}
