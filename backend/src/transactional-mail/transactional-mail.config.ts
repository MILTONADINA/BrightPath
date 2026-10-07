import type { TransactionalMailProviderName } from './transactional-mail.port';

/**
 * Server-owned transactional-mail configuration (INV-SEC-031). The provider is
 * `disabled` unless TRANSACTIONAL_MAIL_PROVIDER names another one explicitly.
 * Selecting a provider also requires the exact portal origin every emailed link
 * is built from (never FRONTEND_URL, which carries a hard-coded fallback). The
 * capture adapter is refused in any production or hosted runtime. Error
 * messages name the variable, never its value.
 */
export interface TransactionalMailConfig {
  provider: TransactionalMailProviderName;
  /** Exact HTTPS portal origin, or null while the provider is disabled. */
  origin: string | null;
  /** Explicit sender address; only the resend provider uses it. */
  from: string | null;
}

export const TRANSACTIONAL_MAIL_ENV = Object.freeze({
  provider: 'TRANSACTIONAL_MAIL_PROVIDER',
  from: 'TRANSACTIONAL_MAIL_FROM',
  origin: 'BFF_PORTAL_ORIGIN',
  resendApiKey: 'RESEND_API_KEY',
});
export const TRANSACTIONAL_MAIL_CONFIG = 'TRANSACTIONAL_MAIL_CONFIG';
export const TRANSACTIONAL_MAIL_ORIGIN = 'TRANSACTIONAL_MAIL_ORIGIN';

type Env = Readonly<Record<string, string | undefined>>;
const DISABLED: TransactionalMailConfig = Object.freeze({
  provider: 'disabled',
  origin: null,
  from: null,
});

function refuse(variable: string): never {
  throw new Error(`Invalid transactional mail configuration: ${variable}`);
}

function portalOrigin(env: Env): string {
  const variable = TRANSACTIONAL_MAIL_ENV.origin;
  const value = env[variable];
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048)
    return refuse(variable);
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
    return refuse(variable);
  return url.origin;
}

/** A hosted or production runtime: capture would put live tokens in memory dumps. */
function isHostedRuntime(env: Env): boolean {
  return (
    env.NODE_ENV === 'production' ||
    env.VERCEL === '1' ||
    (typeof env.VERCEL_ENV === 'string' && env.VERCEL_ENV !== '')
  );
}

function senderAddress(env: Env): string {
  const variable = TRANSACTIONAL_MAIL_ENV.from;
  const value = env[variable];
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 320 ||
    /[\r\n\0]/.test(value) ||
    !/^(?:[^<>@\s"]{1,100} )?<?[^\s<>@"]+@[^\s<>@"]+\.[^\s<>@"]+>?$/.test(value)
  )
    return refuse(variable);
  return value;
}

export function loadTransactionalMailConfig(env: Env): TransactionalMailConfig {
  const selected = env[TRANSACTIONAL_MAIL_ENV.provider];
  if (selected === undefined || selected === '' || selected === 'disabled')
    return DISABLED;
  if (selected !== 'capture' && selected !== 'resend')
    return refuse(TRANSACTIONAL_MAIL_ENV.provider);
  const origin = portalOrigin(env);
  if (selected === 'capture') {
    if (isHostedRuntime(env)) return refuse(TRANSACTIONAL_MAIL_ENV.provider);
    return Object.freeze({ provider: 'capture', origin, from: null });
  }
  const key = env[TRANSACTIONAL_MAIL_ENV.resendApiKey];
  if (typeof key !== 'string' || key.trim().length === 0)
    return refuse(TRANSACTIONAL_MAIL_ENV.resendApiKey);
  return Object.freeze({
    provider: 'resend',
    origin,
    from: senderAddress(env),
  });
}
