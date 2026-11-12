import * as Joi from 'joi';
import { BffConfigError, bffWebSessionRegistered } from '../bff-config.helper';

type Env = Record<string, string | undefined>;

/**
 * Feature 42 Rollout: BFF_CEREMONIES_ENABLED gates every ceremony route in
 * this directory, on top of BFF_WEB_SESSION_ENABLED (INV-SEC-035 pattern).
 * Unset, empty or 'false' is off; 'true' is on; any other value refuses boot.
 * While off the ceremony controllers are not registered, so their paths do
 * not exist (router 404) and no cookie is ever written.
 */
export function ceremoniesFlag(env: Env): boolean {
  const raw = env.BFF_CEREMONIES_ENABLED;
  if (raw === undefined || raw === '' || raw === 'false') return false;
  if (raw === 'true') return true;
  throw new BffConfigError(['BFF_CEREMONIES_ENABLED']);
}

/**
 * Registration switch evaluated once at module construction. Both switches
 * must be explicitly true. A malformed value of either throws (boot refuses).
 * BFF_WEB_SESSION_ENABLED stays the kill switch: turning it off removes the
 * ceremonies too, whatever BFF_CEREMONIES_ENABLED says.
 */
export function webCeremoniesRegistered(env: Env): boolean {
  const ceremonies = ceremoniesFlag(env);
  return bffWebSessionRegistered(env) && ceremonies;
}

/** Joi field for the existing ConfigModule validation path (shape only). */
export const webCeremoniesEnvConfig = {
  BFF_CEREMONIES_ENABLED: Joi.string().allow(''),
};
