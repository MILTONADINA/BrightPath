/**
 * Test-only ADR-007 fixtures. Throwaway Ed25519 keys are generated in memory
 * at runtime; no private key material is ever written to the repository.
 * Excluded from the production build (tsconfig.build.json: src/** /testing/**).
 */
import { generateKeyPairSync, sign, type KeyObject } from 'crypto';
import { PRE_PRINCIPAL_OPERATION_IDS } from '../../common/release-operation-authentication-class.helper';
import {
  ARTIFACT_MANIFEST_SCHEMA,
  ARTIFACT_MANIFEST_SCHEMA_DIGEST,
  PROFILE_MANIFEST_SCHEMA,
  PROFILE_MANIFEST_SCHEMA_DIGEST,
  manifestDigest,
} from '../manifest-admission.helper';
import {
  BOOT_POLICY_SCHEMA,
  type BootObservation,
} from '../boot-policy-verifier.helper';
import {
  sha256Digest,
  signingPayload,
} from '../release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS,
  RELEASE_AUTHORITY_TCB,
  deploymentTargetKey,
  type ArtifactManifestBody,
  type ArtifactBuildObservation,
  type BootPolicy,
  type DeploymentTarget,
  type ProfileManifestBody,
  type ProfileAdmissionContract,
  type SignerRole,
} from '../release-authority.types';

export interface TestSigner {
  key_id: string;
  privateKey: KeyObject;
  publicKeyB64: string;
}

export function testSigner(key_id: string): TestSigner {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    key_id,
    privateKey,
    publicKeyB64: publicKey
      .export({ format: 'der', type: 'spki' })
      .toString('base64'),
  };
}

export const TEST_TARGET: DeploymentTarget = {
  kind: 'SELF_HOSTED',
  instance_id: 'test-instance-1',
  environment: 'local-test',
};
export const TEST_VERIFIER_DIGEST = sha256Digest('test-verifier-bundle');
export const TEST_TCB_DIGESTS = Object.fromEntries(
  RELEASE_AUTHORITY_TCB.map((c) => [c, sha256Digest(`tcb:${c}`)]),
) as Record<(typeof RELEASE_AUTHORITY_TCB)[number], string>;
export const TEST_OPS = [
  'backend:GET /api/v1/widgets',
  'backend:POST /api/v1/widgets/:id',
  'backend:GET /api/v1/gadgets',
];
/** Sign-in, refresh and logout: the catalogue vocabulary's closed list. */
export const TEST_PRE_PRINCIPAL_OPS: readonly string[] =
  PRE_PRINCIPAL_OPERATION_IDS;
export const TEST_CATALOGUE_IDS = new Set<string>([
  ...TEST_OPS,
  ...TEST_PRE_PRINCIPAL_OPS,
  ...RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS,
]);
export const TEST_CATALOGUE_DIGEST = sha256Digest('test-catalogue');

export function testPolicy(
  signers: { signer: TestSigner; roles: SignerRole[]; revoked?: boolean }[],
  overrides: Partial<BootPolicy> = {},
): BootPolicy {
  return {
    schema: BOOT_POLICY_SCHEMA,
    policy_version: 1,
    verifier_digest: TEST_VERIFIER_DIGEST,
    manifest_schema_digests: {
      artifact: ARTIFACT_MANIFEST_SCHEMA_DIGEST,
      profile: PROFILE_MANIFEST_SCHEMA_DIGEST,
    },
    keys: signers.map(({ signer, roles, revoked }) => ({
      key_id: signer.key_id,
      algorithm: 'ed25519',
      public_key: signer.publicKeyB64,
      roles,
      revoked: revoked ?? false,
    })),
    quorum: {
      ADMIT_ARTIFACT: { role: 'ARTIFACT_SIGNER', threshold: 1 },
      ADMIT_PROFILE: { role: 'PROFILE_SIGNER', threshold: 1 },
      APPROVE_WIDENING: { role: 'OWNER_APPROVER', threshold: 1 },
    },
    key_registry_root: 'test-key-registry-root',
    recovery_root: 'test-recovery-root',
    deployment_targets: [TEST_TARGET],
    max_clock_skew_ms: 5000,
    tcb_components: RELEASE_AUTHORITY_TCB.map((component) => ({
      component,
      digest: TEST_TCB_DIGESTS[component],
    })),
    control_plane_operations: [...RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS],
    ...overrides,
  };
}

