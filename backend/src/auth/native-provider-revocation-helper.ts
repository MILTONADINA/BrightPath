import { ServiceUnavailableException } from '@nestjs/common';
import { BffProviderExchange } from './bff-provider-exchange.helper';
import { providerPrincipalRequest } from './provider-principal-request.helper';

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

/** `SUPABASE_URL` may carry a trailing slash; ceremonies demand the canonical origin. */
export const canonicalProviderOrigin = (origin: string): string =>
  origin.replace(/\/+$/, '');

const INDETERMINATE = {
  status: 'INDETERMINATE',
  providerRevocation: 'PENDING',
} as const;
/** The provider answered the token's own logout with an explicit auth refusal. */
const PROVIDER_REJECTION_STATUSES = new Set([401, 403]);

/**
 * Server-observed provider rejection (ADR-012 F18). The HTTP answer is exactly
 * the indeterminate 503; the subclass only lets the custody trail record that
 * the provider refused rather than timed out or failed.
 */
export class NativeProviderRejection extends ServiceUnavailableException {
  constructor() {
    super({ ...INDETERMINATE });
  }
}

/** Uses only this request's access token, in flight. Never persists credentials. */
export class NativeOnlineProviderRevoker {
  private readonly origin: string;

  constructor(
    origin: string,
    private readonly apiKey: string,
    private readonly transport: typeof fetch = fetch,
  ) {
    // A trailing slash in SUPABASE_URL would otherwise fail BffProviderExchange's
    // canonical-origin check and make every online logout permanently INDETERMINATE.
    this.origin = canonicalProviderOrigin(origin);
  }

  async revoke(accessToken: string, userId?: string): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let rejected = false;
    try {
      // Validate the same canonical HTTPS origin / public API key as ceremonies.
      new BffProviderExchange(this.origin, this.apiKey, 10000, this.transport);
      const response = await this.transport(
        `${this.origin}/auth/v1/logout?scope=local`,
        providerPrincipalRequest(
          { userId: userId ?? '' },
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
        ),
      );
      await response.body?.cancel();
      rejected = PROVIDER_REJECTION_STATUSES.has(response.status);
      if (!response.ok || controller.signal.aborted)
        throw new Error('Indeterminate');
    } catch {
      // Same 503 body either way: the client keeps its tombstone and retries.
      // Only the server-side custody record tells the two apart (ADR-012 F18).
      throw rejected && !controller.signal.aborted
        ? new NativeProviderRejection()
        : new ServiceUnavailableException({ ...INDETERMINATE });
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }
}
