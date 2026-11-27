/**
 * Feature 35 FR-016 / US-35.6 - client support policy loader and the
 * per-request upgrade-required / deprecation decision.
 *
 * The policy (O-35-2: min_supported_build and latest_build per platform and
 * channel, policy version/digest, effective/expiry times) is a signed,
 * content-addressed FILE (STRUCT-CLOSED-CLASS: feature 35 keeps manifests as
 * signed files for the first profile, no table). Config names:
 *   CLIENT_SUPPORT_POLICY_PATH            policy JSON bytes
 *   CLIENT_SUPPORT_POLICY_DIGEST          sha256:<hex> of those exact bytes
 *   CLIENT_SUPPORT_POLICY_SIGNATURE_PATH  base64 detached signature
 *   CLIENT_SUPPORT_POLICY_PUBLIC_KEY_PATH PEM public key of the signer
 *
 * Rollout order step 1 (report-only): an absent policy, a digest or signature
 * that does not verify, a malformed file or a policy outside its
 * effective/expiry window refuses NO ONE; the verdict is only logged as
 * unverified. A verified, live policy refuses only out-of-window WEB builds
 * (O-35-1: one release) with CLIENT.VERSION.UNSUPPORTED 426 (O-35-4). Native
 * forced update stays DISABLED until the signed app-support policy ADR is
 * accepted: native verdicts are logged, never refused, never failed open into
 * a refusal (API_DESIGN_SPEC section 6; CLAUDE.md).
 *
 * OPEN: the signature/trust mechanism and the trust anchor are owned by an ADR
 * not yet accepted (API_DESIGN_SPEC section 6). Ed25519 over the exact file
 * bytes with a configured PEM key is the working mechanism here; a configured
 * key/digest is not production trust and must be replaced by that ADR.
 * OPEN: the client identity request headers (X-Client-Platform,
 * X-Client-Channel, X-Client-Build) are working labels; no client sends them
 * yet. A request without a complete identity is never refused.
 */
import { readFileSync } from 'node:fs';
import { createPublicKey, verify as verifyBytes } from 'node:crypto';
import {
  isContentDigest,
  sha256Digest,
} from './graph-surface-contracts-policy-helper';
import {
  evaluateClientCompatibility,
  type ClientIdentity,
  type ClientKind,
  type ClientSupportPolicy,
  type ClientSupportPolicyEntry,
} from './release-coexistence.helper';

export const CLIENT_SUPPORT_POLICY_LOAD = 'CLIENT_SUPPORT_POLICY_LOAD';

export const CLIENT_IDENTITY_HEADERS = Object.freeze({
  platform: 'x-client-platform',
  channel: 'x-client-channel',
  build: 'x-client-build',
});

export type UnverifiedReason =
  | 'unreadable'
  | 'malformed'
  | 'digest_mismatch'
  | 'signature_missing'
  | 'signature_invalid';

export type ClientSupportPolicyLoad =
  | { readonly state: 'absent' }
  | { readonly state: 'verified'; readonly policy: ClientSupportPolicy }
  | {
      readonly state: 'unverified';
      readonly reason: UnverifiedReason;
      /** Parsed but untrusted: used only to log the would-be verdict. */
      readonly candidate: ClientSupportPolicy | null;
    };

type Env = Readonly<Record<string, string | undefined>>;
type ReadFile = (path: string) => Buffer;

const unverified = (
  reason: UnverifiedReason,
  candidate: ClientSupportPolicy | null = null,
): ClientSupportPolicyLoad => ({ state: 'unverified', reason, candidate });

export function loadClientSupportPolicy(
  env: Env,
  readFile: ReadFile = (p) => readFileSync(p),
): ClientSupportPolicyLoad {
  const path = env.CLIENT_SUPPORT_POLICY_PATH;
  if (!path) return { state: 'absent' };
  let bytes: Buffer;
  try {
    bytes = readFile(path);
  } catch {
    return unverified('unreadable');
  }
  const actual = sha256Digest(bytes);
  const candidate = parseClientSupportPolicy(bytes, actual);
  if (!candidate) return unverified('malformed');
  const expected = env.CLIENT_SUPPORT_POLICY_DIGEST;
  if (!isContentDigest(expected) || expected !== actual) {
    return unverified('digest_mismatch', candidate);
  }
  const sigPath = env.CLIENT_SUPPORT_POLICY_SIGNATURE_PATH;
  const keyPath = env.CLIENT_SUPPORT_POLICY_PUBLIC_KEY_PATH;
  if (!sigPath || !keyPath) return unverified('signature_missing', candidate);
  try {
    const key = createPublicKey(readFile(keyPath));
    if (key.asymmetricKeyType !== 'ed25519') {
      return unverified('signature_invalid', candidate);
    }
    const sigText = readFile(sigPath).toString('utf8').trim();
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(sigText)) {
      return unverified('signature_invalid', candidate);
    }
    const ok = verifyBytes(null, bytes, key, Buffer.from(sigText, 'base64'));
    return ok
      ? { state: 'verified', policy: candidate }
      : unverified('signature_invalid', candidate);
  } catch {
    return unverified('signature_invalid', candidate);
  }
}

