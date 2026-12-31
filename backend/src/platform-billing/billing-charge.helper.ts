// CTO ruling 2026-12-30: a provider charge is provider, merchant account and
// reference together, and it is never credited to two schools.
import type { ChargeIdentity } from './billing-period.types';
import { refuse } from './billing-period.types';

export const sameCharge = (
  a: Partial<ChargeIdentity>,
  b: ChargeIdentity,
): boolean =>
  a.provider === b.provider &&
  a.merchantAccountId === b.merchantAccountId &&
  a.providerRef === b.providerRef;

const REUSED = 'BILLING_PROVIDER_REF_REUSED';

/** The database's refusal becomes the billing refusal; it names no tenant. */
export async function refusingReuse<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (
      message.includes(REUSED) ||
      /platform_billing_(paid_provider_ref|quote_charges_provider_ref)/.test(
        message,
      )
    )
      refuse(REUSED);
    throw error;
  }
}
