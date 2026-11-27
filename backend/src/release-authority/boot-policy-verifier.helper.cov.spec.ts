import { sha256Digest } from './release-authority-canonical.helper';
import { verifyBootPolicy } from './boot-policy-verifier.helper';
import {
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';
import {
  RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS,
  RELEASE_AUTHORITY_TCB,
} from './release-authority.types';

const owner = testSigner('owner-boot');

function findings(policy: object, observed = testObservation()) {
  const bytes = JSON.stringify(policy);
  const verdict = verifyBootPolicy(bytes, sha256Digest(bytes), observed);
  return verdict.ok ? [] : verdict.findings;
}

describe('boot policy verifier remaining branches', () => {
  const base = () =>
    testPolicy([
      {
        signer: owner,
        roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
      },
    ]);

  it('reports identity, target, clock and key defects', () => {
    const p = base();
    expect(findings({ ...p, schema: 'other' })).toContain('SCHEMA_UNKNOWN');
    expect(findings({ ...p, policy_version: 0 })).toContain(
      'POLICY_VERSION_INVALID',
    );
    expect(findings({ ...p, key_registry_root: '' })).toContain(
      'KEY_REGISTRY_ROOT_INVALID',
    );
    expect(findings({ ...p, recovery_root: '' })).toContain(
      'RECOVERY_ROOT_INVALID',
    );
    expect(findings({ ...p, deployment_targets: 'local' })).toContain(
      'DEPLOYMENT_TARGETS_EMPTY',
    );
    expect(findings({ ...p, deployment_targets: [] })).toContain(
      'DEPLOYMENT_TARGETS_EMPTY',
    );
    expect(findings({ ...p, max_clock_skew_ms: -1 })).toContain(
      'CLOCK_POLICY_INVALID',
    );
    expect(findings({ ...p, keys: [] })).toContain('KEYS_EMPTY');
    const dup = { ...p.keys[0], key_id: p.keys[0].key_id };
    expect(
      findings({
        ...p,
        keys: [
          p.keys[0],
          { ...dup, public_key: testSigner('other-boot').publicKeyB64 },
        ],
      }),
    ).toContain('KEY_ID_INVALID_OR_DUPLICATE:1');
  });

  it('reports a non-list TCB, a bad digest and a non-list control plane', () => {
    const p = base();
    expect(findings({ ...p, tcb_components: null })).toContain(
      'TCB_LIST_NOT_EXACT',
    );
    const broken = RELEASE_AUTHORITY_TCB.map((component) => ({
      component,
      digest: 'short',
    }));
    expect(
      findings({ ...p, tcb_components: broken }).some((f) =>
        f.startsWith('TCB_DIGEST_INVALID'),
      ),
    ).toBe(true);
    expect(findings({ ...p, control_plane_operations: null })).toContain(
      'CONTROL_PLANE_LIST_NOT_EXACT',
    );
    const missing = new Set(
      RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS.slice(1),
    );
    expect(
      findings(p, testObservation({ catalogue_ids: missing })).some((f) =>
        f.startsWith('CONTROL_PLANE_NOT_CATALOGUED'),
      ),
    ).toBe(true);
  });
});
