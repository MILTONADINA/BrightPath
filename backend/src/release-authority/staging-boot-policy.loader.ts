import { createHash, createPublicKey, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  GLOBAL_CRITERIA,
  IDENTITY_REQUIREMENT_IDS,
  SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  immutableSet,
  type CellOverrides,
  type IdentityRequirementId,
} from '../identity/identity-requirement-gate';
import {
  EMPTY_FINANCE_RELEASE_ADMISSION,
  buildFinanceReleaseAdmission,
  type FinanceCollectionReleaseAdmission,
} from '../finance-collection/applicability/finance-collection-release-admission.helper';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import {
  buildProjectionAdmission,
  EMPTY_PROJECTION_ADMISSION,
} from './staging-projection-admission.helper';
import {
  EMPTY_IDENTITY_CAPABILITY_GRANTS,
  STAGING_IDENTITY_CAPABILITY_GRANTS,
  type IdentityCapabilityGrants,
} from './staging-identity-grants.helper';

export interface ReleaseAdmissionSet {
  admitted: ReadonlySet<IdentityRequirementId>;
  cellOverrides: CellOverrides;
  /** E9: the closed list-A register-backed finance rows this manifest admits. */
  finance: FinanceCollectionReleaseAdmission;
  /** ADR-007 2a: school capabilities named for the navigation projection only. */
  projection: ReadonlySet<RoleCapability>;
  /** Staging-only identity capability grants (Q-09); empty outside staging. */
  identityGrants?: IdentityCapabilityGrants;
}
export const EMPTY_RELEASE_ADMISSION: ReleaseAdmissionSet = Object.freeze({
  admitted: SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  cellOverrides: Object.freeze({}),
  finance: EMPTY_FINANCE_RELEASE_ADMISSION,
  projection: EMPTY_PROJECTION_ADMISSION,
  identityGrants: EMPTY_IDENTITY_CAPABILITY_GRANTS,
});

/** Sorted object keys, preserved array order, no insignificant whitespace. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonicalJson(Reflect.get(value, key))}`,
      )
      .join(',')}}`;
  }
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error('Invalid canonical JSON');
  return encoded;
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error();
  return value as Record<string, unknown>;
}
function fields(value: Record<string, unknown>, expected: string[]): void {
  const keys = Object.keys(value);
  if (
    keys.length !== expected.length ||
    !expected.every((key) => keys.includes(key))
  )
    throw new Error();
}
function text(value: unknown): string {
  if (typeof value !== 'string' || !value.length) throw new Error();
  return value;
}
function base64(value: unknown): Buffer {
  const encoded = text(value);
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.toString('base64') !== encoded) throw new Error();
  return bytes;
}
function readAbsolute(value: string | undefined): Buffer {
  if (!value || !isAbsolute(value)) throw new Error();
  return readFileSync(value);
}

/** Nest's singleton factory calls this once during startup, never per request. */
export function resolveStagingReleaseAdmission(
  env: Readonly<Record<string, string | undefined>> = process.env,
  now: number = Date.now(),
): ReleaseAdmissionSet {
  const variables = [
    env.RELEASE_BOOT_POLICY_FILE,
    env.RELEASE_BOOT_POLICY_SHA256,
    env.RELEASE_PROFILE_MANIFEST_FILE,
    env.RELEASE_ENVIRONMENT_ID,
  ];
  const configured = variables.some((value) => value !== undefined);
  if (isReleaseRestrictedRuntime(env)) {
    if (configured)
      throw new Error(
        'Staging release authority refused in restricted runtime',
      );
    return EMPTY_RELEASE_ADMISSION;
  }
  if (!configured) return EMPTY_RELEASE_ADMISSION;
  try {
    const bytes = readAbsolute(env.RELEASE_BOOT_POLICY_FILE);
    const digest = env.RELEASE_BOOT_POLICY_SHA256;
    if (
      !digest ||
      !/^[a-fA-F0-9]{64}$/.test(digest) ||
      createHash('sha256').update(bytes).digest('hex') !== digest.toLowerCase()
    )
      throw new Error();
    const policy = record(JSON.parse(bytes.toString('utf8')));
    fields(policy, ['schema', 'environment_id', 'keys']);
    if (policy.schema !== 'bp.boot-policy.staging.v1') throw new Error();
    const environment = text(policy.environment_id);
    if (environment !== text(env.RELEASE_ENVIRONMENT_ID)) throw new Error();
    if (!Array.isArray(policy.keys) || !policy.keys.length) throw new Error();
    const keys = new Map<string, ReturnType<typeof createPublicKey>>();
    for (const raw of policy.keys) {
      const key = record(raw);
      fields(key, ['kid', 'alg', 'public_key_spki_b64']);
      const kid = text(key.kid);
      if (key.alg !== 'Ed25519' || keys.has(kid)) throw new Error();
      const publicKey = createPublicKey({
        key: base64(key.public_key_spki_b64),
        format: 'der',
        type: 'spki',
      });
      if (publicKey.asymmetricKeyType !== 'ed25519') throw new Error();
      keys.set(kid, publicKey);
    }
    const manifest = record(
      JSON.parse(
        readAbsolute(env.RELEASE_PROFILE_MANIFEST_FILE).toString('utf8'),
      ),
    );
    fields(manifest, ['payload', 'kid', 'signature_b64']);
    const key = keys.get(text(manifest.kid));
    if (
      !key ||
      !verify(
        null,
        Buffer.from(canonicalJson(manifest.payload)),
        key,
        base64(manifest.signature_b64),
      )
    )
      throw new Error();
    const payload = record(manifest.payload);
    fields(payload, [
      'schema',
      'profile_id',
      'environment_id',
      'admitted_requirements',
      'cells',
      'not_after',
    ]);
    const notAfter = Date.parse(text(payload.not_after));
    if (!Number.isFinite(notAfter) || notAfter <= now) throw new Error();
    if (
      payload.schema !== 'bp.profile-manifest.v1' ||
      text(payload.environment_id) !== environment
    )
      throw new Error();
    text(payload.profile_id);
    const requested = payload.admitted_requirements;
    if (
      !Array.isArray(requested) ||
      !requested.every((id) => typeof id === 'string')
    )
      throw new Error();
    const admitted = immutableSet(
      IDENTITY_REQUIREMENT_IDS.filter((id) => requested.includes(id)),
    );
    const cells = record(payload.cells);
    const overrides: CellOverrides = {};
    for (const [id, raw] of Object.entries(cells)) {
      const row = record(raw);
      for (const [criterion, value] of Object.entries(row)) {
        if (
          !(GLOBAL_CRITERIA as readonly string[]).includes(criterion) ||
          (value !== 'APPLIES' && value !== 'PENDING')
        )
          throw new Error();
      }
      if (admitted.has(id as IdentityRequirementId))
        overrides[id as IdentityRequirementId] = Object.freeze(row);
    }
    // E9: a signed staging manifest may also admit finance rows, but only the
    // closed, list-A, register-backed allow-list (feature 19 and feature 18);
    // every other id and cell row it names is dropped there.
    const finance = buildFinanceReleaseAdmission(requested, cells);
    return Object.freeze({
      admitted,
      cellOverrides: Object.freeze(overrides),
      finance,
      projection: buildProjectionAdmission(requested),
      identityGrants: STAGING_IDENTITY_CAPABILITY_GRANTS,
    });
  } catch {
    throw new Error('Invalid staging release authority configuration');
  }
}
