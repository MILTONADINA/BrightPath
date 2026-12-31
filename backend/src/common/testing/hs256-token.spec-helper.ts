import { createHmac } from 'node:crypto';

/**
 * A test sign-in token. Tests sign with node:crypto so the one production
 * JWT-library boundary (supabase-token-call-sites.spec.ts) stays one.
 */
export function signHs256(
  claims: Record<string, unknown>,
  secret: string,
  lifetimeSeconds: number,
): string {
  const now = Math.floor(Date.now() / 1000);
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({
    ...claims,
    iat: now,
    exp: now + lifetimeSeconds,
  })}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}