export function testObservation(
  overrides: Partial<BootObservation> = {},
): BootObservation {
  return {
    verifier_digest: TEST_VERIFIER_DIGEST,
    schema_digests: {
      artifact: ARTIFACT_MANIFEST_SCHEMA_DIGEST,
      profile: PROFILE_MANIFEST_SCHEMA_DIGEST,
    },
    target: TEST_TARGET,
    tcb_digests: { ...TEST_TCB_DIGESTS },
    catalogue_ids: TEST_CATALOGUE_IDS,
    clock_skew_ms: 0,
    build_provenance_digest: TEST_BUILD_PROVENANCE_DIGEST,
    ...overrides,
  };
}

/** Disposable observed build-provenance digest for the boot-installation receipt (D-AC12-4). */
export const TEST_BUILD_PROVENANCE_DIGEST = sha256Digest(
  'test-build-provenance',
);

export function signEnvelope<B extends { schema: string }>(
  body: B,
  signers: TestSigner[],
): string {
  const payload = signingPayload(body.schema, body);
  return JSON.stringify({
    body,
    signatures: signers.map((s) => ({
      key_id: s.key_id,
      algorithm: 'ed25519',
      signature: sign(null, payload, s.privateKey).toString('base64'),
    })),
  });
}

/** Independent fixture for the build probe, not copied from a candidate. */
export function testBuildObservation(): ArtifactBuildObservation {
  return {
    members: [
      { kind: 'backend', digest: sha256Digest('backend-build') },
      { kind: 'openapi', digest: sha256Digest('openapi') },
    ],
    provenance_digest: sha256Digest('provenance'),
  };
}

export function testArtifactBody(
  overrides: Partial<ArtifactManifestBody> = {},
): ArtifactManifestBody {
  return {
    schema: ARTIFACT_MANIFEST_SCHEMA,
    artifact_manifest_id: 'artifact-1',
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    members: [
      { kind: 'backend', digest: sha256Digest('backend-build') },
      { kind: 'openapi', digest: sha256Digest('openapi') },
    ],
    client_contracts: ['portal@1', 'flutter@1'],
    provenance_digest: sha256Digest('provenance'),
    ...overrides,
  };
}

export function testProfileBody(
  artifactDigest: string,
  overrides: Partial<ProfileManifestBody> = {},
): ProfileManifestBody {
  return {
    schema: PROFILE_MANIFEST_SCHEMA,
    profile_manifest_id: 'profile-1',
    artifact_manifest_digest: artifactDigest,
    predecessor_digest: null,
    sequence: 1,
    effective_from: '2026-01-01T00:00:00.000Z',
    effective_to: '2027-01-01T00:00:00.000Z',
    target: TEST_TARGET,
    cohort: null,
    enabled_operations: [
      'backend:GET /api/v1/widgets',
      'backend:POST /api/v1/widgets/:id',
    ],
    stream_bounds: {},
    dependencies: {
      'backend:POST /api/v1/widgets/:id': ['backend:GET /api/v1/widgets'],
    },
    evidence_digests: [sha256Digest('evidence')],
    evidence_bindings: testProfileContract().bindings.map((binding) => ({
      ...binding,
    })),
    compatibility: testProfileContract().compatibility,
    scope: testProfileContract().scope,
    surface_channel: testProfileContract().surface_channel,
    credential_channels: {
      [TEST_OPS[0]]: ['BFF_SESSION'],
      [TEST_OPS[1]]: ['BFF_SESSION'],
    },
    policy_limits: { max_response_bytes: 65536 },
    abort_signals: ['error_rate_5xx'],
    recovery_id: 'recovery-1',
    ...overrides,
  };
}

export { manifestDigest };

/** Independently specified reviewed evidence, not copied from the candidate. */
export function testProfileContract(): ProfileAdmissionContract {
  const interval = {
    effective_from: '2026-01-01T00:00:00.000Z',
    effective_to: '2027-01-01T00:00:00.000Z',
  };
  return {
    artifact_manifest_digest: manifestDigest(testArtifactBody()),
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    scope: { kind: 'TENANT', tenant_id: 'tenant-1' },
    surface_channel: { surface: 'PORTAL', channel: 'web-production' },
    operation_scope_kinds: Object.fromEntries(
      TEST_OPS.map((op) => [op, 'TENANT']),
    ),
    operation_dependencies: Object.fromEntries(
      [...TEST_CATALOGUE_IDS].map((op) => [
        op,
        op === TEST_OPS[1] ? [TEST_OPS[0]] : [],
      ]),
    ),
    credential_channels: Object.fromEntries(
      TEST_OPS.map((op) => [op, ['BFF_SESSION']]),
    ),
    policy_limits: { max_response_bytes: 65536 },
    bindings: TEST_OPS.slice(0, 2).map((op, i) => ({
      catalogue_operation_id: op,
      requirement_id: `BP-WIDGET-00${i + 1}`,
      acceptance_id: `WIDGET-AC-00${i + 1}`,
      evidence_digest: sha256Digest('evidence'),
    })),
    compatibility: {
      versions: {
        portal: ['1'],
        pwa: ['1'],
        native: ['1'],
        api: ['1'],
        sdk: ['1'],
        database: ['1'],
        manifest: ['1'],
      },
      ...interval,
      coexistence_evidence_digest: sha256Digest('evidence'),
    },
    evidence: { [sha256Digest('evidence')]: { ...interval } },
  };
}

