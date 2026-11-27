/**
 * Choose WHICH Daraja credentials verify a callback (INV-SEC-036).
 *
 * A callback is re-queried with the credentials of the merchant that
 * initiated the checkout. That merchant is resolved here, server-side, from
 * the stored payment whose payment_reference is the callback's
 * CheckoutRequestID. Nothing in the callback body chooses the credentials.
 *
 *  - no stored payment holds the CheckoutRequestID: the platform env (the
 *    unchanged pre-existing behaviour);
 *  - a subscription_payments row holds it: the platform env (owner
 *    subscriptions are collected by the platform account);
 *  - a payments (student fee) row holds it: that row's tenant's active
 *    `payment_gateway_settings` row with gateway `mpesa`, decrypted with
 *    ENCRYPTION_KEY and mapped to the query env. The row is read only; the
 *    backend owns every write and migration of that table.
 *
 * A SHARED reference (fee rows of more than one tenant, or fee and subscription
 * rows together) is resolved exactly as the settlement binding resolves it
 * (mpesa-local-binding.ts, round 23): payment_reference is not unique across
 * tenants or tables and a manual fee payment accepts a caller-chosen reference,
 * so another tenant can plant a row carrying a genuine in-flight
 * CheckoutRequestID. Status proves nothing; only the server-authored initiation
 * identity (the provider-accepted MerchantRequestID stored on the fee row at
 * initiation) picks the genuine fee row. The callback's MerchantRequestID can
 * only select a row whose STORED identity equals it, so a planted row can
 * neither block nor redirect the genuine merchant's verification. With no
 * identified fee row, a subscription row means the platform account (the
 * binding needs the durable alias only for a shared reference: a single row
 * is already the only candidate, see mpesa-local-binding.ts:250; compare() at
 * mpesa-local-binding.ts:286 still checks currency, amount and tenant).
 *
 * Every other ambiguous or unusable case fails closed as MpesaQueryConfigError
 * (a retryable 503 that credits nothing): a shared reference with no single
 * identified row, a fee row without a tenant, no active tenant row, an
 * incomplete or undecryptable row, or no ENCRYPTION_KEY.
 * A failed read is MpesaStatusUnavailableError (retryable). Error messages never
 * carry a tenant id or a credential.
 */
import {
  MpesaQueryConfigError,
  type MpesaQueryEnv,
  MpesaStatusUnavailableError,
} from "./mpesa-stk-query.ts";
import { decryptGatewaySettingsForWebhook } from "./gateway-settings-crypto.ts";
import {
  feeInitiationIdentityMatches,
  nonEmptyTenantId,
} from "./mpesa-local-binding.ts";

/** Minimal read-only surface; the Supabase client satisfies it. */
export interface CredentialDbQuery extends
  PromiseLike<{
    data: unknown[] | null;
    error: { message?: string } | null;
  }> {
  eq(column: string, value: unknown): CredentialDbQuery;
  limit(count: number): CredentialDbQuery;
}

export interface CredentialDb {
  from(table: string): { select(columns: string): CredentialDbQuery };
}

/** Probe size for a fee reference: a reference held this often cannot be resolved safely. */
const FEE_SCAN_LIMIT = 50;

export interface ResolveMpesaQueryEnvInput {
  readonly db: CredentialDb;
  readonly checkoutRequestId: string;
  /**
   * The callback's MerchantRequestID. Used ONLY to select, among rows sharing
   * the reference, the one whose server-stored initiation identity equals it;
   * it never chooses credentials on its own.
   */
  readonly merchantRequestId?: string;
  /** The platform MPESA_* env, returned for every non-fee outcome. */
  readonly platformEnv: MpesaQueryEnv;
  readonly encryptionKey: string | undefined;
}

type Row = Record<string, unknown>;

function rowsOf(data: unknown[] | null): Row[] {
  return (data ?? []).filter(
    (row): row is Row => typeof row === "object" && row !== null,
  );
}

async function readRows(
  query: PromiseLike<{
    data: unknown[] | null;
    error: { message?: string } | null;
  }>,
  label: string,
): Promise<Row[]> {
  const { data, error } = await query;
  if (error) {
    throw new MpesaStatusUnavailableError(
      `${label} credential lookup failed: ${error.message ?? "unknown"}`,
    );
  }
  return rowsOf(data);
}

