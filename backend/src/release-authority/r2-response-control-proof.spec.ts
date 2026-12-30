import { prePrincipalResponseProven } from './pre-principal-response-evidence.helper';
import { responseFixture } from './testing/response-evidence.fixtures';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';

const CONTROL = 'BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001';

describe(CONTROL, () => {
  const fixture = responseFixture();
  const now = new Date(Date.parse(fixture.body.effective_from) + 1000);

  it('BP-GLOBAL-AC-010 old artifact evidence refuses a changed artifact; the original set remains verifiable', () => {
    const changed = structuredClone(fixture.body);
    changed.artifact_manifest_digest = `sha256:${'0'.repeat(64)}`;
    expect(prePrincipalResponseProven(changed, fixture.contract, now)).toBe(
      false,
    );
    expect(
      prePrincipalResponseProven(fixture.body, fixture.contract, now),
    ).toBe(true);
  });

  it.each([
    'login-keyed-opaque-only',
    'refresh-keyed-opaque-only',
    'missing-key-refused',
    'logout-session-in-hand-empty',
  ])(
    'BP-GLOBAL-AC-012 refuses a proof missing the controlling observation %s',
    (observation) => {
      const contract = structuredClone(fixture.contract);
      const proof = contract.pre_principal_response_proof;
      if (!proof) throw new Error('No fixture proof');
      proof.observations = proof.observations.filter(
        (value) => value !== observation,
      );
      const { evidence_digest: previous, ...payload } = proof;
      const digest = sha256Digest(canonicalJson(payload));
      proof.evidence_digest = digest;
      const body = structuredClone(fixture.body);
      body.evidence_digests = [digest];
      body.evidence_bindings = body.evidence_bindings.map((binding) => ({
        ...binding,
        evidence_digest: digest,
      }));
      contract.bindings = body.evidence_bindings;
      contract.evidence[digest] = contract.evidence[previous];
      expect(prePrincipalResponseProven(body, contract, now)).toBe(false);
    },
  );

  it('BP-GLOBAL-AC-013 each of the three operations requires its own control-specific acceptance binding', () => {
    expect(
      prePrincipalResponseProven(fixture.body, fixture.contract, now),
    ).toBe(true);
    for (const operation of fixture.body.enabled_operations) {
      const body = structuredClone(fixture.body);
      body.evidence_bindings = body.evidence_bindings.filter(
        (binding) => binding.catalogue_operation_id !== operation,
      );
      expect(prePrincipalResponseProven(body, fixture.contract, now)).toBe(
        false,
      );
    }
  });
});
