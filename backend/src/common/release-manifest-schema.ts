import { createHash, createPublicKey } from 'crypto';

// Strict, dependency-free schema for the release manifest envelope and the
// pinned key registry (BP-RELEASE-TRUST-001, ADR-007 section 4). Unknown
// fields, unknown versions and self-supplied key material are rejected.

export const RELEASE_MANIFEST_SCHEMA_VERSION = '1';
export const RELEASE_SIGNATURE_ALGORITHM = 'Ed25519';

export interface ReleaseManifestBody {
  schema_version: typeof RELEASE_MANIFEST_SCHEMA_VERSION;
  manifest_id: string;
  sequence: number;
  predecessor_digest: string | null;
  environment: string;
  not_before: string;
  not_after: string;
  artifact_set_digest: string;
  catalogue_digest: string;
  operations: string[];
}

export interface ReleaseManifestSignature {
  key_id: string;
  algorithm: typeof RELEASE_SIGNATURE_ALGORITHM;
  signature: string;
}

export interface ReleaseManifestEnvelope extends ReleaseManifestBody {
  signatures: ReleaseManifestSignature[];
}

export interface ReleaseKeyEntry {
  key_id: string;
  algorithm: typeof RELEASE_SIGNATURE_ALGORITHM;
  /** Base64 of the DER SubjectPublicKeyInfo of an Ed25519 public key. */
  public_key: string;
  roles: string[];
  status: 'active' | 'revoked';
  not_before: string;
  not_after: string;
}

export interface ReleaseKeyRegistry {
  schema_version: typeof RELEASE_MANIFEST_SCHEMA_VERSION;
  quorum: { role: string; required: number };
  keys: ReleaseKeyEntry[];
}

export type SchemaResult<T> =
  { ok: true; value: T } | { ok: false; reason: string };

type Obj = Record<string, unknown>;

const BODY_KEYS = [
  'schema_version',
  'manifest_id',
  'sequence',
  'predecessor_digest',
  'environment',
  'not_before',
  'not_after',
  'artifact_set_digest',
  'catalogue_digest',
  'operations',
] as const;
const ENVELOPE_KEYS = [...BODY_KEYS, 'signatures'] as const;
const SIGNATURE_KEYS = ['key_id', 'algorithm', 'signature'] as const;
const REGISTRY_KEYS = ['schema_version', 'quorum', 'keys'] as const;
const QUORUM_KEYS = ['role', 'required'] as const;
const KEY_ENTRY_KEYS = [
  'key_id',
  'algorithm',
  'public_key',
  'roles',
  'status',
  'not_before',
  'not_after',
] as const;

const DIGEST_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[A-Za-z0-9._-]{1,128}$/;
const ENVIRONMENT_RE = /^[a-z][a-z0-9-]{0,31}$/;
const OPERATION_RE = /^[A-Za-z0-9._:-]{1,128}$/;
const ROLE_RE = /^[a-z][a-z0-9-]{0,63}$/;
const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const ED25519_SIGNATURE_RE = /^[A-Za-z0-9+/]{86}==$/;

export function isPlainObject(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Returns a field-name-only reason when keys are missing or unknown. */
function keyShapeError(
  obj: Obj,
  allowed: readonly string[],
  label: string,
): string | null {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) return `${label}: unknown field ${key}`;
  }
  for (const key of allowed) {
    if (!(key in obj)) return `${label}: missing field ${key}`;
  }
  return null;
}

function isDigest(value: unknown): value is string {
  return typeof value === 'string' && DIGEST_RE.test(value);
}

function isTimestamp(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    TIMESTAMP_RE.test(value) &&
    !Number.isNaN(Date.parse(value))
  );
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value))
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  const record = value as Obj;
  const members = Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  return `{${members.join(',')}}`;
}

export function sha256Hex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Signed bytes of a manifest body: canonical JSON with no signatures member. */
export function releaseManifestSigningBytes(body: ReleaseManifestBody): Buffer {
  return Buffer.from(canonicalJson(body), 'utf8');
}

