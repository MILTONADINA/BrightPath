/**
 * The one M-Pesa credential route (DEC-SETTINGS, 2026-11-18).
 *
 * `/finance/settings/mpesa` is the canonical finance writer; the duplicate
 * `/settings/integrations/mpesa` route was removed from the backend. The older
 * settings/integrations screens keep their own shapes and adapt here.
 *
 * Secrets are WRITE-ONLY: the GET answers enablement, `is_configured`, the
 * sandbox flag and the shortcode; it never returns the consumer key, secret or
 * passkey. Omitting a secret on POST keeps the stored value.
 */
import { backendApi } from './backendApi';

export const MPESA_SETTINGS_ROUTE = '/finance/settings/mpesa';

/** Client-safe view returned by GET /finance/settings/mpesa. */
export interface CanonicalMpesaView {
  is_enabled?: boolean;
  is_configured?: boolean;
  is_sandbox?: boolean;
  business_shortcode?: string;
}

export interface CanonicalMpesaWrite {
  shortcode?: string;
  consumer_key?: string;
  consumer_secret?: string;
  passkey?: string;
  is_sandbox: boolean;
  /** Omitted: keep the current server-side enablement (false when none). */
  is_enabled?: boolean;
}

export async function readCanonicalMpesa(): Promise<CanonicalMpesaView | null> {
  const { data } = await backendApi.get<CanonicalMpesaView | null>(MPESA_SETTINGS_ROUTE);
  return data ?? null;
}

const present = (value: string | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

export async function writeCanonicalMpesa(input: CanonicalMpesaWrite): Promise<void> {
  // The finance DTO requires is_enabled. A screen that has no enablement
  // control must not switch payments on or off as a side effect of a save.
  const isEnabled =
    input.is_enabled ?? (await readCanonicalMpesa())?.is_enabled ?? false;
  const shortcode = present(input.shortcode);
  const consumerKey = present(input.consumer_key);
  const consumerSecret = present(input.consumer_secret);
  const passkey = present(input.passkey);
  await backendApi.post(MPESA_SETTINGS_ROUTE, {
    ...(consumerKey ? { consumer_key: consumerKey } : {}),
    ...(consumerSecret ? { consumer_secret: consumerSecret } : {}),
    ...(shortcode ? { business_shortcode: shortcode } : {}),
    ...(passkey ? { passkey } : {}),
    is_sandbox: input.is_sandbox,
    is_enabled: isEnabled,
  });
}
