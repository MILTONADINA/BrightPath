/**
 * TEST support: the practice generator's OWN builder (practice-root-core.cjs)
 * run in-process, so a test holds the throwaway practice keys in memory (they
 * are never written, never printed) and signs with the policy the generator
 * emitted. The files it returns carry no private key; they are written, mode
 * 0444, into a fresh directory outside any git tree. Excluded from the
 * production build.
 */
import { mkdtempSync, ownResponseArtifact } from '../../../test/temp-root';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import * as receipt from '../boot-installation-receipt.helper';
import * as verifier from '../boot-policy-verifier.helper';
import * as v2 from '../boot-policy-v2.helper';
import * as v3 from '../boot-policy-v3.helper';
import * as v4 from '../boot-policy-v4.helper';
import * as controlDocument from '../release-authority-control-document.helper';
import * as ownerReceipt from '../owner-receipt.helper';
import * as identity from '../build-artifact-identity.helper';
import * as manifest from '../manifest-admission.helper';
import * as baseline from '../practice-baseline-manifest.helper';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
} from '../practice-release-stack.helper';
import * as probe from '../production-boot-probe.helper';
import * as canonical from '../release-authority-canonical.helper';
import * as types from '../release-authority.types';
import type {
  BootPolicy,
  ProfileAdmissionContract,
  ProfileManifestBody,
} from '../release-authority.types';
import type { PrePrincipalResponseProof } from '../pre-principal-response-evidence.helper';
import { signEnvelope, type TestSigner } from './release-authority.fixtures';

const BACKEND = resolve(__dirname, '..', '..', '..');
// The response proof and its fixture live in backend/scripts (inside the canonical mount, INV-VERIFY-097).
const SCRIPTS = resolve(BACKEND, 'scripts');
const CORE = resolve(
  BACKEND,
  'test/fixtures/canonical-mount',
  'deploy',
  'selfhost',
  'practice',
  'practice-root-core.cjs',
);
const TENANT = '20000000-0000-4000-8000-00000000000a';
const SCHOOL = '20000000-0000-4000-8000-0000000000b1';

interface PracticeKey {
  key_id: string;
  privateKey: TestSigner['privateKey'];
  public_key: string;
}
interface Core {
  buildPracticeRoot(
    args: Record<string, unknown>,
    b: Record<string, unknown>,
    output: string,
  ): {
    files: Record<string, string>;
    keys: { owner: PracticeKey; root: PracticeKey };
    baseline: {
      body: ProfileManifestBody;
      contract: ProfileAdmissionContract;
      proof: PrePrincipalResponseProof;
      bytes: string;
    } | null;
    artifactBody: {
      catalogue_digest: string;
      members: { kind: string; digest: string }[];
      provenance_digest: string;
    };
    artifactDigest: string;
    policy: BootPolicy;
    policyDigest: string;
    targetKey: string;
    school(tenant: string, school: string): Record<string, string>;
  };
}

function loadCore(path: string): Core {
  const loaded: unknown = createRequire(__filename)(path);
  return loaded as Core;
}

const asSigner = (key: PracticeKey): TestSigner => ({
  key_id: key.key_id,
  privateKey: key.privateKey,
  publicKeyB64: key.public_key,
});

export interface GeneratedPractice {
  artifact_root: string;
  dir: string;
  env: Record<string, string>;
  policy: BootPolicy;
  policy_digest: string;
  target_key: string;
  owner: TestSigner;
  root: TestSigner;
  artifact_bytes: string;
  artifact_digest: string;
  catalogue_digest: string;
  /** What the trusted build probe observes for this artifact. */
  observed_build: {
    members: { kind: string; digest: string }[];
    provenance_digest: string;
  };
  baseline_body: ProfileManifestBody;
  baseline_contract: ProfileAdmissionContract;
  baseline_bytes: string;
  proof: PrePrincipalResponseProof;
  sign(body: ProfileManifestBody): string;
  school(tenant: string, school: string): Record<string, string>;
  initial_files: string[];
  /** Every file the builder emitted, by name, exactly as it was written. */
  files: Record<string, string>;
}

