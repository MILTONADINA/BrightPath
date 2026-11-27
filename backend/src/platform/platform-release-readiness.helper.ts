/**
 * Feature 35 (BPA-SURFACE-CONTRACTS) FR-013 / US-35.5 - operator release
 * readiness: a READ-ONLY viewer over the signed, content-addressed release
 * artifact manifest FILE (decisions STRUCT-CLOSED-CLASS and
 * STRUCT-MODULE-PATH-WIDEN: no table, no migration for the first profile).
 *
 * The viewer never admits, activates or writes anything. ADR-007 is Proposed
 * and no key registry exists, so the manifest signature cannot be verified
 * here (`signatureState: 'unverified'`) and the release authority is reported
 * `down`. What IS verified: the envelope's declared manifest digest equals the
 * canonical digest of the manifest body (and the operator-pinned digest, when
 * one is configured), and the body passes `validateManifest` from
 * release-artifact-set.helper.ts. Any mismatch (a substituted member digest
 * included) yields a typed error state, never a partial table.
 *
 * Output safety (spec Security "Abuse/limits"): the result never carries a
 * secret, an environment-variable value, the configured file path, a
 * connection string or a tenant identifier. A manifest whose strings look like
 * any of those is refused as `manifest_unsafe_value` without echoing it.
 */
import { Injectable } from '@nestjs/common';
import { promises as fs } from 'fs';
import { isAbsolute } from 'path';
import {
  SURFACE_CONTRACT_REFUSALS,
  type SurfaceContractFinding,
  type SurfaceContractRefusalReason,
  isContentDigest,
} from '../common/graph-surface-contracts-policy-helper';
import {
  REQUIRED_MEMBER_KINDS,
  type ManifestMember,
  type ReleaseArtifactManifest,
  isAbsentMember,
  manifestDigest,
  validateManifest,
} from '../common/release-artifact-set.helper';

/** Configuration names (values are read, never returned). */
export const RELEASE_MANIFEST_PATH_ENV = 'RELEASE_ARTIFACT_MANIFEST_PATH';
export const RELEASE_MANIFEST_PIN_ENV = 'RELEASE_ARTIFACT_MANIFEST_DIGEST';
export const RELEASE_MANIFEST_SCHEMA =
  'brightpath.release-artifact-manifest/v1';
export const MAX_MANIFEST_BYTES = 1024 * 1024;
export const MAX_MANIFEST_MEMBERS = 200;
const MAX_ERROR_FINDINGS = 50;

export type ReleaseReadinessLocalReason =
  | 'manifest_path_invalid'
  | 'manifest_unreadable'
  | 'manifest_too_large'
  | 'manifest_malformed'
  | 'manifest_unsafe_value';
export type ReleaseReadinessReason =
  SurfaceContractRefusalReason | ReleaseReadinessLocalReason;

/** Working labels; feature 53 registers them in error-codes.ts. */
const LOCAL_CODES: Readonly<Record<ReleaseReadinessLocalReason, string>> = {
  manifest_path_invalid: 'RELEASE.MANIFEST.PATH_INVALID',
  manifest_unreadable: 'RELEASE.MANIFEST.UNREADABLE',
  manifest_too_large: 'RELEASE.MANIFEST.TOO_LARGE',
  manifest_malformed: 'RELEASE.MANIFEST.MALFORMED',
  manifest_unsafe_value: 'RELEASE.MANIFEST.UNSAFE_VALUE',
};

export function readinessCode(reason: ReleaseReadinessReason): string {
  return (
    (LOCAL_CODES as Record<string, string>)[reason] ??
    SURFACE_CONTRACT_REFUSALS[reason as SurfaceContractRefusalReason].code
  );
}

export type ReleaseAuthorityState = 'down';
/** ADR-007 unaccepted: no signed envelope can make the authority available. */
export const RELEASE_AUTHORITY_STATE: ReleaseAuthorityState = 'down';

