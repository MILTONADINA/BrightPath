import * as Joi from 'joi';
import {
  BFF_KEY_BYTES,
  BFF_MAX_KEY_VERSIONS,
  type BffKeyVersion,
} from './bff-session-crypto.helper';

/**
 * ADR-005 BFF activation config (INV-SEC-035).
 *
 * Nothing here registers a guard or route. BFF_WEB_SESSION_ENABLED defaults OFF; with it
 * off no other BFF variable is read. Key material is referenced by environment
 * variable NAME only: this module never copies, logs or echoes a value, and
 * every error names variables, never contents.
 */

export interface BffKeyRef {
  id: string;
  handleKeyRef: string;
  encryptionKeyRef: string;
}

/**
 * Validated lifetimes in SECONDS. Deliberately not named BffLifetimePolicy:
 * BffSessionLifecycle takes a different shape in MILLISECONDS (plus login and
 * refresh attempt windows that are owner-supplied and not configured here).
 * A later slice must convert explicitly.
 */
export interface BffLifetimeSeconds {
  idleSeconds: number;
  absoluteSeconds: number;
}

export interface BffConfig {
  enabled: boolean;
  /** Operator kill switch: disables cookie auth only, never Bearer. */
  cookieAuthKilled: boolean;
  /** enabled && !cookieAuthKilled. The only flag later slices may consult. */
  cookieAuthActive: boolean;
  /** Present only when cookieAuthActive. */
  lifetime: BffLifetimeSeconds | null;
  /** Present only when cookieAuthActive. */
  keys: { activeKeyId: string; versions: readonly BffKeyRef[] } | null;
}

export class BffConfigError extends Error {
  constructor(readonly variables: readonly string[]) {
    super(`Invalid BFF configuration: ${variables.join(', ')}`);
    this.name = 'BffConfigError';
  }
}

type Env = Record<string, string | undefined>;

const KEY_ID = /^[A-Za-z0-9]{1,32}$/;
const MIN_IDLE_SECONDS = 60;
const MAX_ABSOLUTE_SECONDS = 30 * 24 * 60 * 60;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

const refName = (kind: 'HANDLE' | 'ENCRYPTION', id: string): string =>
  `BFF_${kind}_KEY_${id.toUpperCase()}`;

/** Enable flag: unset/blank/'false' is off, 'true' is on, anything else refuses boot. */
function enableFlag(env: Env, bad: string[]): boolean {
  const raw = env.BFF_WEB_SESSION_ENABLED;
  if (raw === undefined || raw === '' || raw === 'false') return false;
  if (raw === 'true') return true;
  bad.push('BFF_WEB_SESSION_ENABLED');
  return false;
}

/**
 * Kill switch fails toward containment: only unset, blank or exactly 'false'
 * leave cookie auth running; any other value ('true', '1', 'TRUE') kills it.
 */
function killSwitch(env: Env): boolean {
  const raw = env.BFF_COOKIE_AUTH_DISABLED;
  return !(raw === undefined || raw === '' || raw === 'false');
}

function seconds(env: Env, name: string, bad: string[]): number | null {
  const raw = env[name];
  if (raw === undefined || !/^[1-9][0-9]{0,9}$/.test(raw)) {
    bad.push(name);
    return null;
  }
  return Number(raw);
}

function lifetime(env: Env, bad: string[]): BffLifetimeSeconds | null {
  const idle = seconds(env, 'BFF_IDLE_TIMEOUT_SECONDS', bad);
  const absolute = seconds(env, 'BFF_ABSOLUTE_TIMEOUT_SECONDS', bad);
  if (idle === null || absolute === null) return null;
  if (idle < MIN_IDLE_SECONDS) bad.push('BFF_IDLE_TIMEOUT_SECONDS');
  if (absolute > MAX_ABSOLUTE_SECONDS) {
    bad.push('BFF_ABSOLUTE_TIMEOUT_SECONDS');
  }
  if (idle > absolute) {
    bad.push('BFF_IDLE_TIMEOUT_SECONDS', 'BFF_ABSOLUTE_TIMEOUT_SECONDS');
  }
  return { idleSeconds: idle, absoluteSeconds: absolute };
}

function keyBytes(env: Env, name: string): Buffer | null {
  const raw = env[name];
  if (raw === undefined || !BASE64URL.test(raw)) return null;
  const bytes = Buffer.from(raw, 'base64url');
  return bytes.length === BFF_KEY_BYTES && bytes.toString('base64url') === raw
    ? bytes
    : null;
}

