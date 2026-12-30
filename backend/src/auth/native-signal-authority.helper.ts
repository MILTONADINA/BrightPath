/**
 * BPB-SECURITY-PRINCIPAL-THREAT D3 - FR-012..FR-014 / US-82.6 server half.
 *
 * Spec: features/feature-82-security-principal-threat.md. Biometric or device
 * authentication proves only LOCAL presence; root/jailbreak/emulator signals
 * are fallible risk inputs; certificate, distribution, store and channel
 * metadata are transport/packaging facts. None of them may manufacture server
 * authority, MFA, elevation, role, telemetry permission or availability
 * (BP-NATIVE-SECURITY-AC-001).
 *
 * The provider-signed access token is the only place such a claim could reach
 * the backend (a custom access-token hook, or the client-writable
 * user_metadata). SupabaseStrategy therefore passes every token claim set
 * through `serverAuthorityClaims` before it is exposed on `req.user`:
 *
 * - `amr` is ALLOWLISTED to provider-verified authentication methods; a
 *   `biometric`/`device`/local-factor entry is dropped, so no later MFA or
 *   step-up check can ever read it as a factor.
 * - `app_metadata` is ALLOWLISTED to the provider's own `provider`/`providers`
 *   keys; roles, device risk, store/channel or presence claims are dropped
 *   (roles come only from the server-side role tables).
 * - `user_metadata` (client-writable) keeps profile data but loses every
 *   native-signal key.
 *
 * The pure D2 verdicts `localPresenceGrantsNothing` / `nativeSignalAuthority`
 * are evaluated for the dropped claims and asserted: if either ever returned a
 * server grant the request fails closed.
 */
import { UnauthorizedException } from '@nestjs/common';
import {
  localPresenceGrantsNothing,
  nativeSignalAuthority,
  type LocalPresenceConsequence,
  type LocalPresenceResult,
  type NativeSignalConsequence,
  type NativeSignals,
} from '../common/graph-security-principal-threat-policy-helper';

/** Authentication methods the identity provider itself verifies. */
export const PROVIDER_AMR_METHODS: ReadonlySet<string> = new Set([
  'password',
  'otp',
  'totp',
  'mfa/totp',
  'mfa/phone',
  'mfa/webauthn',
  'oauth',
  'sso/saml',
  'recovery',
  'invite',
  'magiclink',
  'email/signup',
  'email_change',
  'token_refresh',
  'anonymous',
  'web3',
]);

/** Provider-owned app_metadata keys that may be exposed (never authority). */
export const PROVIDER_APP_METADATA_KEYS: ReadonlySet<string> = new Set([
  'provider',
  'providers',
]);

/** Claim keys that describe local presence, device risk or distribution. */
export const NATIVE_SIGNAL_CLAIM_KEYS: ReadonlySet<string> = new Set([
  'biometric',
  'biometrics',
  'local_presence',
  'local_auth',
  'device_auth',
  'device_risk',
  'device_integrity',
  'rooted',
  'jailbroken',
  'emulator',
  'certificate_chain_valid',
  'pinning',
  'distribution',
  'store',
  'app_store',
  'play_store',
  'channel',
  'signing',
  'install_source',
  'app_version',
  'update_rolled_back',
  'mfa',
  'aal',
  'elevated',
  'elevation',
  'role',
  'roles',
]);

const LOCAL_PRESENCE_RESULTS: readonly LocalPresenceResult[] = [
  'SUCCESS',
  'CANCELLED',
  'FAILED',
  'LOCKED_OUT',
  'UNAVAILABLE',
  'UNENROLLED',
  'FACTOR_CHANGED',
];