/** ADR-007 section 6: the `PUBLICATION` scope value is the deployment-target key. */
export function testPublicationScope(target: DeploymentTarget = TEST_TARGET): {
  kind: 'PUBLICATION';
  publication_id: string;
} {
  return { kind: 'PUBLICATION', publication_id: deploymentTargetKey(target) };
}

const prePrincipalBindings = () =>
  TEST_PRE_PRINCIPAL_OPS.map((op, i) => ({
    catalogue_operation_id: op,
    requirement_id: `BP-PRE-PRINCIPAL-00${i + 1}`,
    acceptance_id: `PRE-PRINCIPAL-AC-00${i + 1}`,
    evidence_digest: sha256Digest('evidence'),
  }));
const prePrincipalChannels = () =>
  Object.fromEntries(
    TEST_PRE_PRINCIPAL_OPS.map((op) => [op, ['BFF_SESSION' as const]]),
  );

/** The contract also reviews the three `PUBLICATION`-kind operations. */
export function withPrePrincipalContract(
  contract: ProfileAdmissionContract,
): ProfileAdmissionContract {
  return {
    ...contract,
    operation_scope_kinds: {
      ...contract.operation_scope_kinds,
      ...Object.fromEntries(
        TEST_PRE_PRINCIPAL_OPS.map((op) => [op, 'PUBLICATION' as const]),
      ),
    },
    credential_channels: {
      ...contract.credential_channels,
      ...prePrincipalChannels(),
    },
    bindings: [...contract.bindings, ...prePrincipalBindings()],
  };
}

/** A profile body that also lists sign-in, refresh and logout. */
export function withPrePrincipalOps(
  body: ProfileManifestBody,
): ProfileManifestBody {
  return {
    ...body,
    enabled_operations: [...body.enabled_operations, ...TEST_PRE_PRINCIPAL_OPS],
    credential_channels: {
      ...body.credential_channels,
      ...prePrincipalChannels(),
    },
    evidence_bindings: [...body.evidence_bindings, ...prePrincipalBindings()],
  };
}

/** The reviewed contract of a target's `PUBLICATION` baseline. */
export function testBaselineContract(
  target: DeploymentTarget = TEST_TARGET,
): ProfileAdmissionContract {
  return {
    ...withPrePrincipalContract(testProfileContract()),
    scope: testPublicationScope(target),
    bindings: prePrincipalBindings(),
  };
}

/** A cohort-free `PUBLICATION` baseline listing exactly the three. */
export function testBaselineBody(
  artifactDigest: string,
  overrides: Partial<ProfileManifestBody> = {},
): ProfileManifestBody {
  return testProfileBody(artifactDigest, {
    profile_manifest_id: 'baseline',
    scope: testPublicationScope(overrides.target ?? TEST_TARGET),
    enabled_operations: [...TEST_PRE_PRINCIPAL_OPS],
    dependencies: {},
    credential_channels: prePrincipalChannels(),
    evidence_bindings: prePrincipalBindings(),
    ...overrides,
  });
}

/** A signed owner receipt (review F4/F5) for one exact transition. */
export function ownerReceipt(
  signer: TestSigner,
  fields: {
    action?: 'WIDEN' | 'ANTI_ROLLBACK';
    target_key: string;
    manifest_digest: string;
    from: string;
    to: string;
    intent_id: string;
  },
  window: { issued_at?: string; expires_at?: string } = {},
): string {
  return signEnvelope(
    {
      schema: 'brightpath.release-owner-receipt.v1',
      action: fields.action ?? 'WIDEN',
      target_key: fields.target_key,
      manifest_digest: fields.manifest_digest,
      from_state: fields.from,
      to_state: fields.to,
      intent_id: fields.intent_id,
      issued_at: window.issued_at ?? '2026-01-01T00:00:00.000Z',
      expires_at: window.expires_at ?? '2027-01-01T00:00:00.000Z',
    },
    [signer],
  );
}
