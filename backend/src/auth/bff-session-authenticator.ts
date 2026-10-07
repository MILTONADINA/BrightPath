import { UnauthorizedException } from '@nestjs/common';
import type { BffSessionStore } from './bff-session.store';
import type { SupabaseStrategy } from './supabase.strategy';

/** Base BFF identity intake. HTTP policy and resource guards remain mandatory. */
export class BffSessionAuthenticator {
  constructor(
    private readonly store: Pick<BffSessionStore, 'load'>,
    private readonly strategy: Pick<
      SupabaseStrategy,
      'validateProviderAccessToken'
    >,
  ) {}

  async authenticate(handle: string) {
    return (await this.authenticateWithMaterial(handle)).principal;
  }

  /** Same boundary; also returns the durable lifetimes for the safe session DTO. */
  async authenticateWithMaterial(handle: string) {
    const material = await this.store.load(handle);
    // INV-SEC-027: intake runs before the throttler, so it must never write;
    // login and refresh already recorded this provider session.
    const principal = await this.strategy.validateProviderAccessToken(
      material.credentials.accessToken,
      { recordSession: false },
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
    // The rechecked durable row is the lifetime source; never the first read.
    return { principal, material: current };
  }
}