function parseSignature(raw: unknown): SchemaResult<ReleaseManifestSignature> {
  if (!isPlainObject(raw))
    return { ok: false, reason: 'signature: not an object' };
  const shape = keyShapeError(raw, SIGNATURE_KEYS, 'signature');
  if (shape) return { ok: false, reason: shape };
  if (typeof raw.key_id !== 'string' || !ID_RE.test(raw.key_id)) {
    return { ok: false, reason: 'signature: key_id' };
  }
  if (raw.algorithm !== RELEASE_SIGNATURE_ALGORITHM) {
    return { ok: false, reason: 'signature: algorithm' };
  }
  if (
    typeof raw.signature !== 'string' ||
    !ED25519_SIGNATURE_RE.test(raw.signature)
  ) {
    return { ok: false, reason: 'signature: encoding' };
  }
  return {
    ok: true,
    value: {
      key_id: raw.key_id,
      algorithm: RELEASE_SIGNATURE_ALGORITHM,
      signature: raw.signature,
    },
  };
}

export function parseReleaseManifest(
  raw: unknown,
): SchemaResult<ReleaseManifestEnvelope> {
  if (!isPlainObject(raw))
    return { ok: false, reason: 'manifest: not an object' };
  const shape = keyShapeError(raw, ENVELOPE_KEYS, 'manifest');
  if (shape) return { ok: false, reason: shape };
  if (raw.schema_version !== RELEASE_MANIFEST_SCHEMA_VERSION) {
    return { ok: false, reason: 'manifest: schema_version' };
  }
  if (typeof raw.manifest_id !== 'string' || !ID_RE.test(raw.manifest_id)) {
    return { ok: false, reason: 'manifest: manifest_id' };
  }
  if (
    typeof raw.sequence !== 'number' ||
    !Number.isSafeInteger(raw.sequence) ||
    raw.sequence < 1
  ) {
    return { ok: false, reason: 'manifest: sequence' };
  }
  if (raw.predecessor_digest !== null && !isDigest(raw.predecessor_digest)) {
    return { ok: false, reason: 'manifest: predecessor_digest' };
  }
  if (
    typeof raw.environment !== 'string' ||
    !ENVIRONMENT_RE.test(raw.environment)
  ) {
    return { ok: false, reason: 'manifest: environment' };
  }
  if (!isTimestamp(raw.not_before) || !isTimestamp(raw.not_after)) {
    return { ok: false, reason: 'manifest: window timestamps' };
  }
  if (Date.parse(raw.not_after) <= Date.parse(raw.not_before)) {
    return { ok: false, reason: 'manifest: window order' };
  }
  if (!isDigest(raw.artifact_set_digest) || !isDigest(raw.catalogue_digest)) {
    return { ok: false, reason: 'manifest: digests' };
  }
  if (
    !Array.isArray(raw.operations) ||
    raw.operations.length < 1 ||
    raw.operations.length > 1000
  ) {
    return { ok: false, reason: 'manifest: operations' };
  }
  const operations: string[] = [];
  for (const op of raw.operations) {
    if (typeof op !== 'string' || !OPERATION_RE.test(op)) {
      return { ok: false, reason: 'manifest: operation id' };
    }
    operations.push(op);
  }
  if (
    !Array.isArray(raw.signatures) ||
    raw.signatures.length < 1 ||
    raw.signatures.length > 32
  ) {
    return { ok: false, reason: 'manifest: signatures' };
  }
  const signatures: ReleaseManifestSignature[] = [];
  for (const item of raw.signatures) {
    const parsed = parseSignature(item);
    if (!parsed.ok) return parsed;
    signatures.push(parsed.value);
  }
  return {
    ok: true,
    value: {
      schema_version: RELEASE_MANIFEST_SCHEMA_VERSION,
      manifest_id: raw.manifest_id,
      sequence: raw.sequence,
      predecessor_digest: raw.predecessor_digest,
      environment: raw.environment,
      not_before: raw.not_before,
      not_after: raw.not_after,
      artifact_set_digest: raw.artifact_set_digest,
      catalogue_digest: raw.catalogue_digest,
      operations,
      signatures,
    },
  };
}

