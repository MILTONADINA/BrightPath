import type { KeyObject } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { decode, verify, type JwtPayload } from 'jsonwebtoken';

import { supabaseJwksCache } from './supabase-jwks.helper';

/** One immutable verification configuration for native Passport and BFF intake. */
export function supabaseTokenSettings() {
  const secretOrKey = process.env.SUPABASE_JWT_SECRET;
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
      payload.iat > Math.floor(Date.now() / 1000) ||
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