// ------------------------------------------------------------------ parsing

const CHANNEL_RE = /^[a-z][a-z0-9-]{0,31}$/;
const PLATFORMS: Readonly<Record<ClientKind, readonly string[]>> = {
  web: ['web'],
  native: ['android', 'ios'],
};
const STORE_HOSTS: Readonly<Record<string, string>> = {
  android: 'play.google.com',
  ios: 'apps.apple.com',
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isBuild = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

function isoDate(v: unknown): Date | null {
  if (typeof v !== 'string' || v.length > 40) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** A same-origin absolute path; no scheme-relative or header-breaking chars. */
function isSameOriginPath(v: string): boolean {
  return /^\/(?!\/)[A-Za-z0-9._~/?=&%#-]*$/.test(v) && v.length <= 512;
}

function isHttpsOn(v: string, host?: string): boolean {
  if (v.length > 512 || /[\s<>"\\]/.test(v)) return false;
  try {
    const u = new URL(v);
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      (host === undefined || u.hostname === host)
    );
  } catch {
    return false;
  }
}

/** Allowlisted update target: same-origin reload for web, the store for native. */
export function isAllowlistedUpdateTarget(
  kind: ClientKind,
  platform: string,
  target: unknown,
): target is string {
  if (typeof target !== 'string') return false;
  if (kind === 'web') return isSameOriginPath(target);
  const host = STORE_HOSTS[platform];
  return host !== undefined && isHttpsOn(target, host);
}

function parseEntry(raw: unknown): ClientSupportPolicyEntry | null {
  if (!isRecord(raw)) return null;
  const kind = raw.kind;
  if (kind !== 'web' && kind !== 'native') return null;
  const platform = raw.platform;
  if (typeof platform !== 'string' || !PLATFORMS[kind].includes(platform))
    return null;
  const channel = raw.channel;
  if (typeof channel !== 'string' || !CHANNEL_RE.test(channel)) return null;
  const min = raw.min_supported_build;
  const latest = raw.latest_build;
  if (!isBuild(min) || !isBuild(latest) || min > latest) return null;
  if (!isAllowlistedUpdateTarget(kind, platform, raw.update_target))
    return null;
  const dep = raw.deprecated_below_build;
  if (dep !== undefined && (!isBuild(dep) || dep < min || dep > latest))
    return null;
  const since =
    raw.deprecated_since === undefined
      ? undefined
      : isoDate(raw.deprecated_since);
  const sunset =
    raw.sunset_at === undefined ? undefined : isoDate(raw.sunset_at);
  if (since === null || sunset === null) return null;
  const guide = raw.migration_guide_url;
  if (
    guide !== undefined &&
    (typeof guide !== 'string' ||
      !(isSameOriginPath(guide) || isHttpsOn(guide)))
  )
    return null;
  return {
    kind,
    platform,
    channel,
    minSupportedBuild: min,
    latestBuild: latest,
    updateTarget: raw.update_target,
    ...(dep !== undefined && { deprecatedBelowBuild: dep }),
    ...(since && { deprecatedSince: since }),
    ...(sunset && { sunsetAt: sunset }),
    ...(guide !== undefined && { migrationGuideUrl: guide }),
  };
}

/** Strict parse; any unknown shape is malformed (never a permissive default). */
export function parseClientSupportPolicy(
  bytes: Buffer,
  digest: string,
): ClientSupportPolicy | null {
  let raw: unknown;
  try {
    raw = JSON.parse(bytes.toString('utf8'));
  } catch {
    return null;
  }
  if (!isRecord(raw)) return null;
  const version = raw.policy_version;
  if (typeof version !== 'string' || !/^[A-Za-z0-9._-]{1,64}$/.test(version))
    return null;
  const effectiveFrom = isoDate(raw.effective_from);
  const expiresAt = isoDate(raw.expires_at);
  if (!effectiveFrom || !expiresAt || expiresAt <= effectiveFrom) return null;
  if (!Array.isArray(raw.entries) || raw.entries.length === 0) return null;
  if (raw.entries.length > 64) return null;
  const entries: ClientSupportPolicyEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw.entries) {
    const entry = parseEntry(item);
    if (!entry) return null;
    const key = `${entry.kind}|${entry.platform}|${entry.channel}`;
    if (seen.has(key)) return null;
    seen.add(key);
    entries.push(entry);
  }
  return {
    policyVersion: version,
    policyDigest: digest,
    effectiveFrom,
    expiresAt,
    entries,
  };
}

// ----------------------------------------------------------------- identity

type HeaderBag = Readonly<Record<string, string | string[] | undefined>>;

function single(headers: HeaderBag, name: string): string | null {
  const v = headers[name];
  return typeof v === 'string' && v.length <= 32 ? v.trim() : null;
}

/**
 * The client's self-declared build tuple. It can only narrow access (refuse
 * or mark deprecated), never grant it (FR-002: a version string is not
 * authority). A verified BFF cookie session is by definition the web portal
 * (ADR-005), so its kind is web whatever platform the header claims.
 */
export function readClientIdentity(
  headers: HeaderBag,
  bffSessionVerified: boolean,
): ClientIdentity | null {
  const platform = single(headers, CLIENT_IDENTITY_HEADERS.platform);
  const channel = single(headers, CLIENT_IDENTITY_HEADERS.channel);
  const buildText = single(headers, CLIENT_IDENTITY_HEADERS.build);
  if (!platform || !channel || !buildText) return null;
  if (!CHANNEL_RE.test(channel) || !/^\d{1,9}$/.test(buildText)) return null;
  const build = Number(buildText);
  if (bffSessionVerified)
    return { kind: 'web', platform: 'web', channel, build };
  if (platform === 'web') return { kind: 'web', platform, channel, build };
  if (PLATFORMS.native.includes(platform))
    return { kind: 'native', platform, channel, build };
  return null;
}

// ----------------------------------------------------------------- decision

export interface ClientVersionReport {
  readonly verified: boolean;
  readonly reason: string;
  readonly outcome?: 'supported' | 'deprecated' | 'unsupported';
}

export type ClientVersionDecision =
  | { readonly action: 'pass'; readonly report?: ClientVersionReport }
  | {
      readonly action: 'deprecate';
      readonly headers: Readonly<Record<string, string>>;
    }
  | {
      readonly action: 'refuse';
      readonly safeDetails: {
        readonly minimum_supported_build: number | null;
        readonly update_target: string | null;
      };
    };

const isLive = (p: ClientSupportPolicy, now: Date): boolean =>
  p.effectiveFrom.getTime() <= now.getTime() &&
  now.getTime() < p.expiresAt.getTime();

/**
 * @param refusable false for @Public pre-auth routes and release probes: the
 *        pre-auth version endpoint must stay reachable for an outdated client
 *        (API_DESIGN_SPEC section 6: protected APIs reject unsupported builds).
 */
export function decideClientVersion(
  load: ClientSupportPolicyLoad,
  identity: ClientIdentity | null,
  now: Date,
  refusable: boolean,
): ClientVersionDecision {
  if (!identity) return { action: 'pass' };
  if (load.state === 'absent') {
    return {
      action: 'pass',
      report: { verified: false, reason: 'policy_absent' },
    };
  }
  if (load.state === 'unverified') {
    const outcome = load.candidate
      ? evaluateClientCompatibility(identity, load.candidate, now).outcome
      : undefined;
    return {
      action: 'pass',
      report: { verified: false, reason: `policy_${load.reason}`, outcome },
    };
  }
  if (!isLive(load.policy, now)) {
    return {
      action: 'pass',
      report: { verified: true, reason: 'policy_not_live' },
    };
  }
  const verdict = evaluateClientCompatibility(identity, load.policy, now);
  if (verdict.outcome === 'supported') return { action: 'pass' };
  if (verdict.outcome === 'deprecated') {
    return { action: 'deprecate', headers: verdict.headers };
  }
  if (identity.kind === 'native') {
    return {
      action: 'pass',
      report: {
        verified: true,
        reason: 'native_log_only',
        outcome: 'unsupported',
      },
    };
  }
  if (!refusable) {
    return {
      action: 'pass',
      report: {
        verified: true,
        reason: 'exempt_route',
        outcome: 'unsupported',
      },
    };
  }
  return {
    action: 'refuse',
    safeDetails: {
      minimum_supported_build: verdict.safeDetails.minimumSupportedBuild,
      update_target: verdict.safeDetails.updateTarget,
    },
  };
}