function amrMethod(entry: unknown): string | null {
  if (typeof entry === 'string') return entry;
  if (entry && typeof entry === 'object') {
    const method = (entry as { method?: unknown }).method;
    return typeof method === 'string' ? method : null;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** A local-presence claim, if any token location carries one. */
export function localPresenceClaim(
  sources: readonly (Record<string, unknown> | undefined)[],
): LocalPresenceResult | null {
  for (const source of sources) {
    for (const key of [
      'local_presence',
      'biometric',
      'biometrics',
      'local_auth',
    ]) {
      const raw = source?.[key];
      const value =
        typeof raw === 'string'
          ? raw.toUpperCase()
          : raw === true
            ? 'SUCCESS'
            : null;
      if (
        value &&
        (LOCAL_PRESENCE_RESULTS as readonly string[]).includes(value)
      ) {
        return value as LocalPresenceResult;
      }
    }
  }
  return null;
}

/** Native/distribution signals as claimed anywhere in the token. */
export function nativeSignalsFromClaims(
  sources: readonly (Record<string, unknown> | undefined)[],
): NativeSignals {
  const flag = (...keys: string[]) =>
    sources.some((s) => keys.some((k) => s?.[k] === true)) || undefined;
  return {
    rooted: flag('rooted'),
    jailbroken: flag('jailbroken'),
    emulator: flag('emulator'),
    certificateChainValid: flag('certificate_chain_valid'),
    storeMetadataPresent: flag(
      'store',
      'app_store',
      'play_store',
      'distribution',
    ),
    updateRolledBack: flag('update_rolled_back'),
  };
}

export interface ServerAuthorityClaims {
  amr: unknown[] | undefined;
  appMetadata: Record<string, unknown> | undefined;
  userMetadata: Record<string, unknown> | undefined;
  /** Count only: dropped claims are never echoed (no protected payloads). */
  droppedClaims: number;
  localPresence: LocalPresenceConsequence;
  nativeSignals: NativeSignalConsequence;
}

/** Deny-by-default projection of token claims onto server-visible fields. */
export function serverAuthorityClaims(
  payload: Record<string, unknown>,
): ServerAuthorityClaims {
  const appRaw = asRecord(payload.app_metadata);
  const userRaw = asRecord(payload.user_metadata);
  let dropped = 0;

  let amr: unknown[] | undefined;
  if (Array.isArray(payload.amr)) {
    amr = payload.amr.filter((entry) => {
      const method = amrMethod(entry);
      const keep = method !== null && PROVIDER_AMR_METHODS.has(method);
      if (!keep) dropped += 1;
      return keep;
    });
  }

  let appMetadata: Record<string, unknown> | undefined;
  if (appRaw) {
    appMetadata = {};
    for (const [key, value] of Object.entries(appRaw)) {
      if (PROVIDER_APP_METADATA_KEYS.has(key)) appMetadata[key] = value;
      else dropped += 1;
    }
  }

  let userMetadata: Record<string, unknown> | undefined;
  if (userRaw) {
    userMetadata = {};
    for (const [key, value] of Object.entries(userRaw)) {
      if (NATIVE_SIGNAL_CLAIM_KEYS.has(key)) dropped += 1;
      else userMetadata[key] = value;
    }
  }

  const sources = [payload, appRaw, userRaw];
  const localPresence = localPresenceGrantsNothing(localPresenceClaim(sources));
  const nativeSignals = nativeSignalAuthority(nativeSignalsFromClaims(sources));
  assertNoServerGrant(localPresence, nativeSignals);

  return {
    amr,
    appMetadata,
    userMetadata,
    droppedClaims: dropped,
    localPresence,
    nativeSignals,
  };
}

/** Fail closed if a policy verdict ever claimed a server-side grant. */
export function assertNoServerGrant(
  presence: LocalPresenceConsequence,
  signals: NativeSignalConsequence,
): void {
  const granted =
    presence.serverAuthority !== false ||
    presence.serverMfa !== false ||
    presence.serverElevation !== false ||
    presence.providerAuthentication !== false ||
    presence.liveAuthorization !== false ||
    presence.telemetryPermission !== false ||
    signals.serverAuthority !== false ||
    signals.telemetryPermission !== false ||
    signals.availability !== false ||
    signals.replayLocalDataAsAuthority !== false;
  if (granted) {
    throw new UnauthorizedException('Unable to verify account');
  }
}
