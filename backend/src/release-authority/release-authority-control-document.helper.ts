/**
 * ADR-007 D-CP-7 / D-CP-8: strict parsing and signature verification of the
 * two control documents. Pure; reads no private key material and no database.
 * The server records time; neither document carries an effective time.
 */
import { parseEnvelope, quorumFindings } from './manifest-admission.helper';
import {
  canonicalJson,
  isDigest,
  isIdentifier,
  isPlainObject,
  sha256Digest,
} from './release-authority-canonical.helper';
import type { BootPolicy } from './release-authority.types';

export const KEY_REVOCATION_SCHEMA = 'brightpath.release-key-revocation.v1';
export const COHORT_CHANGE_SCHEMA = 'brightpath.release-cohort-change.v1';
const REVOCATION_KEYS = [
  'schema',
  'revoked_key_id',
  'reason',
  'target_key',
  'expected_fence',
  'idempotency_key',
] as const;
const COHORT_KEYS = [
  'schema',
  'target_key',
  'cohort_id',
  'expected_revision',
  'new_revision',
  'membership_digest',
] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Largest membership one revision may name; larger documents are refused. */
export const COHORT_MEMBERSHIP_CEILING = 1000;

export interface KeyRevocationBody {
  revoked_key_id: string;
  reason: 'COMPROMISED' | 'RETIRED';
  target_key: string;
  expected_fence: number;
  idempotency_key: string;
}
export interface CohortChangeBody {
  target_key: string;
  cohort_id: string;
  expected_revision: number;
  new_revision: number;
  membership_digest: string;
}
export interface CohortMember {
  tenant_id: string;
  school_id: string | null;
}
/** `raw` is the exact signed body; signatures are verified over it, never over a re-built copy. */
type Parsed<B> =
  | { ok: true; body: B; raw: Record<string, unknown>; signatures: unknown[] }
  | { ok: false; findings: string[] };
const count = (v: unknown, min: number) =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min;

export function parseKeyRevocation(
  bytes: string,
  targetKey: string,
): Parsed<KeyRevocationBody> {
  const env = parseEnvelope(bytes, REVOCATION_KEYS, KEY_REVOCATION_SCHEMA);
  if (!env.ok) return env;
  const {
    revoked_key_id,
    reason,
    target_key,
    expected_fence,
    idempotency_key,
  } = env.body;
  const f: string[] = [];
  if (!isIdentifier(revoked_key_id)) f.push('REVOKED_KEY_INVALID');
  if (reason !== 'COMPROMISED' && reason !== 'RETIRED')
    f.push('REASON_INVALID');
  if (target_key !== targetKey) f.push('TARGET_NOT_BOUND');
  if (typeof expected_fence !== 'number' || !count(expected_fence, 0))
    f.push('EXPECTED_FENCE_INVALID');
  if (!isIdentifier(idempotency_key)) f.push('IDEMPOTENCY_KEY_INVALID');
  if (
    f.length > 0 ||
    !isIdentifier(revoked_key_id) ||
    (reason !== 'COMPROMISED' && reason !== 'RETIRED') ||
    typeof expected_fence !== 'number' ||
    !isIdentifier(idempotency_key)
  )
    return { ok: false, findings: f };
  return {
    ok: true,
    body: {
      revoked_key_id,
      reason,
      target_key: targetKey,
      expected_fence,
      idempotency_key,
    },
    raw: env.body,
    signatures: env.signatures,
  };
}

