/** Backend-only spec support: signed inputs and transactional predicate-aware
 * delegates. The response proof is a UNIT FIXTURE, not an artifact HTTP receipt.
 * No external repository files, database, provider or owner keys are used.
 */
import { mkdtempSync } from '../../../test/temp-root';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Prisma } from '@prisma/client';
import { asPrisma, asTx } from '../../common/testing/prisma-double.spec-helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { BOOT_INSTALLATION_RECEIPT_SCHEMA } from '../boot-installation-receipt.helper';
import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_V2_OPERATIONS,
} from '../boot-policy-v2.helper';
import {
  BUILD_CATALOGUE_PATH,
  TCB_MODULES,
  measureModules,
} from '../production-boot-probe.helper';
import { readBuildCatalogue } from '../build-artifact-identity.helper';
import {
  practiceBaselineBody,
  practiceBaselineContract,
} from '../practice-baseline-manifest.helper';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
} from '../practice-release-stack.helper';
import {
  PRE_PRINCIPAL_RESPONSE_EVIDENCE_KIND,
  type PrePrincipalResponseProof,
} from '../pre-principal-response-evidence.helper';
import { measureRuntimeBuild } from '../runtime-build-measurement.helper';
import {
  canonicalJson,
  sha256Digest,
} from '../release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_TCB,
  deploymentTargetKey,
  type ProfileManifestBody,
} from '../release-authority.types';
import {
  manifestDigest,
  signEnvelope,
  testArtifactBody,
  testPolicy,
  testSigner,
} from './release-authority.fixtures';