function isEd25519SpkiBase64(value: string): boolean {
  try {
    const key = createPublicKey({
      key: Buffer.from(value, 'base64'),
      format: 'der',
      type: 'spki',
    });
    return key.asymmetricKeyType === 'ed25519';
  } catch {
    return false;
  }
}

function parseKeyEntry(raw: unknown): SchemaResult<ReleaseKeyEntry> {
  if (!isPlainObject(raw)) return { ok: false, reason: 'key: not an object' };
  const shape = keyShapeError(raw, KEY_ENTRY_KEYS, 'key');
  if (shape) return { ok: false, reason: shape };
  if (typeof raw.key_id !== 'string' || !ID_RE.test(raw.key_id)) {
    return { ok: false, reason: 'key: key_id' };
  }
  if (raw.algorithm !== RELEASE_SIGNATURE_ALGORITHM)
    return { ok: false, reason: 'key: algorithm' };
  if (
    typeof raw.public_key !== 'string' ||
    !isEd25519SpkiBase64(raw.public_key)
  ) {
    return { ok: false, reason: 'key: public_key is not an Ed25519 SPKI' };
  }
  if (
    !Array.isArray(raw.roles) ||
    raw.roles.length < 1 ||
    raw.roles.length > 8
  ) {
    return { ok: false, reason: 'key: roles' };
  }
  if (
    !raw.roles.every((role) => typeof role === 'string' && ROLE_RE.test(role))
  ) {
    return { ok: false, reason: 'key: role id' };
  }
  if (raw.status !== 'active' && raw.status !== 'revoked')
    return { ok: false, reason: 'key: status' };
  if (!isTimestamp(raw.not_before) || !isTimestamp(raw.not_after)) {
    return { ok: false, reason: 'key: validity timestamps' };
  }
  if (Date.parse(raw.not_after) <= Date.parse(raw.not_before)) {
    return { ok: false, reason: 'key: validity order' };
  }
  return {
    ok: true,
    value: {
      key_id: raw.key_id,
      algorithm: RELEASE_SIGNATURE_ALGORITHM,
      public_key: raw.public_key,
      roles: [...raw.roles] as string[],
      status: raw.status,
      not_before: raw.not_before,
      not_after: raw.not_after,
    },
  };
}

export function parseKeyRegistry(
  raw: unknown,
): SchemaResult<ReleaseKeyRegistry> {
  if (!isPlainObject(raw))
    return { ok: false, reason: 'registry: not an object' };
  const shape = keyShapeError(raw, REGISTRY_KEYS, 'registry');
  if (shape) return { ok: false, reason: shape };
  if (raw.schema_version !== RELEASE_MANIFEST_SCHEMA_VERSION) {
    return { ok: false, reason: 'registry: schema_version' };
  }
  if (!isPlainObject(raw.quorum))
    return { ok: false, reason: 'registry: quorum' };
  const quorumShape = keyShapeError(raw.quorum, QUORUM_KEYS, 'quorum');
  if (quorumShape) return { ok: false, reason: quorumShape };
  const quorum = raw.quorum;
  if (typeof quorum.role !== 'string' || !ROLE_RE.test(quorum.role)) {
    return { ok: false, reason: 'quorum: role' };
  }
  if (
    typeof quorum.required !== 'number' ||
    !Number.isSafeInteger(quorum.required) ||
    quorum.required < 1
  ) {
    return { ok: false, reason: 'quorum: required' };
  }
  if (
    !Array.isArray(raw.keys) ||
    raw.keys.length < 1 ||
    raw.keys.length > 256
  ) {
    return { ok: false, reason: 'registry: keys' };
  }
  const keys: ReleaseKeyEntry[] = [];
  const ids = new Set<string>();
  for (const item of raw.keys) {
    const parsed = parseKeyEntry(item);
    if (!parsed.ok) return parsed;
    if (ids.has(parsed.value.key_id))
      return { ok: false, reason: 'registry: duplicate key_id' };
    ids.add(parsed.value.key_id);
    keys.push(parsed.value);
  }
  return {
    ok: true,
    value: {
      schema_version: RELEASE_MANIFEST_SCHEMA_VERSION,
      quorum: { role: quorum.role, required: quorum.required },
      keys,
    },
  };
}
