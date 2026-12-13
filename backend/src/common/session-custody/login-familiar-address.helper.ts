/**
 * CTO-LOGIN-BUDGET-001 / INV-SEC-123: familiar addresses.
 *
 * An address from which an account has signed in SUCCESSFULLY within the last
 * 30 days is "familiar" to that account. The marker is one row in the existing
 * `rate_limit` counter store (no table, no migration) with an ABSOLUTE expiry
 * 30 days after the latest success, so the lifetime is exactly the TTL, not a
 * fixed-window 30..60 days. It is written only when the credentials were
 * accepted on the login route and is keyed by an HMAC under
 * AUTH_CEREMONY_HASH_KEY over (account, address), domain separated: the raw
 * address and the raw account never reach storage.
 *
 * Without the key (or on an unreadable address, or on a storage that cannot
 * hold markers) NO address is familiar: every address then falls under the
 * account-wide unfamiliar ceiling, which is the stricter side.
 */
import { Logger } from '@nestjs/common';
import { keyedHash } from '../../auth-ceremonies/ceremony-hash.helper';
import { CEREMONY_HASH_KEY_VARIABLE } from '../../auth-ceremonies/ceremony-lifetimes.config';
import { clientAddressKey } from '../guards/client-address-key.helper';
import { normalizeMailboxIdentifier } from './budget-identifier.helper';
import type { RollingStorage } from './rolling-counter.helper';

export const FAMILIAR_ADDRESS_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const FAMILIAR_THROTTLER = 'login-familiar';
const logger = new Logger('LoginFamiliarAddress');

type Env = Readonly<Record<string, string | undefined>>;
type AddressSource = Parameters<typeof clientAddressKey>[0];

export function hashKeyOf(env: Env): Buffer | null {
  const raw = env[CEREMONY_HASH_KEY_VARIABLE];
  if (raw === undefined || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  const key = Buffer.from(raw, 'base64url');
  return key.length >= 32 ? key : null;
}

/** The marker key of (account, address), or null when none can be formed. */
export function familiarMarkerKey(
  identifier: string,
  req: AddressSource,
  env: Env = process.env,
): string | null {
  const key = hashKeyOf(env);
  const address = clientAddressKey(req);
  if (key === null || address === 'unknown') return null;
  return keyedHash(
    key,
    'login:familiar',
    `${normalizeMailboxIdentifier(identifier)}\u0000${address}`,
  );
}

export async function isFamiliarAddress(
  storage: RollingStorage,
  identifier: string,
  req: AddressSource,
  env: Env = process.env,
): Promise<boolean> {
  const marker = familiarMarkerKey(identifier, req, env);
  if (marker === null || !storage.hasMarker) return false;
  return storage.hasMarker(marker, FAMILIAR_THROTTLER);
}

/** Called once the credentials were accepted. Never changes the answer. */
export async function markFamiliarAddress(
  storage: RollingStorage,
  identifier: string,
  req: AddressSource,
  env: Env = process.env,
): Promise<void> {
  const marker = familiarMarkerKey(identifier, req, env);
  if (marker === null || !storage.setMarker) return;
  try {
    await storage.setMarker(
      marker,
      FAMILIAR_ADDRESS_TTL_MS,
      FAMILIAR_THROTTLER,
    );
  } catch {
    logger.warn('familiar address marker could not be written');
  }
}