export function bootRuntimeUnitFixture() {
  const dir = mkdtempSync(join(tmpdir(), 'b71-boot-unit-'));
  const artifactRoot = join(dir, 'artifact');
  mkdirSync(artifactRoot);
  writeFileSync(join(artifactRoot, 'entry.js'), 'unit artifact bytes');
  const owner = testSigner('practice-unit-owner');
  const root = testSigner('practice-unit-root');
  const target = {
    kind: 'SELF_HOSTED' as const,
    instance_id: 'b71-unit',
    environment: 'practice-unit',
  };
  const catalogue = readBuildCatalogue(BUILD_CATALOGUE_PATH);
  if (!catalogue.ok) throw new Error(catalogue.findings.join(','));
  const observedBuild = measureRuntimeBuild(
    artifactRoot,
    sha256Digest('unit provenance'),
  );
  const artifact = testArtifactBody({
    target,
    catalogue_digest: catalogue.catalogue.digest,
    ...observedBuild,
    members: [...observedBuild.members],
  });
  const proofPayload: Omit<PrePrincipalResponseProof, 'evidence_digest'> = {
    kind: PRE_PRINCIPAL_RESPONSE_EVIDENCE_KIND,
    artifact_manifest_digest: manifestDigest(artifact),
    catalogue_digest: catalogue.catalogue.digest,
    backend_digest: observedBuild.members[0].digest,
    observations: [
      'login-keyed-opaque-only',
      'refresh-keyed-opaque-only',
      'missing-key-refused',
      'logout-session-in-hand-empty',
    ],
  };
  const baselineInput = {
    target,
    artifact_manifest_digest: manifestDigest(artifact),
    catalogue_digest: catalogue.catalogue.digest,
    catalogue_ids: catalogue.catalogue.ids,
    proof: {
      ...proofPayload,
      evidence_digest: sha256Digest(canonicalJson(proofPayload)),
    },
    sequence: 1,
    effective_from: '2026-01-01T00:00:00.000Z',
    effective_to: '2027-01-01T00:00:00.000Z',
  };
  const contract = practiceBaselineContract(baselineInput);
  const contractBytes = JSON.stringify(contract);
  const baseline = practiceBaselineBody(baselineInput);
  const digest = (component: keyof typeof TCB_MODULES) => {
    const value = measureModules(join(__dirname, '..'), TCB_MODULES[component]);
    if (!value) throw new Error('unmeasured fixture');
    return value;
  };
  const policy = testPolicy(
    [
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
      { signer: root, roles: ['RECOVERY_ROOT'] },
    ],
    {
      schema: BOOT_POLICY_V2_SCHEMA,
      key_registry_root: 'practice-unit-registry',
      recovery_root: root.key_id,
      deployment_targets: [target],
      verifier_digest: digest('MANIFEST_VERIFIER'),
      tcb_components: RELEASE_AUTHORITY_TCB.map((component) => ({
        component,
        digest: digest(component),
      })),
      control_plane_operations: [...CONTROL_PLANE_V2_OPERATIONS],
      runtime: {
        profile_contract_digest: sha256Digest(contractBytes),
        bootstrap_contract_digest: sha256Digest(contractBytes),
        bootstrap_baseline_digest: manifestDigest(baseline),
      },
    },
  );
  const bytes = JSON.stringify(policy);
  const policyDigest = sha256Digest(bytes);
  const receipt = signEnvelope(
    {
      schema: BOOT_INSTALLATION_RECEIPT_SCHEMA,
      boot_policy_digest: policyDigest,
      verifier_digest: policy.verifier_digest,
      build_provenance_digest: observedBuild.provenance_digest,
      target_key: deploymentTargetKey(target),
      root_key_id: root.key_id,
      owner_ref: 'unit-owner',
      issued_at: '2026-01-01T00:00:00.000Z',
      anti_rollback_version: 1,
      idempotency_key: 'b71-unit-boot',
    },
    [root],
  );
  const file = (name: string, content: string) => {
    const path = join(dir, name);
    writeFileSync(path, content, { mode: 0o444 });
    return path;
  };
  file('profile-contract.json', contractBytes);
  file('baseline-contract.json', contractBytes);
  file('baseline-profile.json', signEnvelope(baseline, [owner]));
  const env = {
    NODE_ENV: 'production',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: target.instance_id,
    BRIGHTPATH_RELEASE_ENVIRONMENT: target.environment,
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: file('boot-policy.json', bytes),
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: policyDigest,
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: file('receipt.json', receipt),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: sha256Digest(receipt),
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: root.key_id,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: root.publicKeyB64,
    BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: file(
      'provenance.txt',
      'unit provenance',
    ),
    BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: file(
      'artifact-manifest.json',
      signEnvelope(artifact, [owner]),
    ),
    [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE,
  };
  return {
    dir,
    env,
    policy,
    policy_digest: policyDigest,
    target_key: deploymentTargetKey(target),
    root,
    artifact_root: artifactRoot,
    baseline_body: baseline,
    sign: (body: ProfileManifestBody) => signEnvelope(body, [owner]),
  };
}

export function bootRuntimeUnitDb() {
  const reads: { present: boolean; now: Date | null } = {
    present: false,
    now: new Date(),
  };
  const bootTable = () => {
    const t = table([], []);
    // In-memory delegates, not database queries: forward with an empty filter
    // when the caller passes none.
    const readFirst = t.findFirst;
    const readMany = t.findMany;
    return {
      ...t,
      findFirst: (args: Parameters<typeof readFirst>[0] = {}) =>
        readFirst(args),
      findMany: (args: Parameters<typeof readMany>[0] = {}) => readMany(args),
      count: (args: { where?: Record<string, unknown> } = {}) => t.count(args),
      update: ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const row = t.rows.find((r) =>
          Object.entries(where).every(([k, v]) => r[k] === v),
        );
        if (!row) throw new Error('missing fixture row');
        Object.assign(row, data);
        return Promise.resolve(row);
      },
    };
  };
  const tables = {
    release_authority_boot_installations: bootTable(),
    release_authority_manifests: bootTable(),
    release_authority_audit: bootTable(),
    release_authority_fences: bootTable(),
    release_authority_activations: bootTable(),
    control_plane_audit_facts: bootTable(),
    release_authority_key_revocations: bootTable(),
  };
  const tx = asTx({
    ...tables,
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: (sql: TemplateStringsArray) =>
      Promise.resolve(
        sql.join('').includes('present')
          ? [{ present: reads.present }]
          : [{ now: reads.now }],
      ),
  });
  const prisma = asPrisma({
    ...tx,
    $transaction: async <T>(
      run: (client: Prisma.TransactionClient) => Promise<T>,
    ) => {
      const before = Object.values(tables).map((t) => structuredClone(t.rows));
      try {
        return await run(tx);
      } catch (error) {
        Object.values(tables).forEach((t, i) =>
          t.rows.splice(0, t.rows.length, ...before[i]),
        );
        throw error;
      }
    },
  });
  return { prisma, tables, reads };
}
