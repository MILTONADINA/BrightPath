import type { KeyObject } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { decode, verify, type JwtPayload } from 'jsonwebtoken';

import { supabaseJwksCache } from './supabase-jwks.helper';
import { admittedLegacyHs256Secret } from './jwks-validation-flag.helper';
import { requestMachineClass } from '../common/machine-route.helper';

/**
 * The clock tolerance, in seconds, applied when a provider token is verified.
 * No leeway is configured: jsonwebtoken treats an absent `clockTolerance` as
 * 0, and the BFF intake refuses any `iat` in the future. Feature 42 FR-015
 * ("the configured ... skew") and FR-016: the session cutoff applies the SAME
 * tolerance (sessionAuthenticatedAtOrBeforeCutoff), so the two can never
 * disagree about the provider clock.
 */
export const PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS = 0;

/** One immutable verification configuration for native Passport and BFF intake. */
export function supabaseTokenSettings() {
  // FR-009: the shared HS256 secret is admitted only in the dual-validation window.
  const secretOrKey = admittedLegacyHs256Secret(
    process.env.SUPABASE_JWT_SECRET,
  );
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  if (!url)
    throw new UnauthorizedException(
      'SUPABASE_URL environment variable is required so the JWT issuer ' +
        'is always validated. Set it to the Supabase project URL.',
    );
  const parsed = new URL(url);
  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    parsed.pathname !== '/'
  )
    throw new UnauthorizedException('Invalid SUPABASE_URL');
  const issuer = `${url.replace(/\/$/, '')}/auth/v1`;
  return Object.freeze({
    secretOrKey,
    issuer,
    audience: 'authenticated',
    ignoreExpiration: false as const,
    jwks: supabaseJwksCache(issuer),
  });
}

/** Header selects one closed algorithm and its disjoint key source. */
export async function verifySupabaseToken(
  token: string,
  settings = supabaseTokenSettings(),
): Promise<JwtPayload> {
  try {
    if (typeof token !== 'string' || !token || Buffer.byteLength(token) > 16384)
      throw new Error();
    const decoded = decode(token, { complete: true });
    if (!decoded) throw new Error();
    const { alg, kid } = decoded.header;
    let key: string | KeyObject;
    let algorithm: 'HS256' | 'ES256' | 'RS256';
    if (alg === 'HS256' && settings.secretOrKey) {
      key = settings.secretOrKey;
      algorithm = alg;
    } else if (
      (alg === 'ES256' || alg === 'RS256') &&
      typeof kid === 'string' &&
      kid
    ) {
      key = await settings.jwks.get(kid, alg);
      algorithm = alg;
    } else throw new Error();
    const payload = verify(token, key, {
      algorithms: [algorithm],
      audience: settings.audience,
      issuer: settings.issuer,
      ignoreExpiration: settings.ignoreExpiration,
      clockTolerance: PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS,
    });
    if (typeof payload !== 'object') throw new Error();
    return payload;
  } catch {
    throw new UnauthorizedException('Invalid provider session');
  }
}

export async function verifyBffProviderToken(
  token: string,
  settings: ReturnType<typeof supabaseTokenSettings>,
): Promise<JwtPayload> {
  try {
    const payload = await verifySupabaseToken(token, settings);
    if (
      typeof payload !== 'object' ||
      typeof payload.sub !== 'string' ||
      typeof payload.exp !== 'number' ||
      !Number.isSafeInteger(payload.exp) ||
      typeof payload.iat !== 'number' ||
      !Number.isSafeInteger(payload.iat) ||
      payload.iat >
        Math.floor(Date.now() / 1000) +
          PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS ||
      payload.exp <= payload.iat ||
      typeof payload.session_id !== 'string' ||
      payload.session_id.length === 0 ||
      payload.role !== 'authenticated'
    )
      throw new Error();
    return payload;
  } catch {
    throw new UnauthorizedException('Invalid provider session');
  }
}

/**
 * Per-request bearer decision. `absent` means the caller sent no Bearer
 * credential at all; `unverifiable` means one was sent but could not be
 * verified (bad token OR infrastructure failure such as a JWKS outage).
 */
export type BearerOutcome =
  | { status: 'absent' }
  | { status: 'verified'; payload: JwtPayload }
  | { status: 'unverifiable' };

const outcomes = new WeakMap<object, Promise<BearerOutcome>>();

async function decideBearer(request: {
  headers?: unknown;
}): Promise<BearerOutcome> {
  const header =
    typeof request.headers === 'object' && request.headers !== null
      ? (request.headers as { authorization?: unknown }).authorization
      : undefined;
  if (typeof header !== 'string' || !/^\s*Bearer(\s|$)/i.test(header))
    return { status: 'absent' };
  // Same grammar as passport-jwt's header extractor: `<scheme> <token>`.
  const token = /^(\S+)\s+(\S+)$/.exec(header.trim())?.[2];
  if (!token) return { status: 'unverifiable' };
  try {
    return { status: 'verified', payload: await verifySupabaseToken(token) };
  } catch {
    return { status: 'unverifiable' };
  }
}

/**
 * Verify the request's bearer ONCE and share the outcome with every global
 * guard and the Passport strategy, so a transient JWKS failure or a concurrent
 * refresh can never give two guards different answers for the same request.
 */
export function verifyRequestBearer(request: {
  headers?: unknown;
}): Promise<BearerOutcome> {
  if (requestMachineClass(request))
    return Promise.resolve({ status: 'absent' });
  let outcome = outcomes.get(request);
  if (!outcome) {
    outcome = decideBearer(request);
    outcomes.set(request, outcome);
  }
  return outcome;
}
