/**
 * What the backend ACTUALLY does with the platform-global rate-limit and
 * API-key configuration edited at /admin/rate-limits and
 * /platform-admin/api-keys.
 *
 * Same precedent as `security-enforcement.ts` (SecurityEnforcementView) and
 * `API_KEY_ENFORCEMENT` in security-apikeys.service.ts: an administrative
 * screen must not be allowed to infer "this control is live" from "the value
 * saved". Both of these config blobs persist to `system_settings` and are read
 * back by nothing but the editor itself, so every item they return now carries
 * its own enforcement flag.
 *
 * When a control becomes enforced, flip it here in the same change.
 */

/** Keys of the returned rate-limit item that state enforcement. */
export const RATE_LIMIT_ENFORCEMENT = {
  /**
   * Nothing reads system_settings[platform/ratelimits]. Request throttling is
   * done by AppThrottlerGuard over @nestjs/throttler, whose three tiers
   * (short/medium/long) are built in ThrottlerModule.forRootAsync at bootstrap
   * from THROTTLE_SHORT / THROTTLE_MEDIUM / THROTTLE_LONG, plus per-route
   * @Throttle decorators. Editing a stored config changes no limit.
   */
  enforced: false,
  notes: [
    'Stored rate-limit configurations are recorded but no limiter reads them. ' +
      'Live throttling comes from AppThrottlerGuard (@nestjs/throttler), whose ' +
      'tiers are configured by the THROTTLE_SHORT / THROTTLE_MEDIUM / ' +
      'THROTTLE_LONG environment variables at deploy time.',
  ],
} as const;

export const PLATFORM_API_KEY_ENFORCEMENT = {
  /**
   * No request path authenticates with an API key: every route is guarded by
   * SupabaseGuard (JWT), and nothing resolves a presented secret to one of
   * these records. An issued `bp_...` value grants nothing.
   */
  authenticates_requests: false,
  notes: [
    'Platform API keys are recorded as metadata only; no endpoint accepts them ' +
      'for authentication, so an issued secret cannot authorise any request.',
    'Secret material is never persisted here and is stripped from both writes ' +
      'and reads — only the non-secret key_prefix identifies a key.',
  ],
} as const;

/**
 * Field names that carry raw credential material.
 *
 * SaveApiKeysDto declares an optional `key` ("The API key secret value (create
 * only)") and this service used to persist the submitted array verbatim, so a
 * client that sent one wrote a plaintext credential into `system_settings.value`
 * and into the read-through cache, then served it back to every platform admin
 * on GET. `key_prefix` is deliberately absent: it is the non-secret label.
 */
const SECRET_FIELDS = [
  'key',
  'secret',
  'token',
  'api_key',
  'apiKey',
  'apiSecret',
  'api_secret',
  'plaintext_key',
  'raw_key',
] as const;

/**
 * Fields the SERVER computes onto the GET response. No administrator authors
 * them, so they are read-only: GET stamps them fresh from
 * PLATFORM_API_KEY_ENFORCEMENT and PUT drops whatever the client echoed back.
 *
 * They MUST be dropped rather than merely ignored. The platform API-key screen
 * is a GET -> mutate -> PUT replace-list flow (useCreateApiKey /
 * useToggleApiKey / useDeleteApiKey in
 * apps/portal/src/hooks/usePlatformSettings/api-keys.ts each rebuild the list
 * from the GET response), so every server-computed field comes straight back on
 * the next save. Persisting it would freeze today's enforcement answer into the
 * durable row and let a stale `true` outlive the code that made it false;
 * ApiKeyItemDto therefore declares `authenticates_requests` only so the global
 * forbidNonWhitelisted pipe accepts the round-trip (same precedent as
 * attendance-session.dto.ts), and this list is what makes it read-only.
 */
const SERVER_COMPUTED_FIELDS = ['authenticates_requests'] as const;

/** Drop every secret-bearing field from one API-key record. */
export function stripApiKeySecrets(
  entry: Record<string, unknown>,
): Record<string, unknown> {
  const sanitised: Record<string, unknown> = { ...entry };
  for (const field of SECRET_FIELDS) delete sanitised[field];
  return sanitised;
}

/** Drop every server-computed (client-unwritable) field from one record. */
export function stripServerComputedApiKeyFields(
  entry: Record<string, unknown>,
): Record<string, unknown> {
  const authored: Record<string, unknown> = { ...entry };
  for (const field of SERVER_COMPUTED_FIELDS) delete authored[field];
  return authored;
}

/**
 * Sanitise an API-key list for persistence: no secret ever reaches the durable
 * row or the cache, and no server-computed field is ever stored as if the
 * administrator had authored it.
 */
export function sanitiseApiKeysForStorage(
  keys: Array<Record<string, unknown>>,
): Array<Record<string, unknown>> {
  return keys.map((key) =>
    stripServerComputedApiKeyFields(stripApiKeySecrets(key)),
  );
}

/**
 * Sanitise an API-key list for the client: strips any secret a previous release
 * already persisted, and states that the key authenticates nothing. The label
 * is always recomputed here, never read back from storage.
 */
export function presentApiKeys(
  keys: Array<Record<string, unknown>>,
): Array<Record<string, unknown>> {
  return keys.map((key) => ({
    ...stripServerComputedApiKeyFields(stripApiKeySecrets(key)),
    authenticates_requests: PLATFORM_API_KEY_ENFORCEMENT.authenticates_requests,
  }));
}

/**
 * Stamp stored rate-limit configs with their (non-)enforcement before they are
 * returned. Applied to the RESPONSE only — the persisted array stays exactly
 * what the administrator authored.
 */
export function presentRateLimitConfig(
  config: Record<string, unknown>,
): Record<string, unknown> {
  return { ...config, enforced: RATE_LIMIT_ENFORCEMENT.enforced };
}

export function presentRateLimitConfigs(
  configs: Array<Record<string, unknown>>,
): Array<Record<string, unknown>> {
  return configs.map(presentRateLimitConfig);
}
