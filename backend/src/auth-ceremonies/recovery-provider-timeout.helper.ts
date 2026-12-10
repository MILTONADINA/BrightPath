import type {
  IdentityProviderAdapter,
  ProviderOutcome,
} from './identity-provider.adapter';

/** CTO-RECOVERY-CLAIM-FENCE-001: 10 s credential I/O < 30 s claim lease. */
export const RECOVERY_PROVIDER_TIMEOUT_MS = 10_000;
export const RECOVERY_CLAIM_LEASE_MS = 30_000;

/** Adapters must cancel credential work on abort, not merely stop awaiting it. */
export async function setRecoveryPassword(
  provider: IdentityProviderAdapter,
  subject: string,
  password: string,
  reservationStartedAt: number,
): Promise<ProviderOutcome> {
  // Include lock/DB waiting: an old reservation cannot begin fresh 10 s I/O.
  if (
    performance.now() - reservationStartedAt >=
    RECOVERY_CLAIM_LEASE_MS - RECOVERY_PROVIDER_TIMEOUT_MS
  )
    return { kind: 'unavailable' };
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<ProviderOutcome>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({ kind: 'unavailable' });
    }, RECOVERY_PROVIDER_TIMEOUT_MS);
  });
  try {
    return await Promise.race([
      provider.setPassword(subject, password, controller.signal),
      timeout,
    ]);
  } catch {
    return { kind: 'unavailable' };
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
