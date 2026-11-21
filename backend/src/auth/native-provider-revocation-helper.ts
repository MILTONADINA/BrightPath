import { ServiceUnavailableException } from '@nestjs/common';
import { BffProviderExchange } from './bff-provider-exchange.helper';

/** Deferred revocation has no credential custody and no approved provider mechanism. */
export interface NativeProviderSessionRevoker {
  revoke(session: {
    sessionId: string;
    providerSessionId: string;
    userId: string;
    tenantId: string | null;
  }): Promise<'PROVIDER_REVOCATION_UNAVAILABLE'>;
}
export class DisabledNativeProviderSessionRevoker implements NativeProviderSessionRevoker {
  revoke(): Promise<'PROVIDER_REVOCATION_UNAVAILABLE'> {
    return Promise.resolve('PROVIDER_REVOCATION_UNAVAILABLE');
  }
}

/** Uses only this request's access token, in flight. Never persists credentials. */
export class NativeOnlineProviderRevoker {
  constructor(
    private readonly origin: string,
    private readonly apiKey: string,
    private readonly transport: typeof fetch = fetch,
  ) {}

  async revoke(accessToken: string): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      // Validate the same canonical HTTPS origin / public API key as ceremonies.
      new BffProviderExchange(this.origin, this.apiKey, 10000, this.transport);
      const response = await this.transport(
        `${this.origin}/auth/v1/logout?scope=local`,
        {
          method: 'POST',
          redirect: 'error',
          credentials: 'omit',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            apikey: this.apiKey,
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );
      await response.body?.cancel();
      if (!response.ok || controller.signal.aborted)
        throw new Error('Indeterminate');
    } catch {
      throw new ServiceUnavailableException({
        status: 'INDETERMINATE',
        providerRevocation: 'PENDING',
      });
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }
}
