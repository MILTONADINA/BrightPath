/**
 * Feature 55 FR-002 - provider callback signature verification primitive.
 *
 * Pure (no I/O, caller passes `now` and the server-held routing candidates):
 * - verifies the RAW request bytes, never a re-serialised parse;
 * - strict header formats, constant-time comparison of equal-length digests;
 * - timestamp replay window;
 * - routing is server-derived: the unique (account, environment) mapping whose
 *   key verifies the signed bytes decides the tenant. A claimed account or
 *   environment that is not the mapping's, a key from another account or
 *   environment, or an ambiguous match all deny.
 *
 * The internal reason is for the redacted log only; callers MUST answer every
 * failure with the same non-revealing PROVIDER.CALLBACK.REJECTED response.
 */
import { createHash, createHmac, timingSafeEqual } from 'crypto';
import type {
  ProviderEnvironment,
  ProviderOperationContract,
} from './provider-callback-contract.helper';

export interface ProviderCallbackKey {
  readonly keyId: string;
  readonly secret: Buffer;
}

/** One server-held mapping row (provider_callback_accounts) with its keys. */
export interface ProviderRoutingCandidate {
  readonly tenantId: string;
  readonly organizationId: string | null;
  readonly providerAccountRef: string;
  readonly environment: ProviderEnvironment;
  readonly keys: readonly ProviderCallbackKey[];
}

export type ProviderCallbackRejectReason =
  | 'payload_bounds'
  | 'header_format'
  | 'replay_window'
  | 'routing'
  | 'signature'
  | 'ambiguous_routing';

export type ProviderCallbackVerdict =
  | {
      ok: true;
      providerEventId: string;
      signedAtSeconds: number;
      keyId: string;
      rawBodySha256: string;
      /** Digest of the signed delivery (timestamp + signature) for replay. */
      deliveryNonceSha256: string;
      route: ProviderRoutingCandidate;
    }
  | { ok: false; reason: ProviderCallbackRejectReason };

export interface VerifyProviderCallbackInput {
  contract: ProviderOperationContract;
  rawBody: unknown;
  headers: Record<string, string | string[] | undefined>;
  candidates: readonly ProviderRoutingCandidate[];
  nowMs: number;
}

const EVENT_ID = /^[A-Za-z0-9_.:-]{1,128}$/;
const TIMESTAMP = /^[0-9]{9,12}$/;
const ACCOUNT_REF = /^[A-Za-z0-9_.:-]{1,128}$/;
const KEY_ID = /^[A-Za-z0-9_.-]{1,64}$/;
const SVIX_SIGNATURE = /^v1,[A-Za-z0-9+/]{43}=$/;
const FIXTURE_SIGNATURE = /^v1=[0-9a-f]{64}$/;
const MAX_SIGNATURES = 8;
const MAX_CANDIDATES = 100;

export function header(
  headers: VerifyProviderCallbackInput['headers'],
  name: string,
): string | undefined {
  const value = headers[name.toLowerCase()];
  if (Array.isArray(value)) return undefined; // duplicated header: not strict
  return typeof value === 'string' ? value : undefined;
}