function trimmedText(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

/** The tenant's active M-Pesa row, decrypted and mapped to the query env. */
async function tenantQueryEnv(
  db: CredentialDb,
  tenantId: string,
  encryptionKey: string | undefined,
): Promise<MpesaQueryEnv> {
  // The backend's canonical selection is findFirst on (tenant_id, gateway);
  // that pair is unique, so exactly one row is the only valid answer.
  const rows = await readRows(
    db
      .from("payment_gateway_settings")
      .select("settings, is_active, test_mode")
      .eq("tenant_id", tenantId)
      .eq("gateway", "mpesa")
      .limit(2),
    "tenant M-Pesa settings",
  );
  if (rows.length !== 1) {
    throw new MpesaQueryConfigError(
      "tenant M-Pesa gateway settings are missing",
    );
  }
  const row = rows[0];
  if (row.is_active !== true) {
    throw new MpesaQueryConfigError("tenant M-Pesa gateway is not active");
  }
  const settings = row.settings;
  const encrypted = settings && typeof settings === "object"
    ? (settings as { _enc?: unknown })._enc
    : null;
  if (typeof encrypted !== "string" || !encrypted) {
    throw new MpesaQueryConfigError("tenant M-Pesa credentials are not stored");
  }
  if (!encryptionKey) {
    throw new MpesaQueryConfigError(
      "ENCRYPTION_KEY is unavailable for tenant M-Pesa verification",
    );
  }
  let config: Record<string, unknown>;
  try {
    config = await decryptGatewaySettingsForWebhook(encrypted, encryptionKey);
  } catch {
    throw new MpesaQueryConfigError(
      "tenant M-Pesa credentials could not be decrypted",
    );
  }
  const consumerKey = trimmedText(config.consumer_key);
  const consumerSecret = trimmedText(config.consumer_secret);
  const passkey = trimmedText(config.passkey);
  const shortcode = trimmedText(config.business_shortcode);
  if (!consumerKey || !consumerSecret || !passkey || !shortcode) {
    throw new MpesaQueryConfigError("tenant M-Pesa credentials are incomplete");
  }
  return {
    MPESA_CONSUMER_KEY: consumerKey,
    MPESA_CONSUMER_SECRET: consumerSecret,
    MPESA_PASSKEY: passkey,
    MPESA_SHORTCODE: shortcode,
    // Backend default is sandbox: only an explicit false selects production.
    MPESA_ENVIRONMENT: row.test_mode === false ? "production" : "sandbox",
  };
}

export async function resolveMpesaQueryEnv(
  input: ResolveMpesaQueryEnvInput,
): Promise<MpesaQueryEnv> {
  const { db, checkoutRequestId: reference } = input;
  const feeRows = await readRows(
    db
      .from("payments")
      .select("id, tenant_id, metadata")
      .eq("payment_reference", reference)
      .eq("payment_method", "mpesa")
      .limit(FEE_SCAN_LIMIT),
    "fee payment",
  );
  const subscriptionRows = await readRows(
    db
      .from("subscription_payments")
      .select("id")
      .eq("payment_reference", reference)
      .eq("payment_method", "mpesa")
      .limit(1),
    "subscription payment",
  );
  // No fee row: an unknown reference or a platform-collected subscription.
  if (feeRows.length === 0) return input.platformEnv;
  if (feeRows.length >= FEE_SCAN_LIMIT) {
    throw new MpesaQueryConfigError("reference matches too many fee payments");
  }
  const tenants = new Set<string>();
  for (const row of feeRows) {
    const tenantId = nonEmptyTenantId(row.tenant_id);
    if (!tenantId) {
      throw new MpesaQueryConfigError("fee payment has no tenant");
    }
    tenants.add(tenantId);
  }
  if (subscriptionRows.length === 0 && tenants.size === 1) {
    return await tenantQueryEnv(db, [...tenants][0], input.encryptionKey);
  }
  // Shared reference: only the stored initiation identity picks the genuine
  // fee row, exactly as bindCallbackToLocalPayment does (see header).
  const identified = feeRows.filter((row) =>
    feeInitiationIdentityMatches(row, input.merchantRequestId)
  );
  if (identified.length === 1) {
    const owner = nonEmptyTenantId(identified[0].tenant_id);
    if (!owner) throw new MpesaQueryConfigError("fee payment has no tenant");
    return await tenantQueryEnv(db, owner, input.encryptionKey);
  }
  if (identified.length === 0 && subscriptionRows.length > 0) {
    return input.platformEnv;
  }
  throw new MpesaQueryConfigError(
    "shared reference has no single stored initiation identity",
  );
}
