/**
 * Integration claim 4 (verification): the response evidence is bound to the
 * artifact digest. A proof that is internally consistent (its evidence digest
 * is the hash of its own payload) but was produced for ANOTHER artifact is
 * refused. The existing `other-artifact` case edits the proof's artifact field
 * without recomputing its evidence digest, so the evidence-digest check
 * refuses it first and the artifact-digest comparison is never isolated.
 */
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  prePrincipalResponseProven,
  type PrePrincipalResponseProof,
} from './pre-principal-response-evidence.helper';
import type { ProfileAdmissionContract } from './release-authority.types';
import { responseFixture } from './testing/response-evidence.fixtures';

const OTHER_ARTIFACT = sha256Digest('some-other-artifact');

function reboundTo(
  fixture: ReturnType<typeof responseFixture>,
  proof: PrePrincipalResponseProof,
): ProfileAdmissionContract {
  const { evidence_digest: _old, ...payload } = proof;
  const evidence_digest = sha256Digest(
    canonicalJson({ ...payload, artifact_manifest_digest: OTHER_ARTIFACT }),
  );
  const rebound: PrePrincipalResponseProof = {
    ...proof,
    artifact_manifest_digest: OTHER_ARTIFACT,
    evidence_digest,
  };
  const bindings = fixture.contract.bindings.map((b) => ({
    ...b,
    evidence_digest,
  }));
  fixture.body.evidence_bindings = bindings;
  fixture.body.evidence_digests = [evidence_digest];
  return {
    ...fixture.contract,
    pre_principal_response_proof: rebound,
    bindings,
    evidence: {
      [evidence_digest]:
        fixture.contract.evidence[proof.evidence_digest] ??
        Object.values(fixture.contract.evidence)[0],
    },
  };
}

describe('the response evidence is bound to the artifact digest', () => {
  const fixture = responseFixture();
  const now = new Date(Date.parse(fixture.body.effective_from) + 1000);

  it('accepts the proof produced for this artifact', () => {
    expect(
      prePrincipalResponseProven(fixture.body, fixture.contract, now),
    ).toBe(true);
  });

  it('refuses a self-consistent proof produced for another artifact', () => {
    const proof = fixture.contract.pre_principal_response_proof;
    if (!proof) throw new Error('producer returned no fixture proof');
    const other = responseFixture();
    const contract = reboundTo(other, proof);
    expect(prePrincipalResponseProven(other.body, contract, now)).toBe(false);
  });
});