function keys(env: Env, bad: string[]): BffConfig['keys'] {
  const active = env.BFF_SESSION_ACTIVE_KEY_ID;
  const listed = (env.BFF_SESSION_KEYS ?? '').split(',');
  const upper = new Set(listed.map((id) => id.toUpperCase()));
  const listOk =
    listed.length <= BFF_MAX_KEY_VERSIONS &&
    upper.size === listed.length &&
    listed.every((id) => KEY_ID.test(id));
  // Active-key matching is exact (case-sensitive); uniqueness is not.
  const activeListed = !!active && listed.includes(active);
  if (!active) bad.push('BFF_SESSION_ACTIVE_KEY_ID');
  if (!listOk || (active && !activeListed)) bad.push('BFF_SESSION_KEYS');
  if (active && !activeListed) bad.push('BFF_SESSION_ACTIVE_KEY_ID');
  if (!listOk || !activeListed) return null;
  const seen: Buffer[] = [];
  const versions = listed.map((id) => {
    const handleKeyRef = refName('HANDLE', id);
    const encryptionKeyRef = refName('ENCRYPTION', id);
    const handle = keyBytes(env, handleKeyRef);
    const enc = keyBytes(env, encryptionKeyRef);
    if (!handle) bad.push(handleKeyRef);
    if (!enc) bad.push(encryptionKeyRef);
    for (const [bytes, ref] of [
      [handle, handleKeyRef],
      [enc, encryptionKeyRef],
    ] as const) {
      if (!bytes) continue;
      // Every key slot, across all versions, must hold distinct material.
      if (seen.some((other) => other.equals(bytes))) bad.push(ref);
      seen.push(bytes);
    }
    return { id, handleKeyRef, encryptionKeyRef };
  });
  return { activeKeyId: active, versions };
}

/**
 * Fail-closed loader. Activation requires BFF_WEB_SESSION_ENABLED=true. While the kill
 * switch is on, cookie auth is off and key/lifetime variables are not
 * required, so missing keys never block containment. A mistyped enable flag
 * still refuses boot, even with the kill switch on (INV-SEC-035).
 */
export function loadBffConfig(env: Env): BffConfig {
  const bad: string[] = [];
  const enabled = enableFlag(env, bad);
  const cookieAuthKilled = killSwitch(env);
  const cookieAuthActive = enabled && !cookieAuthKilled;
  const policy = cookieAuthActive ? lifetime(env, bad) : null;
  const keyset = cookieAuthActive ? keys(env, bad) : null;
  if (bad.length > 0) throw new BffConfigError([...new Set(bad)]);
  return {
    enabled,
    cookieAuthKilled,
    cookieAuthActive,
    lifetime: policy,
    keys: keyset,
  };
}

/** Reads key values by reference name at call time; for later slices. */
export function resolveBffKeyVersions(
  config: BffConfig,
  env: Env,
): BffKeyVersion[] {
  // Resolving keys while cookie auth is off or killed is a caller bug.
  if (!config.keys) {
    throw new BffConfigError([
      'BFF_WEB_SESSION_ENABLED',
      'BFF_COOKIE_AUTH_DISABLED',
    ]);
  }
  return config.keys.versions.map((ref) => {
    const handleKey = keyBytes(env, ref.handleKeyRef);
    const encryptionKey = keyBytes(env, ref.encryptionKeyRef);
    if (!handleKey || !encryptionKey) {
      throw new BffConfigError([ref.handleKeyRef, ref.encryptionKeyRef]);
    }
    return { id: ref.id, handleKey, encryptionKey };
  });
}

/** Joi fields for the existing ConfigModule validation path (app.module). */
export const bffEnvConfig = {
  // Shape only; loadBffConfig (via validateBffEnv) owns every decision. Blank
  // values are allowed so a leftover `NAME=` cannot block a contained boot, and
  // no default is declared because @nestjs/config copies defaults into
  // process.env (disabled mode must not write anything).
  BFF_WEB_SESSION_ENABLED: Joi.string().allow(''),
  BFF_COOKIE_AUTH_DISABLED: Joi.string().allow(''),
  BFF_SESSION_ACTIVE_KEY_ID: Joi.string().allow(''),
  BFF_SESSION_KEYS: Joi.string().allow(''),
  BFF_IDLE_TIMEOUT_SECONDS: Joi.string().allow(''),
  BFF_ABSOLUTE_TIMEOUT_SECONDS: Joi.string().allow(''),
};

/** Whole-environment check; messages name variables only, never values. */
export function validateBffEnv(
  env: Env,
  helpers: Joi.CustomHelpers,
): Env | Joi.ErrorReport {
  try {
    loadBffConfig(env);
    return env;
  } catch (error) {
    if (error instanceof BffConfigError) {
      return helpers.message({ custom: error.message });
    }
    throw error;
  }
}
