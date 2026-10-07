import { type KeyObject, generateKeyPairSync, sign } from 'node:crypto';
import { canonicalJson } from '../../src/release-authority/canonical-json';
import { operationCatalogue } from '../../src/release-authority/operation-catalogue';
import type {
  OperationClassification,
  ProfileScopeKind,
} from '../../src/release-authority/operation-classifications';
import {
  type DeploymentIdentity,
  MANIFEST_SIGNATURE_DOMAIN,
  PROFILE_MANIFEST_SCHEMA,
} from '../../src/release-authority/profile-manifest';
import type { OperationContract } from '../../src/release-authority/registry/operation-contracts';
import {
  BOOT_POLICY_SCHEMA,
  type SignerRole,
  type VerifiedBootPolicy,
  sha256Digest,
  verifyBootPolicy,
} from '../../src/release-authority/release-trust';

/**
 * Isolated release-authority test identities (BP-RELEASE-MANIFEST-001). Every
 * key pair is generated in memory per test run; no private key is ever
 * committed, and these identities can never appear in a production boot
 * policy because that source is fixed to NO_TRUST_ROOT.
 */
export interface FixtureKey {
  readonly keyId: string;
  readonly roles: SignerRole[];
  readonly privateKey: KeyObject;
  readonly publicKeyBase64: string;
  readonly notBefore?: string;
  readonly notAfter?: string;
  readonly revoked?: boolean;
}

export function fixtureKey(
  keyId: string,
  roles: SignerRole[] = ['release-approver'],
  extra: Partial<Pick<FixtureKey, 'notBefore' | 'notAfter' | 'revoked'>> = {},
): FixtureKey {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const der = publicKey.export({ format: 'der', type: 'spki' });
  return {
    keyId,
    roles,
    privateKey,
    publicKeyBase64: der.subarray(der.length - 32).toString('base64'),
    ...extra,
  };
}

export const FIXTURE_DEPLOYMENT: DeploymentIdentity = {
  vercelEnv: 'production',
  projectId: 'prj_fixture',
  commitSha: 'a'.repeat(40),
};
export const FIXTURE_NOW = new Date('2026-12-01T12:00:00.000Z');
export const PUBLIC_OPERATION = 'http.AppVersionController.versionCheck';
export const TENANT_OPERATION = 'http.HealthController.getDatabaseHealth';
export const SECOND_TENANT_OPERATION =
  'http.HealthController.getDatabaseConnectivity';
export const PROBE_OPERATION = 'http.HealthController.getHealth';

export function bootPolicyDocument(
  keys: FixtureKey[],
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    schema: BOOT_POLICY_SCHEMA,
    policy_id: 'fixture-policy',
    environments: [{ vercel_env: 'production', project_id: 'prj_fixture' }],
    accepted_manifest_schemas: [PROFILE_MANIFEST_SCHEMA],
    keys: keys.map((key) => ({
      key_id: key.keyId,
      algorithm: 'ed25519',
      public_key: key.publicKeyBase64,
      roles: key.roles,
      not_before: key.notBefore ?? '2026-01-01T00:00:00.000Z',
      not_after: key.notAfter ?? '2027-12-31T00:00:00.000Z',
      revoked: key.revoked ?? false,
    })),
    quorum: { ADMIT_PROFILE: { role: 'release-approver', threshold: 1 } },
    control_plane_operations: [
      'http.HealthController.getDetailedHealth',
      PROBE_OPERATION,
    ],
    ...overrides,
  };
}

export function encodeCanonical(document: unknown): {
  bytes: Buffer;
  digest: string;
} {
  const bytes = Buffer.from(canonicalJson(document), 'utf8');
  return { bytes, digest: sha256Digest(bytes) };
}

export function verifiedPolicy(
  keys: FixtureKey[],
  overrides: Record<string, unknown> = {},
): VerifiedBootPolicy {
  const { bytes, digest } = encodeCanonical(
    bootPolicyDocument(keys, overrides),
  );
  const state = verifyBootPolicy(bytes, digest, operationCatalogue());
  if (state.state !== 'VERIFIED') {
    throw new Error(`fixture boot policy rejected: ${JSON.stringify(state)}`);
  }
  return state.policy;
}

export function fixtureClassifications(
  operations: string[],
  scope: ProfileScopeKind = 'TENANT',
  reviewReceipt: string | null = 'receipt:lb06-fixture-0001',
): Record<string, OperationClassification> {
  return Object.fromEntries(
    operations.map((operation) => [
      operation,
      {
        scope,
        requirements: ['BP-RELEASE-AC-001'],
        acceptance: ['BP-RELEASE-AC-001'],
        dataClass: 'TENANT_OPERATIONAL',
        dependencies: [],
        reviewReceipt,
      },
    ]),
  );
}

export function fixtureContracts(
  operations: string[],
  reviewReceipt: string | null = 'receipt:api-fixture-0001',
): Record<string, OperationContract> {
  return Object.fromEntries(
    operations.map((operation) => [
      operation,
      {
        effect: { kind: 'NONE' },
        intentId: 'NOT_APPLICABLE',
        idempotencyKey: 'NOT_APPLICABLE',
        effectId: 'NOT_APPLICABLE',
        errorCodes: ['RELEASE_AUTHORITY_UNAVAILABLE'],
        reviewReceipt,
      },
    ]),
  );
}

export function manifestDocument(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    schema: PROFILE_MANIFEST_SCHEMA,
    manifest_id: 'first-school-fixture',
    sequence: 1,
    predecessor_digest: null,
    effective_from: '2026-11-01T00:00:00.000Z',
    expires_at: '2027-03-01T00:00:00.000Z',
    deployment: {
      vercel_env: FIXTURE_DEPLOYMENT.vercelEnv,
      project_id: FIXTURE_DEPLOYMENT.projectId,
      commit_sha: FIXTURE_DEPLOYMENT.commitSha,
      catalogue_digest: operationCatalogue().digest,
    },
    selector: { kind: 'COHORT_FREE' },
    enabled_operations: [PUBLIC_OPERATION, TENANT_OPERATION].sort(),
    ...overrides,
  };
}

/** Sign exact manifest bytes (canonical by default) under the domain prefix. */
export function signManifest(
  document: unknown,
  signers: FixtureKey[],
  options: { bytes?: Buffer; role?: string } = {},
): { manifest: string; signatures: Record<string, string>[] } {
  const bytes = options.bytes ?? encodeCanonical(document).bytes;
  return {
    manifest: bytes.toString('base64'),
    signatures: signers.map((key) => ({
      key_id: key.keyId,
      role: options.role ?? 'release-approver',
      signature: sign(
        null,
        Buffer.concat([MANIFEST_SIGNATURE_DOMAIN, bytes]),
        key.privateKey,
      ).toString('base64'),
    })),
  };
}
