import { createHmac, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { isBlockedAddress } from './ssrf-guard';

/**
 * Feature 76 (BPB-PROVIDER-WEBHOOK-DELIVERY) D2 pure policy helper.
 *
 * Every rule here is a pure, fail-closed function: destination vetting with
 * resolved-address pinning and redirect denial (FR-004), the signing envelope
 * (FR-005, O-76-2 Standard-Webhooks-style v1), retry classification and the
 * indeterminate timeout (FR-007), lease arithmetic that never mints a second
 * identity (FR-006), and the callback/webhook separation rule (FR-009, FR-010).
 * Nothing here performs I/O; callers inject the resolver answers and clock.
 */

// ---------------------------------------------------------------- vetting --

/** Denial reason classes; the only detail ever logged or returned (FR-004). */
export type WebhookDenialReason =
  | 'not_https'
  | 'malformed'
  | 'non_public_address'
  | 'unresolved'
  | 'redirect'
  | 'rebinding'
  | 'revoked'
  | 'disabled'
  | 'not_admitted';

export type WebhookVettingDecision =
  | { allow: true; hostname: string; vettedAddress: string; family: 4 | 6 }
  | { allow: false; reason: WebhookDenialReason };

/**
 * Normalise an IPv4 host literal written in decimal, hex, octal or short form
 * (`2130706433`, `0x7f000001`, `0177.0.0.1`, `127.1`) to a dotted quad, the
 * way inet_aton and the WHATWG URL parser read it. Returns null for a host that
 * is not a numeric IPv4 literal, and `'invalid'` for an out-of-range literal.
 */
export function normalizeIpv4Literal(host: string): string | null | 'invalid' {
  const parts = host.split('.');
  if (parts.length === 0 || parts.length > 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    let value: number;
    if (/^0x[0-9a-f]*$/i.test(part))
      value = part.length === 2 ? 0 : parseInt(part.slice(2), 16);
    else if (/^0[0-7]+$/.test(part)) value = parseInt(part.slice(1), 8);
    else if (/^(0|[1-9][0-9]*)$/.test(part)) value = Number(part);
    else return null;
    if (!Number.isFinite(value)) return 'invalid';
    nums.push(value);
  }
  const last = nums.pop() as number;
  if (nums.some((n) => n > 255)) return 'invalid';
  const lastMax = 256 ** (4 - nums.length);
  if (last >= lastMax) return 'invalid';
  const bytes = [...nums];
  for (let i = 3 - nums.length; i >= 0; i--)
    bytes.push(Math.floor(last / 256 ** i) % 256);
  return bytes.join('.');
}

/** True for an IPv4 that is not publicly routable (beyond the SSRF guard set). */
function isExtraNonPublicIpv4(address: string): boolean {
  const [a, b] = address.split('.').map(Number);
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64/10 shared CGNAT
  if (a === 192 && b === 0) return true; // 192.0.0/24 + 192.0.2/24 special
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51) return true; // TEST-NET-2
  if (a === 203 && b === 0) return true; // TEST-NET-3
  return a >= 224; // multicast, reserved, broadcast
}

/** True when an address is not a public unicast destination (fail closed). */
export function isNonPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 0) return true;
  if (isBlockedAddress(address)) return true;
  if (version === 4) return isExtraNonPublicIpv4(address);
  const lower = address.toLowerCase();
  if (lower.startsWith('ff')) return true; // multicast
  if (lower.startsWith('2001:db8')) return true; // documentation
  if (lower.startsWith('64:ff9b')) return true; // NAT64 can reach IPv4 internals
  return false;
}

/** Parse and statically vet a destination URL (HTTPS only, no credentials). */
export function vetDestinationUrl(
  rawUrl: string,
):
  | { ok: true; url: URL; literal: string | null }
  | { ok: false; reason: WebhookDenialReason } {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (url.protocol !== 'https:') return { ok: false, reason: 'not_https' };
  if (url.username || url.password) return { ok: false, reason: 'malformed' };
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const v4 = normalizeIpv4Literal(host);
  if (v4 === 'invalid') return { ok: false, reason: 'malformed' };
  const literal = v4 ?? (isIP(host) ? host : null);
  if (literal && isNonPublicAddress(literal))
    return { ok: false, reason: 'non_public_address' };
  return { ok: true, url, literal };
}

/**
 * Vet the resolver answers for one attempt and pick the address to connect to.
 * Every answer must be public; the returned address is the one the transport
 * MUST connect to (resolved-address pinning). When the registration-time
 * answers were public and this attempt's are not, the reason is `rebinding`.
 */
export function vetResolvedAddresses(
  rawUrl: string,
  answers: ReadonlyArray<{ address: string; family?: number }>,
  previouslyVettedPublic = false,
): WebhookVettingDecision {
  const parsed = vetDestinationUrl(rawUrl);
  if (!parsed.ok) return { allow: false, reason: parsed.reason };
  const hostname = parsed.url.hostname;
  if (parsed.literal) {
    return {
      allow: true,
      hostname,
      vettedAddress: parsed.literal,
      family: isIP(parsed.literal) === 6 ? 6 : 4,
    };
  }
  if (answers.length === 0) return { allow: false, reason: 'unresolved' };
  if (answers.some((a) => isNonPublicAddress(a.address))) {
    return {
      allow: false,
      reason: previouslyVettedPublic ? 'rebinding' : 'non_public_address',
    };
  }
  const first = answers[0].address;
  return {
    allow: true,
    hostname,
    vettedAddress: first,
    family: isIP(first) === 6 ? 6 : 4,
  };
}

