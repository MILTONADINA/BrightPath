import { UnauthorizedException } from '@nestjs/common';
import { verify, type JwtPayload } from 'jsonwebtoken';

/** One immutable verification configuration for native Passport and BFF intake. */
export function supabaseTokenSettings() {
  const secretOrKey = process.env.SUPABASE_JWT_SECRET;
  if (!secretOrKey)
    throw new UnauthorizedException(
      'SUPABASE_JWT_SECRET environment variable is required. ' +
        'Find it in Supabase Dashboard: Settings > API > JWT Secret',
    );
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  if (!url)
    throw new UnauthorizedException(
      'SUPABASE_URL environment variable is required so the JWT issuer ' +
        'is always validated. Set it to the Supabase project URL.',
    );
  const algorithms: ['HS256'] = ['HS256'];
  Object.freeze(algorithms);
  return Object.freeze({
    secretOrKey,
    issuer: `${url.replace(/\/$/, '')}/auth/v1`,
    audience: 'authenticated',
    algorithms,
    ignoreExpiration: false as const,
  });
}

export function verifyBffProviderToken(
  token: string,
  settings: ReturnType<typeof supabaseTokenSettings>,
): JwtPayload {
  try {
    if (
      typeof token !== 'string' ||
      token.length === 0 ||
      Buffer.byteLength(token) > 16384
    )
      throw new Error();
    const { secretOrKey, ...options } = settings;
    const payload = verify(token, secretOrKey, options);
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
