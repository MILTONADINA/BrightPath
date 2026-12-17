/** Genuine execution of a synthetic emitted artifact, not a real-build proof. */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import type {
  ArtifactManifestBody,
  DeploymentTarget,
  ProfileAdmissionContract,
} from '../release-authority.types';
import {
  PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
  PRE_PRINCIPAL_RESPONSE_REQUIREMENT,
  type PrePrincipalResponseProof,
} from '../pre-principal-response-evidence.helper';
import { sha256Digest } from '../release-authority-canonical.helper';
import {
  manifestDigest,
  TEST_TARGET,
  testBaselineBody,
  testBaselineContract,
} from './release-authority.fixtures';

export function responseFixture(
  target: DeploymentTarget = TEST_TARGET,
  leak = false,
) {
  // Inside backend/ so the canonical receipt's backend-only mount can read them (INV-VERIFY-097).
  const scripts = resolve(__dirname, '../../..', 'scripts');
  const code = `import {fixtureArtifact} from ${JSON.stringify(`${scripts}/pre-principal-response-fixture.mjs`)};
import {produceProof} from ${JSON.stringify(`${scripts}/pre-principal-response-proof.mjs`)};
const {root,artifact,cleanup}=fixtureArtifact({leak:${JSON.stringify(leak)}});
try {
artifact.target=${JSON.stringify(target)};
let proof=null,error=null;try {proof=await produceProof(root,artifact);}catch(e){error=e.message;}
console.log(JSON.stringify({artifact,proof,error}));
} finally { cleanup(); }`;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
    encoding: 'utf8',
  });
  if (run.status !== 0) throw new Error(run.stderr);
  const result = JSON.parse(run.stdout) as {
    artifact: ArtifactManifestBody;
    proof: PrePrincipalResponseProof | null;
    error: string | null;
  };
  const artifactDigest = manifestDigest(result.artifact);
  const contract: ProfileAdmissionContract = {
    ...testBaselineContract(target),
    artifact_manifest_digest: artifactDigest,
  };
  const body = testBaselineBody(artifactDigest, { target });
  if (result.proof) {
    const proof = result.proof;
    const bindings = body.enabled_operations.map((op) => ({
      catalogue_operation_id: op,
      requirement_id: PRE_PRINCIPAL_RESPONSE_REQUIREMENT,
      acceptance_id: PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
      evidence_digest: proof.evidence_digest,
    }));
    body.evidence_bindings = bindings;
    body.evidence_digests = [sha256Digest('evidence'), proof.evidence_digest];
    contract.bindings = bindings;
    contract.pre_principal_response_proof = proof;
    contract.evidence = {
      ...contract.evidence,
      [proof.evidence_digest]: {
        effective_from: body.effective_from,
        effective_to: body.effective_to,
      },
    };
  }
  return { ...result, body, contract };
}
