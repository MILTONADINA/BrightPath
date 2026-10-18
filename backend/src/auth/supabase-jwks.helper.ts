import { createPublicKey, type webcrypto, type KeyObject } from 'node:crypto';

export const JWKS_TTL_MS = 10 * 60 * 1000;
export const JWKS_REFRESH_INTERVAL_MS = 30 * 1000;
export const JWKS_TIMEOUT_MS = 3000;
export const JWKS_MAX_BYTES = 128 * 1024;
export type AsymmetricAlgorithm = 'ES256' | 'RS256';
interface SigningJwk extends webcrypto.JsonWebKey {
  kid: string;
  alg?: string;
  use?: string;
  key_ops?: string[];
}

function isSigningJwk(key: unknown): key is SigningJwk {
  return (
    typeof key === 'object' &&
    key !== null &&
    'kid' in key &&
    typeof key.kid === 'string' &&
    key.kid.length > 0 &&
    'kty' in key &&
    (key.kty === 'EC' || key.kty === 'RSA') &&
    !('d' in key) &&
    (!('alg' in key) || key.alg === 'ES256' || key.alg === 'RS256') &&
    (!('use' in key) || key.use === 'sig') &&
    (!('key_ops' in key) ||
      (Array.isArray(key.key_ops) &&
        key.key_ops.length === 1 &&
        key.key_ops[0] === 'verify'))
  );
}

/** Read at most JWKS_MAX_BYTES; never buffer an unbounded origin response. */
async function readBoundedJson(response: Response): Promise<unknown> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > JWKS_MAX_BYTES)
    throw new Error('JWKS too large');
  if (!response.body) throw new Error('JWKS body missing');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > JWKS_MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new Error('JWKS too large');
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

/** Shared per configured issuer: concurrent misses and failures consume one budget. */
export class SupabaseJwksCache {
  private keys = new Map<string, SigningJwk>();
  private expiresAt = 0;
  private lastAttempt = -Infinity;
  private pending?: Promise<void>;

  constructor(private readonly url: string) {}

  async get(kid: string, algorithm: AsymmetricAlgorithm): Promise<KeyObject> {
    if (Date.now() >= this.expiresAt || !this.keys.has(kid))
      await this.refresh();
    if (Date.now() >= this.expiresAt) throw new Error('JWKS unavailable');
    const key = this.keys.get(kid);
    if (
      !key ||
      (key.alg !== undefined && key.alg !== algorithm) ||
      (algorithm === 'ES256' && (key.kty !== 'EC' || key.crv !== 'P-256')) ||
      (algorithm === 'RS256' && key.kty !== 'RSA')
    )
      throw new Error('Untrusted key');
    const publicKey = createPublicKey({ key, format: 'jwk' });
    if (
      algorithm === 'RS256' &&
      (publicKey.asymmetricKeyDetails?.modulusLength ?? 0) < 2048
    )
      throw new Error('RSA key too small');
    return publicKey;
  }

  private async refresh(): Promise<void> {
    if (this.pending) return this.pending;
    if (Date.now() - this.lastAttempt < JWKS_REFRESH_INTERVAL_MS) return;
    this.lastAttempt = Date.now();
    this.pending = this.fetchKeys();
    try {
      await this.pending;
    } finally {
      this.pending = undefined;
    }
  }

  private async fetchKeys(): Promise<void> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), JWKS_TIMEOUT_MS);
    try {
      const response = await fetch(`${this.url}/.well-known/jwks.json`, {
        signal: controller.signal,
        redirect: 'error',
      });
      if (!response.ok) throw new Error('JWKS request failed');
      const body = await readBoundedJson(response);
      if (
        typeof body !== 'object' ||
        body === null ||
        !('keys' in body) ||
        !Array.isArray(body.keys) ||
        body.keys.length > 32
      )
        throw new Error('Invalid JWKS');
      const keys = new Map<string, SigningJwk>();
      for (const key of body.keys) {
        if (!isSigningJwk(key)) continue;
        if (keys.has(key.kid)) throw new Error('Duplicate JWKS kid');
        keys.set(key.kid, key);
      }
      this.keys = keys;
      this.expiresAt = Date.now() + JWKS_TTL_MS;
    } finally {
      clearTimeout(timeout);
    }
  }
}

const caches = new Map<string, SupabaseJwksCache>();
export function supabaseJwksCache(issuer: string): SupabaseJwksCache {
  let cache = caches.get(issuer);
  if (!cache) {
    cache = new SupabaseJwksCache(issuer);
    caches.set(issuer, cache);
  }
  return cache;
}
