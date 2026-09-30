import type { BffKeyVersion } from './bff-session-crypto.helper';
import type { BffLifetimePolicy } from './bff-session-lifecycle.helper';

/**
 * Server-owned BFF web session configuration (ADR-005). Every value is read
 * from trusted process environment, bounded here and frozen. No lifetime,
 * origin or key default exists: an enabled runtime with any invalid value
 * refuses to start, and an unset enable flag yields a disabled runtime.
 * Error messages name the variable, never its value.
 */
export interface BffRuntimeConfig {
  portalOrigin: string;
  provider: { origin: string; apiKey: string; timeoutMs: number };
  keys: { activeKeyId: string; versions: readonly BffKeyVersion[] };
  lifetimes: BffLifetimePolicy;
  cookieMaxAgeSeconds: number;
}

export const BFF_ENV = Object.freeze({
  enabled: 'BFF_WEB_SESSION_ENABLED',
  portalOrigin: 'BFF_PORTAL_ORIGIN',
  providerUrl: 'SUPABASE_URL',
  providerApiKey: 'BFF_PROVIDER_API_KEY',
  providerTimeoutMs: 'BFF_PROVIDER_TIMEOUT_MS',
  activeKeyId: 'BFF_SESSION_ACTIVE_KEY_ID',
  keys: 'BFF_SESSION_KEYS',
  idleSeconds: 'BFF_SESSION_IDLE_SECONDS',
  absoluteSeconds: 'BFF_SESSION_ABSOLUTE_SECONDS',
  loginAttemptSeconds: 'BFF_LOGIN_ATTEMPT_SECONDS',
  refreshAttemptSeconds: 'BFF_REFRESH_ATTEMPT_SECONDS',
});

/** Upper bounds are safety rails, never defaults or approved lifetimes. */
const MAX_ABSOLUTE_SECONDS = 90 * 24 * 3600;
const MAX_ATTEMPT_SECONDS = 600;
const MAX_TIMEOUT_MS = 30000;
const KEY_ID = /^[a-zA-Z0-9_-]{1,32}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

type Env = Readonly<Record<string, string | undefined>>;

function refuse(variable: string): never {
  throw new Error(`Invalid BFF web session configuration: ${variable}`);
}

function text(env: Env, variable: string, max: number): string {
  const value = env[variable];
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > max ||
    value !== value.trim() ||
    /[^\x21-\x7e]/.test(value)
  )
    refuse(variable);
  return value;
}

function integer(env: Env, variable: string, min: number, max: number) {
  const value = text(env, variable, 16);
  if (!/^\d+$/.test(value)) refuse(variable);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max)
    refuse(variable);
  return parsed;
}

function httpsOrigin(env: Env, variable: string): string {
  const value = text(env, variable, 2048);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return refuse(variable);
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.hostname.includes('*') ||
    (value !== url.origin && value !== `${url.origin}/`)
  )
    refuse(variable);
  return url.origin;
}

function keyBytes(encoded: string, variable: string): Buffer {
  if (!BASE64URL.test(encoded)) refuse(variable);
  const bytes = Buffer.from(encoded, 'base64url');
  if (bytes.length !== 32 || bytes.toString('base64url') !== encoded)
    refuse(variable);
  return bytes;
}

function keyVersions(env: Env): readonly BffKeyVersion[] {
  const variable = BFF_ENV.keys;
  const entries = text(env, variable, 8 * 160).split(',');
  if (entries.length > 8) refuse(variable);
  const seen = new Set<string>();
  return Object.freeze(
    entries.map((entry) => {
      const parts = entry.split(':');
      if (parts.length !== 3 || !KEY_ID.test(parts[0]) || seen.has(parts[0]))
        refuse(variable);
      seen.add(parts[0]);
      const handleKey = keyBytes(parts[1], variable);
      const encryptionKey = keyBytes(parts[2], variable);
      if (handleKey.equals(encryptionKey)) refuse(variable);
      return Object.freeze({ id: parts[0], handleKey, encryptionKey });
    }),
  );
}

/** Enabled only when the flag is exactly `true`; anything else is disabled. */
export function isBffWebSessionEnabled(env: Env): boolean {
  return env[BFF_ENV.enabled] === 'true';
}

export function loadBffRuntimeConfig(env: Env): BffRuntimeConfig | null {
  if (!isBffWebSessionEnabled(env)) return null;
  const absoluteSeconds = integer(
    env,
    BFF_ENV.absoluteSeconds,
    1,
    MAX_ABSOLUTE_SECONDS,
  );
  const idleSeconds = integer(env, BFF_ENV.idleSeconds, 1, absoluteSeconds);
  const loginAttemptSeconds = integer(
    env,
    BFF_ENV.loginAttemptSeconds,
    1,
    Math.min(MAX_ATTEMPT_SECONDS, absoluteSeconds),
  );
  const refreshAttemptSeconds = integer(
    env,
    BFF_ENV.refreshAttemptSeconds,
    1,
    Math.min(MAX_ATTEMPT_SECONDS, idleSeconds),
  );
  const versions = keyVersions(env);
  const activeKeyId = text(env, BFF_ENV.activeKeyId, 32);
  if (!versions.some((version) => version.id === activeKeyId))
    refuse(BFF_ENV.activeKeyId);
  return Object.freeze({
    portalOrigin: httpsOrigin(env, BFF_ENV.portalOrigin),
    provider: Object.freeze({
      origin: httpsOrigin(env, BFF_ENV.providerUrl),
      apiKey: text(env, BFF_ENV.providerApiKey, 16 * 1024),
      timeoutMs: integer(env, BFF_ENV.providerTimeoutMs, 1, MAX_TIMEOUT_MS),
    }),
    keys: Object.freeze({ activeKeyId, versions }),
    lifetimes: Object.freeze({
      idleMs: idleSeconds * 1000,
      absoluteMs: absoluteSeconds * 1000,
      loginAttemptMs: loginAttemptSeconds * 1000,
      refreshAttemptMs: refreshAttemptSeconds * 1000,
    }),
    cookieMaxAgeSeconds: absoluteSeconds,
  });
}