export interface ReleaseReadinessMemberRow {
  readonly kind: string;
  readonly name: string | null;
  readonly mediaType: string | null;
  readonly digest: string | null;
  readonly provenance: {
    readonly sourceTreeHash: string;
    readonly builder: string;
    readonly receiptRef: string;
  } | null;
  readonly compatibility: { readonly min: string; readonly max: string } | null;
  readonly environment: string | null;
  readonly status: 'declared' | 'not_applicable';
  readonly naReceipt: string | null;
}

export interface ReleaseReadinessFindingRow {
  readonly reason: ReleaseReadinessReason;
  readonly code: string;
  readonly subject: string;
}

export interface ReleaseReadinessSummary {
  readonly environment: string;
  readonly treeHash: string;
  readonly catalogueDigest: string;
  readonly manifestDigest: string;
  readonly signatureState: 'unverified';
  readonly admission: 'not_admitted';
}

export type ReleaseReadinessResult =
  | {
      readonly state: 'empty';
      readonly message: 'no admitted set';
      readonly releaseAuthority: ReleaseAuthorityState;
      readonly manifest: null;
      readonly members: readonly [];
      readonly error: null;
    }
  | {
      readonly state: 'error';
      readonly message: string;
      readonly releaseAuthority: ReleaseAuthorityState;
      readonly manifest: null;
      readonly members: readonly [];
      readonly error: {
        readonly reason: ReleaseReadinessReason;
        readonly code: string;
        readonly findings: readonly ReleaseReadinessFindingRow[];
      };
    }
  | {
      readonly state: 'ready';
      readonly message: string;
      readonly releaseAuthority: ReleaseAuthorityState;
      readonly manifest: ReleaseReadinessSummary;
      readonly members: readonly ReleaseReadinessMemberRow[];
      readonly error: null;
    };

/** Where the manifest bytes come from; injectable for tests. */
export interface ReleaseManifestSource {
  /** null = no file configured or present (the empty state). */
  readBytes(): Promise<Buffer | null>;
  /** Optional operator-pinned `sha256:` digest the envelope must match. */
  readonly pinnedDigest?: string;
}

export const emptyReadiness = (): ReleaseReadinessResult => ({
  state: 'empty',
  message: 'no admitted set',
  releaseAuthority: RELEASE_AUTHORITY_STATE,
  manifest: null,
  members: [],
  error: null,
});

export function errorReadiness(
  reason: ReleaseReadinessReason,
  findings: readonly { reason: ReleaseReadinessReason; subject: string }[] = [],
): ReleaseReadinessResult {
  const rows = (findings.length ? findings : [{ reason, subject: 'manifest' }])
    .slice(0, MAX_ERROR_FINDINGS)
    .map((f) => ({
      reason: f.reason,
      code: readinessCode(f.reason),
      subject: f.subject,
    }));
  return {
    state: 'error',
    message: 'release manifest refused',
    releaseAuthority: RELEASE_AUTHORITY_STATE,
    manifest: null,
    members: [],
    error: { reason, code: readinessCode(reason), findings: rows },
  };
}

// ------------------------------------------------------------ value safety

const SAFE_STRING = /^[A-Za-z0-9 ._:/@+=-]{1,256}$/;
const UNSAFE_PATTERNS: readonly RegExp[] = [
  /[a-z][a-z0-9+.-]*:\/\/[^/\s]*@/i, // URL with userinfo (connection string)
  /\b(postgres(ql)?|mysql|mongodb(\+srv)?|redis|amqps?):\/\//i,
  /(password|passwd|secret|token|api[_-]?key|private[_-]?key|service[_-]?role)/i,
  /\beyJ[A-Za-z0-9_-]{8,}/, // JWT
  /\b(sk|rk|pk)_(live|test)_/i,
  /\bsb_(secret|publishable)_/i,
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i, // tenant-shaped id
];