/** A 3xx answer is never followed; it is a failure recorded by class only. */
export function isRedirectStatus(status: number): boolean {
  return status >= 300 && status < 400;
}

// ---------------------------------------------------------------- signing --

/** Published contract (O-76-2): Standard-Webhooks-style v1. */
export const WEBHOOK_SIGNATURE_CONTRACT = {
  version: 'v1',
  algorithm: 'HMAC-SHA256',
  signedContent: '{webhook-id}.{webhook-timestamp}.{raw-body}',
  headers: {
    id: 'webhook-id',
    timestamp: 'webhook-timestamp',
    signature: 'webhook-signature',
  },
  /** Provisional planning value (O-76-2) for the receiver's replay window. */
  timestampToleranceSeconds: 300,
} as const;

/** Tenant webhook secrets live only in this namespace (FR-010). */
export const TENANT_WEBHOOK_SECRET_PREFIX = 'bpwhsec_';

export interface WebhookEventEnvelopeInput {
  eventId: string;
  eventType: string;
  schemaVersion: string;
  occurredAt: string;
  data: Record<string, unknown>;
}

/** Deterministic JSON with sorted keys, so the signed bytes are canonical. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

/** Envelope bytes: stable event id, schema version, minimised data only. */
export function buildEventBody(input: WebhookEventEnvelopeInput): string {
  return canonicalJson({
    id: input.eventId,
    type: input.eventType,
    schema_version: input.schemaVersion,
    occurred_at: input.occurredAt,
    data: input.data,
  });
}

/**
 * Keep only the fields the event-type contract allows (FR-005 purpose
 * minimisation). Unknown fields are dropped, never forwarded.
 */
export function minimizePayload(
  data: Record<string, unknown>,
  allowedFields: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const field of allowedFields)
    if (field in data) out[field] = data[field];
  return out;
}

function secretBytes(secret: string): Buffer {
  const raw = secret.startsWith(TENANT_WEBHOOK_SECRET_PREFIX)
    ? secret.slice(TENANT_WEBHOOK_SECRET_PREFIX.length)
    : secret;
  return Buffer.from(raw, 'base64');
}

/** `v1,<base64>` over `id.timestamp.body` with one key. */
export function signWebhook(
  secret: string,
  eventId: string,
  timestamp: number,
  body: string,
): string {
  const mac = createHmac('sha256', secretBytes(secret))
    .update(`${eventId}.${timestamp}.${body}`)
    .digest('base64');
  return `${WEBHOOK_SIGNATURE_CONTRACT.version},${mac}`;
}

/**
 * Headers for one attempt. During a rotation overlap both the current and the
 * previous key sign, space-separated, so a receiver holding either verifies
 * (FR-007). The event id never changes with the key.
 */
export function buildSignedHeaders(
  eventId: string,
  timestamp: number,
  body: string,
  secrets: readonly string[],
): Record<string, string> {
  const h = WEBHOOK_SIGNATURE_CONTRACT.headers;
  return {
    'content-type': 'application/json',
    [h.id]: eventId,
    [h.timestamp]: String(timestamp),
    [h.signature]: secrets
      .map((s) => signWebhook(s, eventId, timestamp, body))
      .join(' '),
  };
}