export function sha256Hex(bytes: Buffer | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Constant-time equality of two digests (callers guarantee equal length). */
export function constantTimeEqual(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

/** Build the exact signed bytes from the contract's canonical tokens. */
export function canonicalSignedBytes(
  contract: ProviderOperationContract,
  headers: VerifyProviderCallbackInput['headers'],
  rawBody: Buffer,
): Buffer | null {
  const parts: Buffer[] = [];
  for (const token of contract.canonicalBytes) {
    if (token === 'body') {
      parts.push(rawBody);
      continue;
    }
    const value = header(headers, token.slice('header:'.length));
    if (value === undefined) return null;
    parts.push(Buffer.from(`${value}.`, 'utf8'));
  }
  return Buffer.concat(parts);
}

function parseSignatures(
  contract: ProviderOperationContract,
  raw: string,
): Buffer[] | null {
  const entries = contract.scheme === 'svix-v1' ? raw.split(' ') : [raw];
  if (entries.length === 0 || entries.length > MAX_SIGNATURES) return null;
  const out: Buffer[] = [];
  for (const entry of entries) {
    if (contract.scheme === 'svix-v1') {
      if (!SVIX_SIGNATURE.test(entry)) return null;
      out.push(Buffer.from(entry.slice(3), 'base64'));
    } else {
      if (!FIXTURE_SIGNATURE.test(entry)) return null;
      out.push(Buffer.from(entry.slice(3), 'hex'));
    }
  }
  return out;
}

function narrowCandidates(
  input: VerifyProviderCallbackInput,
): ProviderRoutingCandidate[] | null {
  const { contract, headers } = input;
  const candidates = input.candidates.slice(0, MAX_CANDIDATES);
  if (!contract.headers.accountRef) return candidates;
  const account = header(headers, contract.headers.accountRef);
  const environment = header(headers, contract.headers.environment ?? '');
  if (!account || !ACCOUNT_REF.test(account)) return null;
  if (environment !== 'sandbox' && environment !== 'production') return null;
  return candidates.filter(
    (c) => c.providerAccountRef === account && c.environment === environment,
  );
}

/** FR-002: verify raw bytes, replay window and server-derived routing. */
export function verifyProviderCallback(
  input: VerifyProviderCallbackInput,
): ProviderCallbackVerdict {
  const { contract, headers, rawBody } = input;
  if (!Buffer.isBuffer(rawBody) || rawBody.length === 0)
    return { ok: false, reason: 'payload_bounds' };
  if (rawBody.length > contract.payloadMaxBytes)
    return { ok: false, reason: 'payload_bounds' };

  const eventId = header(headers, contract.headers.eventId);
  const timestamp = header(headers, contract.headers.timestamp);
  const signatureHeader = header(headers, contract.headers.signature);
  const keyIdHeader = contract.headers.keyId
    ? header(headers, contract.headers.keyId)
    : undefined;
  if (!eventId || !EVENT_ID.test(eventId))
    return { ok: false, reason: 'header_format' };
  if (!timestamp || !TIMESTAMP.test(timestamp))
    return { ok: false, reason: 'header_format' };
  if (contract.headers.keyId && (!keyIdHeader || !KEY_ID.test(keyIdHeader)))
    return { ok: false, reason: 'header_format' };
  const signatures = signatureHeader
    ? parseSignatures(contract, signatureHeader)
    : null;
  if (!signatures) return { ok: false, reason: 'header_format' };

  const signedAtSeconds = Number(timestamp);
  const skew = Math.abs(input.nowMs / 1000 - signedAtSeconds);
  if (!Number.isFinite(skew) || skew > contract.replayWindowSeconds)
    return { ok: false, reason: 'replay_window' };

  const candidates = narrowCandidates(input);
  if (!candidates || candidates.length === 0)
    return { ok: false, reason: 'routing' };
  const signed = canonicalSignedBytes(contract, headers, rawBody);
  if (!signed) return { ok: false, reason: 'header_format' };

  const matches: { route: ProviderRoutingCandidate; keyId: string }[] = [];
  for (const route of candidates) {
    const keys = route.keys.slice(0, contract.maxActiveKeys);
    for (const key of keys) {
      if (keyIdHeader !== undefined && key.keyId !== keyIdHeader) continue;
      const expected = createHmac('sha256', key.secret).update(signed).digest();
      // Compare against every presented signature (no early exit on match).
      let hit = false;
      for (const presented of signatures) {
        if (constantTimeEqual(expected, presented)) hit = true;
      }
      if (hit) matches.push({ route, keyId: key.keyId });
    }
  }
  if (matches.length === 0) return { ok: false, reason: 'signature' };
  const routes = new Set(
    matches.map((m) => `${m.route.providerAccountRef}|${m.route.environment}`),
  );
  if (routes.size !== 1) return { ok: false, reason: 'ambiguous_routing' };

  return {
    ok: true,
    providerEventId: eventId,
    signedAtSeconds,
    keyId: matches[0].keyId,
    rawBodySha256: sha256Hex(rawBody),
    deliveryNonceSha256: sha256Hex(`${timestamp}.${signatureHeader}`),
    route: matches[0].route,
  };
}

/** Svix secrets are `whsec_<base64>`; the HMAC key is the decoded part. */
export function decodeSvixSecret(secret: string): Buffer | null {
  const match = /^whsec_([A-Za-z0-9+/]+={0,2})$/.exec(secret);
  if (!match) return null;
  const key = Buffer.from(match[1], 'base64');
  return key.length >= 16 ? key : null;
}