export function isSafeReadinessValue(value: string): boolean {
  return SAFE_STRING.test(value) && !UNSAFE_PATTERNS.some((p) => p.test(value));
}

/** First unsafe string location (a structural path, never the value). */
function findUnsafe(value: unknown, path: string): string | null {
  if (typeof value === 'string')
    return isSafeReadinessValue(value) ? null : path;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findUnsafe(value[i], `${path}[${i}]`);
      if (hit) return hit;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(k)) return `${path}.<key>`;
      const hit = findUnsafe(v, `${path}.${k}`);
      if (hit) return hit;
    }
  }
  return null;
}

// ------------------------------------------------------------- shape parse

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v !== '';
const KINDS = new Set<string>(REQUIRED_MEMBER_KINDS);

function isMemberShape(m: unknown): m is ManifestMember {
  if (!isObj(m) || !isStr(m.kind) || !KINDS.has(m.kind)) return false;
  if ('naReceipt' in m) return isStr(m.naReceipt);
  const p = m.provenance;
  const c = m.compatibility;
  return (
    isStr(m.name) &&
    isStr(m.mediaType) &&
    isStr(m.digest) &&
    isStr(m.environment) &&
    isObj(p) &&
    isStr(p.sourceTreeHash) &&
    isStr(p.builder) &&
    isStr(p.receiptRef) &&
    isObj(c) &&
    isStr(c.min) &&
    isStr(c.max)
  );
}

function isManifestShape(m: unknown): m is ReleaseArtifactManifest {
  return (
    isObj(m) &&
    isStr(m.environment) &&
    isStr(m.treeHash) &&
    isStr(m.catalogueDigest) &&
    Array.isArray(m.members) &&
    m.members.every(isMemberShape)
  );
}

function toRow(m: ManifestMember): ReleaseReadinessMemberRow {
  if (isAbsentMember(m)) {
    return {
      kind: m.kind,
      name: null,
      mediaType: null,
      digest: null,
      provenance: null,
      compatibility: null,
      environment: null,
      status: 'not_applicable',
      naReceipt: m.naReceipt,
    };
  }
  return {
    kind: m.kind,
    name: m.name,
    mediaType: m.mediaType,
    digest: m.digest,
    provenance: {
      sourceTreeHash: m.provenance.sourceTreeHash,
      builder: m.provenance.builder,
      receiptRef: m.provenance.receiptRef,
    },
    compatibility: { min: m.compatibility.min, max: m.compatibility.max },
    environment: m.environment,
    status: 'declared',
    naReceipt: null,
  };
}

/**
 * Pure evaluation of manifest bytes. Envelope:
 * `{ schema, manifestDigest: "sha256:...", manifest: {...}, signature? }`.
 */
export function evaluateReleaseManifestBytes(
  bytes: Buffer | null,
  pinnedDigest?: string,
): ReleaseReadinessResult {
  if (bytes === null) return emptyReadiness();
  if (bytes.length > MAX_MANIFEST_BYTES)
    return errorReadiness('manifest_too_large');
  let envelope: unknown;
  try {
    envelope = JSON.parse(bytes.toString('utf8'));
  } catch {
    return errorReadiness('manifest_malformed');
  }
  if (
    !isObj(envelope) ||
    envelope.schema !== RELEASE_MANIFEST_SCHEMA ||
    !isObj(envelope.manifest)
  ) {
    return errorReadiness('manifest_malformed');
  }
  const unsafe = findUnsafe(envelope.manifest, 'manifest');
  if (unsafe) {
    return errorReadiness('manifest_unsafe_value', [
      { reason: 'manifest_unsafe_value', subject: unsafe },
    ]);
  }
  const raw = envelope.manifest;
  if (!isManifestShape(raw)) return errorReadiness('manifest_malformed');
  if (raw.members.length > MAX_MANIFEST_MEMBERS) {
    return errorReadiness('manifest_too_large');
  }
  const declared = envelope.manifestDigest;
  const actual = manifestDigest(raw);
  const digestFindings: SurfaceContractFinding[] = [];
  if (!isContentDigest(declared)) {
    digestFindings.push({
      reason: 'artifact_identity_missing',
      subject: 'manifest_digest',
    });
  } else if (declared !== actual) {
    digestFindings.push({
      reason: 'artifact_member_substituted',
      subject: 'manifest_digest',
    });
  }
  if (pinnedDigest !== undefined && pinnedDigest !== actual) {
    digestFindings.push({
      reason: 'artifact_member_substituted',
      subject: 'pinned_digest',
    });
  }
  const findings = [...digestFindings, ...validateManifest(raw)];
  if (findings.length > 0) return errorReadiness(findings[0].reason, findings);
  return {
    state: 'ready',
    message: 'manifest verified (read only; not admitted)',
    releaseAuthority: RELEASE_AUTHORITY_STATE,
    manifest: {
      environment: raw.environment,
      treeHash: raw.treeHash,
      catalogueDigest: raw.catalogueDigest,
      manifestDigest: actual,
      signatureState: 'unverified',
      admission: 'not_admitted',
    },
    members: raw.members.map(toRow),
    error: null,
  };
}

