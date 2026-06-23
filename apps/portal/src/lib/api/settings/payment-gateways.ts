/**
 * Settings API — Payment-gateway config (portal Integrations page).
 *
 * Backed by the finance gateway-settings contract:
 *   GET  /finance/settings/gateways/:provider  → safeGatewayView (secrets stripped)
 *   POST /finance/settings/gateways/:provider  → upsert (encrypted, preserve-on-empty)
 * tenant_id is derived server-side from the JWT and is NEVER sent from the client.
 */

import { backendApi } from '../backendApi';

// READ of `GET /finance/settings/gateways/:provider` (safeGatewayView): secrets
// are stripped and replaced by an `is_configured` flag; only enablement state,
// the sandbox flag, and non-secret identifiers are returned. Null when unset.
export interface PaymentGatewaySettings {
  is_enabled: boolean;
  /** True when credentials are stored server-side (secrets never returned). */
  is_configured: boolean;
  is_sandbox?: boolean;
  /** Non-secret identifiers the safe view may echo (e.g. publishable_key). */
  [key: string]: unknown;
}

// WRITE payload for `POST /finance/settings/gateways/:provider`. Omitted/blank
// secrets inside `config` PRESERVE the stored value (preserve-on-empty), so
// toggling enablement never wipes credentials. tenant_id is NEVER sent.
export interface UpsertPaymentGatewayPayload {
  config?: Record<string, unknown>;
  is_enabled: boolean;
  is_sandbox?: boolean;
}

export async function fetchPaymentGateway(
  provider: string
): Promise<PaymentGatewaySettings | null> {
  try {
    const { data } = await backendApi.get<PaymentGatewaySettings | null>(
      `/finance/settings/gateways/${encodeURIComponent(provider)}`
    );
    return data;
  } catch {
    return null;
  }
}

export async function upsertPaymentGateway(
  provider: string,
  input: UpsertPaymentGatewayPayload
): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    `/finance/settings/gateways/${encodeURIComponent(provider)}`,
    input
  );
  return data;
}