export function parseCohortChange(
  bytes: string,
  membership: string,
  targetKey: string,
): Parsed<CohortChangeBody> & { members?: CohortMember[] } {
  const env = parseEnvelope(bytes, COHORT_KEYS, COHORT_CHANGE_SCHEMA);
  if (!env.ok) return env;
  const {
    target_key,
    cohort_id,
    expected_revision,
    new_revision,
    membership_digest,
  } = env.body;
  const f: string[] = [];
  if (target_key !== targetKey) f.push('TARGET_NOT_BOUND');
  if (!isIdentifier(cohort_id)) f.push('COHORT_ID_INVALID');
  const revisions =
    typeof expected_revision === 'number' &&
    typeof new_revision === 'number' &&
    count(expected_revision, 0) &&
    count(new_revision, 1);
  if (!revisions) f.push('REVISION_INVALID');
  else if (new_revision !== expected_revision + 1) f.push('REVISION_NOT_NEXT');
  if (
    !isDigest(membership_digest) ||
    sha256Digest(membership) !== membership_digest
  )
    f.push('MEMBERSHIP_DIGEST_MISMATCH');
  const members = parseMembership(membership);
  if (!members) f.push('MEMBERSHIP_INVALID');
  if (
    f.length > 0 ||
    !members ||
    !isIdentifier(cohort_id) ||
    !isDigest(membership_digest) ||
    typeof expected_revision !== 'number' ||
    typeof new_revision !== 'number'
  )
    return { ok: false, findings: f };
  return {
    ok: true,
    body: {
      target_key: targetKey,
      cohort_id,
      expected_revision,
      new_revision,
      membership_digest,
    },
    raw: env.body,
    signatures: env.signatures,
    members,
  };
}

/** Canonical, strictly ordered, duplicate-free list of exact (tenant, school) scopes. */
function parseMembership(bytes: string): CohortMember[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytes);
  } catch {
    return null;
  }
  if (
    !Array.isArray(parsed) ||
    parsed.length > COHORT_MEMBERSHIP_CEILING ||
    canonicalJson(parsed) !== bytes
  )
    return null;
  const members: CohortMember[] = [];
  const list: unknown[] = parsed;
  for (const m of list) {
    if (
      !isPlainObject(m) ||
      Object.keys(m).sort().join() !== 'school_id,tenant_id'
    )
      return null;
    const { tenant_id, school_id } = m;
    if (
      typeof tenant_id !== 'string' ||
      !UUID.test(tenant_id) ||
      (school_id !== null &&
        (typeof school_id !== 'string' || !UUID.test(school_id)))
    )
      return null;
    members.push({ tenant_id, school_id });
  }
  for (let i = 1; i < members.length; i += 1)
    if (scopeKey(members[i - 1]) >= scopeKey(members[i])) return null;
  return members;
}

export const scopeKey = (m: CohortMember) =>
  `${m.tenant_id}|${m.school_id ?? '*'}`;

/**
 * D-CP-4: ROOT accepts only installed RECOVERY_ROOT keys; ONLINE_OWNER accepts
 * any OWNER_APPROVER key. Keys revoked at runtime for the target never count.
 */
export function verifyControlSignature(
  schema: string,
  raw: Record<string, unknown>,
  signatures: unknown[],
  policy: BootPolicy,
  revoked: ReadonlySet<string>,
  signerClass: 'ROOT' | 'ONLINE_OWNER',
): { ok: true; signers: string[] } | { ok: false; findings: string[] } {
  const keys = policy.keys.filter(
    (k) =>
      !revoked.has(k.key_id) &&
      (signerClass === 'ONLINE_OWNER' || k.roles.includes('RECOVERY_ROOT')),
  );
  const q = quorumFindings('APPROVE_WIDENING', schema, raw, signatures, {
    ...policy,
    keys,
  });
  return q.findings.length > 0
    ? { ok: false, findings: q.findings }
    : { ok: true, signers: q.signers };
}

/** D-CP-2 replay key, bound to the operation, target, revision and document digest. */
export function cohortChangeIdempotencyKey(
  targetKey: string,
  cohortId: string,
  revision: number,
  documentDigest: string,
): string {
  return sha256Digest(
    canonicalJson({
      catalogue_operation_id: 'control-plane:release-authority.change-cohort',
      targetKey,
      cohortId,
      revision,
      documentDigest,
    }),
  );
}

/** Server-derived audit identity for one dependent activation of a revocation. */
export function revocationIntent(
  kind: 'intent' | 'idempotency',
  idempotencyKey: string,
  manifestDigest: string,
): string {
  return sha256Digest(
    canonicalJson({
      catalogue_operation_id: 'control-plane:release-authority.revoke-key',
      kind,
      idempotencyKey,
      manifestDigest,
    }),
  );
}

/** A concurrent writer moved a row this transaction read: roll back, write nothing. */
export class ControlWriteRace extends Error {
  constructor() {
    super('CAS_CONFLICT');
  }
}