/** Reads the configured file; a missing configuration or file is `null`. */
export function fileManifestSource(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ReleaseManifestSource | 'path_invalid' {
  const path = env[RELEASE_MANIFEST_PATH_ENV];
  const pin = env[RELEASE_MANIFEST_PIN_ENV];
  const pinnedDigest = pin && pin.trim() !== '' ? pin.trim() : undefined;
  if (!path || path.trim() === '') {
    return { readBytes: () => Promise.resolve(null), pinnedDigest };
  }
  if (!isAbsolute(path) || !path.endsWith('.json') || path.includes('\0')) {
    return 'path_invalid';
  }
  return {
    pinnedDigest,
    async readBytes() {
      try {
        const st = await fs.stat(path);
        if (!st.isFile()) throw new Error('manifest path is not a file');
        if (st.size > MAX_MANIFEST_BYTES)
          return Buffer.alloc(MAX_MANIFEST_BYTES + 1);
        return await fs.readFile(path);
      } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') return null;
        throw error;
      }
    },
  };
}

export async function loadReleaseReadiness(
  source: ReleaseManifestSource | 'path_invalid',
): Promise<ReleaseReadinessResult> {
  if (source === 'path_invalid') return errorReadiness('manifest_path_invalid');
  let bytes: Buffer | null;
  try {
    bytes = await source.readBytes();
  } catch {
    // INV-TRUTH-001: an unreadable file is an error, never "no admitted set".
    return errorReadiness('manifest_unreadable');
  }
  return evaluateReleaseManifestBytes(bytes, source.pinnedDigest);
}

/** Non-secret release identity for GET /platform/system/health. */
export interface ReleaseHealthIdentity {
  readonly artifactTreeHash: string | null;
  readonly catalogueDigest: string | null;
  readonly manifestDigest: string | null;
  readonly readiness: ReleaseReadinessResult['state'];
  readonly releaseAuthority: ReleaseAuthorityState;
}

export function toHealthIdentity(
  r: ReleaseReadinessResult,
): ReleaseHealthIdentity {
  return {
    artifactTreeHash: r.manifest?.treeHash ?? null,
    catalogueDigest: r.manifest?.catalogueDigest ?? null,
    manifestDigest: r.manifest?.manifestDigest ?? null,
    readiness: r.state,
    releaseAuthority: RELEASE_AUTHORITY_STATE,
  };
}

/** Injectable reader; the source is resolved per call from configuration. */
@Injectable()
export class PlatformReleaseReadinessReader {
  read(): Promise<ReleaseReadinessResult> {
    return loadReleaseReadiness(fileManifestSource(process.env));
  }

  async healthIdentity(): Promise<ReleaseHealthIdentity> {
    return toHealthIdentity(await this.read());
  }
}
