import { UnauthorizedException } from '@nestjs/common';
import { preprincipalUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import type { BffProviderExchange } from './bff-provider-exchange.helper';
import type { BffSessionStore } from './bff-session.store';

/**
 * INV-SEC-020 / INV-SEC-082 (ADR-007 section 7, AC-006): while a dependency the
 * sign-in uses after the address lookup is unavailable, a known, an unknown
 * and an ambiguous address MUST all answer the one registered 503, so the
 * answer never says whether an address is an account. An address that is not
 * exactly one account therefore performs the same dependency calls as one that
 * is: the session-store availability check, then one provider password call.
 *
 * The provider call is made against ONE fixed address under the reserved
 * `.invalid` domain (RFC 2606): it cannot be a mailbox, and it is never the
 * submitted address. Its password is a fixed constant, not a credential.
 * SEC-087: limiter attribution still uses the submitted identifier, not this
 * synthetic probe mailbox, so unrelated unknown identifiers do not share a bucket.
 */
export const ACCOUNT_PROBE_EMAIL = 'account-probe@brightpath-probe.invalid';
const ACCOUNT_PROBE_PASSWORD = 'probe-only-not-a-credential';

type ProbeProvider = Pick<BffProviderExchange, 'password'>;
type ProbeStore = Pick<BffSessionStore, 'probeAvailable'>;

/**
 * Resolves only when the store and the provider both answered. Any answer of
 * the provider other than unavailability is discarded; a rejection of the
 * credentials is the expected one. A success cannot exist for a reserved
 * address: it is treated as unavailability, with its own log token.
 */
export async function probeDependencies(
  store: ProbeStore,
  provider: ProbeProvider,
  identifier: string,
): Promise<void> {
  await store.probeAvailable();
  try {
    await provider.password(ACCOUNT_PROBE_EMAIL, ACCOUNT_PROBE_PASSWORD, {
      identifier,
    });
  } catch (error) {
    if (error instanceof UnauthorizedException) return;
    throw error;
  }
  throw preprincipalUnavailable('identity_provider_probe_succeeded');
}