/** Receiver-side verification per the published contract (test vectors). */
export function verifyWebhookSignature(
  secret: string,
  headers: Record<string, string | undefined>,
  body: string,
  nowSeconds: number,
): boolean {
  const h = WEBHOOK_SIGNATURE_CONTRACT.headers;
  const id = headers[h.id];
  const ts = Number(headers[h.timestamp]);
  const sigs = headers[h.signature];
  if (!id || !sigs || !Number.isInteger(ts)) return false;
  if (
    Math.abs(nowSeconds - ts) >
    WEBHOOK_SIGNATURE_CONTRACT.timestampToleranceSeconds
  )
    return false;
  const expected = Buffer.from(signWebhook(secret, id, ts, body));
  return sigs.split(' ').some((candidate) => {
    const got = Buffer.from(candidate);
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

// ----------------------------------------------------- retry and leases --

export type WebhookAttemptResult =
  | { kind: 'response'; status: number; body?: string }
  | { kind: 'timeout' }
  | { kind: 'connection_error' }
  | { kind: 'denied'; reason: WebhookDenialReason };

export type WebhookAttemptClass =
  'DELIVERED' | 'RETRY' | 'INDETERMINATE' | 'STOP';

/**
 * Published retry semantics (NFR): 2xx delivered; 3xx is never followed and
 * stops; 4xx other than 408/429 stop; 5xx, 408, 429 and connection errors
 * retry; a timeout is INDETERMINATE (the receiver may have acted) and retries
 * under the same identity; a vetting denial stops this attempt.
 */
export function classifyAttempt(
  result: WebhookAttemptResult,
): WebhookAttemptClass {
  if (result.kind === 'timeout') return 'INDETERMINATE';
  if (result.kind === 'connection_error') return 'RETRY';
  if (result.kind === 'denied') return 'STOP';
  const s = result.status;
  if (s >= 200 && s < 300) return 'DELIVERED';
  if (isRedirectStatus(s)) return 'STOP';
  if (s === 408 || s === 429) return 'RETRY';
  if (s >= 400 && s < 500) return 'STOP';
  return 'RETRY';
}

/** Status class recorded in history (never the body). */
export function statusClass(result: WebhookAttemptResult): string {
  if (result.kind === 'response') return `${Math.floor(result.status / 100)}xx`;
  return result.kind === 'denied' ? `denied:${result.reason}` : result.kind;
}

export const WEBHOOK_RETRY_POLICY = {
  /** Proposed bounded attempts (NFR "proposed 8"). */
  maxAttempts: 8,
  baseDelayMs: 30_000,
  maxDelayMs: 24 * 60 * 60 * 1000,
} as const;

/**
 * Next attempt time with exponential backoff and full jitter, capped at 24 h;
 * null once the bounded attempts are spent (terminal FAILED).
 */
export function nextAttemptAt(
  attempt: number,
  now: Date,
  random: () => number = Math.random,
): Date | null {
  if (attempt >= WEBHOOK_RETRY_POLICY.maxAttempts) return null;
  const ceiling = Math.min(
    WEBHOOK_RETRY_POLICY.maxDelayMs,
    WEBHOOK_RETRY_POLICY.baseDelayMs * 2 ** Math.max(0, attempt - 1),
  );
  const delay = Math.max(1000, Math.floor(random() * ceiling));
  return new Date(now.getTime() + delay);
}

export interface WebhookLeaseState {
  deliveryId: string;
  eventId: string;
  leaseOwner: string | null;
  leaseExpiresAt: Date | null;
}

export function isLeaseExpired(state: WebhookLeaseState, now: Date): boolean {
  return (
    state.leaseOwner !== null &&
    state.leaseExpiresAt !== null &&
    state.leaseExpiresAt.getTime() <= now.getTime()
  );
}

/**
 * Reclaim an expired lease: only the owner and expiry change. The event and
 * delivery identities are copied verbatim, never minted (FR-006).
 */
export function reclaimLease(
  state: WebhookLeaseState,
  newOwner: string,
  now: Date,
  leaseMs: number,
): WebhookLeaseState | null {
  if (state.leaseOwner !== null && !isLeaseExpired(state, now)) return null;
  return {
    deliveryId: state.deliveryId,
    eventId: state.eventId,
    leaseOwner: newOwner,
    leaseExpiresAt: new Date(now.getTime() + leaseMs),
  };
}

/** Per-attempt revalidation of the subscription (FR-006, FR-008). */
export function attemptPrecondition(input: {
  subscriptionStatus: string;
  featureAdmitted: boolean;
}): { proceed: true } | { proceed: false; reason: WebhookDenialReason } {
  if (!input.featureAdmitted) return { proceed: false, reason: 'not_admitted' };
  if (input.subscriptionStatus === 'REVOKED')
    return { proceed: false, reason: 'revoked' };
  if (input.subscriptionStatus !== 'ACTIVE')
    return { proceed: false, reason: 'disabled' };
  return { proceed: true };
}

// ------------------------------------------- inbound callback separation --

/** Header names that carry tenant outbound-webhook authentication material. */
export const TENANT_WEBHOOK_AUTH_HEADERS: readonly string[] = [
  WEBHOOK_SIGNATURE_CONTRACT.headers.id,
  WEBHOOK_SIGNATURE_CONTRACT.headers.timestamp,
  WEBHOOK_SIGNATURE_CONTRACT.headers.signature,
  'x-brightpath-signature',
];

/**
 * FR-009 / FR-010: an inbound provider callback is authenticated only by its
 * provider's own raw-body contract. A request that presents tenant webhook
 * signature material is refused before any provider verification or
 * correlation, so the tenant secret space can never authenticate or correlate
 * a provider callback. The answer is identity-opaque.
 */
export function inboundCallbackSeparation(
  headers: Record<string, string | string[] | undefined>,
):
  | { accept: false; reason: 'tenant_webhook_signature_presented' }
  | { accept: true } {
  const lower = Object.keys(headers).map((k) => k.toLowerCase());
  const presented = TENANT_WEBHOOK_AUTH_HEADERS.some((h) => lower.includes(h));
  return presented
    ? { accept: false, reason: 'tenant_webhook_signature_presented' }
    : { accept: true };
}

/** A provider secret must never be shaped like (or equal to) a tenant secret. */
export function secretSpacesDisjoint(
  providerSecrets: readonly string[],
  tenantSecrets: readonly string[],
): boolean {
  const tenant = new Set(tenantSecrets);
  return providerSecrets.every(
    (p) => !p.startsWith(TENANT_WEBHOOK_SECRET_PREFIX) && !tenant.has(p),
  );
}