export function generatePractice(
  instance = 'practice-staging-1129',
  environment = 'practice-local-staging',
  bootPolicyV2: boolean | 'v3' | 'v4' = false,
  contractSet = false,
  /** The generator's `--omit` list; the default keeps the historical fixture. */
  omit: readonly string[] = ['publication.grade.history.read'],
  /** A host test may run the repository's own builder, not the vendored copy. */
  core: string = CORE,
): GeneratedPractice {
  const fixture = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import {fixtureArtifact} from ${JSON.stringify(join(SCRIPTS, 'pre-principal-response-fixture.mjs'))};
console.log(fixtureArtifact({}).root);`,
    ],
    { encoding: 'utf8' },
  );
  if (fixture.status !== 0) throw new Error(fixture.stderr);
  ownResponseArtifact(fixture.stdout.trim());
  const dir = join(mkdtempSync(join(tmpdir(), 'bp-practice-gen-')), 'root');
  const built = loadCore(core).buildPracticeRoot(
    {
      backend: join(BACKEND, 'src'),
      instance,
      environment,
      tenant: TENANT,
      school: SCHOOL,
      version: bootPolicyV2 === 'v4' ? 4 : bootPolicyV2 === 'v3' ? 3 : 1,
      ...(bootPolicyV2
        ? {
            'boot-policy':
              bootPolicyV2 === 'v3' || bootPolicyV2 === 'v4'
                ? bootPolicyV2
                : 'v2',
          }
        : {}),
      ...(contractSet ? { 'profile-contract-set': 'publication-school' } : {}),
      omit: [...omit],
      artifactRoot: fixture.stdout.trim(),
      responseProofScript: join(SCRIPTS, 'pre-principal-response-proof.mjs'),
    },
    {
      canonical,
      manifest,
      verifier,
      v2,
      v3,
      v4,
      controlDocument,
      ownerReceipt,
      receipt,
      probe,
      identity,
      types,
      baseline,
      entries: RELEASE_CATALOGUE_ENTRIES,
      listA: LIST_A_OPERATION_IDS,
    },
    dir,
  );
  if (!built.baseline) throw new Error('the generator wrote no baseline');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const [name, content] of Object.entries(built.files))
    writeFileSync(join(dir, name), content, { mode: 0o444 });
  if (contractSet) {
    for (const [name, content] of Object.entries(built.school(TENANT, SCHOOL)))
      writeFileSync(join(dir, name), content, { mode: 0o444 });
  }
  const owner = asSigner(built.keys.owner);
  const file = (name: string) => join(dir, name);
  const practiceEnv = Object.fromEntries(
    built.files['practice.env']
      .trim()
      .split('\n')
      .map((line) => [
        line.slice(0, line.indexOf('=')),
        line.slice(line.indexOf('=') + 2, -1),
      ]),
  );
  return {
    artifact_root: fixture.stdout.trim(),
    dir,
    env: {
      NODE_ENV: 'production',
      BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: instance,
      BRIGHTPATH_RELEASE_ENVIRONMENT: environment,
      BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: file('boot-policy.json'),
      BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST:
        practiceEnv.PRACTICE_BOOT_POLICY_DIGEST,
      BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: file('boot-receipt.json'),
      BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST:
        practiceEnv.PRACTICE_BOOT_RECEIPT_DIGEST,
      BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID:
        practiceEnv.PRACTICE_BOOT_ROOT_KEY_ID,
      BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY:
        practiceEnv.PRACTICE_BOOT_ROOT_PUBLIC_KEY,
      BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: file('build-provenance.txt'),
      BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: file(
        'artifact-manifest.json',
      ),
      [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE,
    },
    policy: built.policy,
    policy_digest: built.policyDigest,
    target_key: built.targetKey,
    owner,
    root: asSigner(built.keys.root),
    artifact_bytes: built.files['artifact-manifest.json'],
    artifact_digest: built.artifactDigest,
    catalogue_digest: built.artifactBody.catalogue_digest,
    observed_build: {
      members: built.artifactBody.members,
      provenance_digest: built.artifactBody.provenance_digest,
    },
    baseline_body: built.baseline.body,
    baseline_contract: built.baseline.contract,
    baseline_bytes: built.baseline.bytes,
    proof: built.baseline.proof,
    sign: (body) => signEnvelope(body, [owner]),
    school: (tenant, school) => built.school(tenant, school),
    initial_files: Object.keys(built.files),
    files: built.files,
  };
}
