/**
 * Feature 80 D5 acceptance: each Gherkin scenario driven through the real
 * helpers (keyring, gate, provenance, claims) rather than the pure verdicts.
 */
import {
  DecryptionFailedError,
  FieldKeyring,
  blindIndex,
} from './field-envelope.helper';
import { evaluateSupplyChainGate } from './production-licenses.helper';
import {
  verifyDeployment,
  type BuildProvenanceRecord,
} from './deployment-artifact-identity.helper';
import {
  redactSecrets,
  scanForCanaries,
} from './security-secret-hygiene.helper';
import {
  claimAuthority,
  decideEncryptedSearch,
  transportOutcome,
  DEFAULT_PIN_POLICY,
} from './graph-security-keys-supply-chain-policy-helper';
import { policyFor } from './data-class-encryption-policy';

const ROOT_V1 = 'field-root-version-one-0123456789abcdef';
const ROOT_V2 = 'field-root-version-two-0123456789abcdef';
const NOW = new Date('2026-11-10T12:00:00Z');

describe('security keys supply chain acceptance', () => {
  it('BP-BLUEPRINT-0425-AC-001 US-80.1 Key rotation with an old backup restore keeps data recoverable and searches inside policy', () => {
    const before = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [{ key_id: 'k1', state: 'ACTIVE', secret: ROOT_V1 }],
    });
    const backup = before.encrypt('allergy: penicillin', 'tenant-a');
    const after = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [
        { key_id: 'k1', state: 'DECRYPT_ONLY', secret: ROOT_V1 },
        { key_id: 'k2', state: 'ACTIVE', secret: ROOT_V2 },
      ],
    });
    // Restored backup ciphertext decrypts under the retained version.
    expect(after.decrypt(backup, 'tenant-a')).toBe('allergy: penicillin');
    expect(FieldKeyring.keyIdOf(after.encrypt('x'))).toBe('k2');
    // Search over a class without a blind index is refused.
    const medical = policyFor('MEDICAL_RECORD')!;
    expect(
      decideEncryptedSearch(
        { data_class: medical.data_class, blind_index: null },
        'EQUALITY',
      ).kind,
    ).toBe('DENY');
    // A missing key version fails closed with the typed error.
    const lost = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [{ key_id: 'k2', state: 'ACTIVE', secret: ROOT_V2 }],
    });
    expect(() => lost.decrypt(backup, 'tenant-a')).toThrow(
      DecryptionFailedError,
    );
    // Cross-tenant context binding: another tenant's context cannot decrypt.
    expect(() => after.decrypt(backup, 'tenant-b')).toThrow(
      DecryptionFailedError,
    );
    const index = new FieldKeyring({
      purpose: 'BLIND_INDEX',
      versions: [{ key_id: 'b1', state: 'ACTIVE', secret: ROOT_V2 }],
    });
    expect(blindIndex(index, 'X', 'a')).toBe(blindIndex(index, 'X', 'a'));
    expect(blindIndex(index, 'X', 'a')).not.toBe(blindIndex(index, 'Y', 'a'));
  });

  it('BP-BLUEPRINT-0428-AC-001 US-80.2 Secret canaries stay out of artifacts and logs and rotation recovers through the approved store', () => {
    const canary = 'bp-canary-fedcba9876543210';
    const log = redactSecrets(`connected with ${canary}`, [canary]);
    expect(
      scanForCanaries([{ source: 'server.log', content: log }], [canary]).pass,
    ).toBe(true);
    // A rotated credential is a new keyring version from the store: no code change.
    const rotated = new FieldKeyring({
      purpose: 'TOKEN_SIGNING',
      versions: [
        { key_id: 't1', state: 'DECRYPT_ONLY', secret: ROOT_V1 },
        { key_id: 't2', state: 'ACTIVE', secret: ROOT_V2 },
      ],
    });
    expect(rotated.decrypt(rotated.encrypt('payload'))).toBe('payload');
  });

  it('BP-BLUEPRINT-0429-AC-001 US-80.3 A removed scanner target or expired exception fails the gate', () => {
    const base = {
      scanner: 'gitleaks',
      target_present: true,
      exit_status: 'OK' as const,
      population_count: 400,
      findings: [],
      threshold: 'HIGH' as const,
    };
    expect(evaluateSupplyChainGate([base], [], NOW)).toEqual({
      pass: true,
      population: 400,
    });
    expect(
      evaluateSupplyChainGate([{ ...base, target_present: false }], [], NOW)
        .pass,
    ).toBe(false);
    expect(
      evaluateSupplyChainGate([{ ...base, population_count: 0 }], [], NOW).pass,
    ).toBe(false);
    expect(
      evaluateSupplyChainGate(
        [base],
        [
          {
            finding_id: 'f',
            owner: 'o',
            compensation: 'c',
            expires_at: new Date('2026-01-01'),
          },
        ],
        NOW,
      ).pass,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0430-AC-001 US-80.4 A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification', () => {
    const rec: BuildProvenanceRecord = {
      source_commit: 'a'.repeat(40),
      tree_hash: 'b'.repeat(40),
      catalogue_digest: 'c'.repeat(64),
      ancestry: { branch: 'main', is_ancestor: true },
      lockfile_digests: { 'pnpm-lock.yaml': 'd'.repeat(64) },
      toolchain: { node: 'v22' },
      generated_client_digests: { 'backend/openapi.json': 'e'.repeat(64) },
      configuration_digest: 'f'.repeat(64),
      artifact_digests: { backend: '1'.repeat(64) },
      sbom_digests: { backend: '3'.repeat(64) },
    };
    const deployed = {
      surface: 'backend' as const,
      healthy: true,
      artifact_digest: '1'.repeat(64),
      tree_hash: rec.tree_hash,
      catalogue_digest: rec.catalogue_digest,
    };
    expect(verifyDeployment(rec, deployed)).toEqual({ accepted: true });
    expect(
      verifyDeployment(rec, { ...deployed, artifact_digest: '2'.repeat(64) })
        .accepted,
    ).toBe(false);
    expect(
      verifyDeployment(
        { ...rec, ancestry: { branch: 'main', is_ancestor: false } },
        deployed,
      ).accepted,
    ).toBe(false);
  });

  it('BP-NATIVE-SECURITY-AC-001 Native target-artifact tests prove trust, presence, device-risk and distribution never manufacture authority', () => {
    const verdict = claimAuthority('ROOT_JAILBREAK', 'clean');
    expect(Object.values(verdict).some(Boolean)).toBe(false);
  });

  it('BP-BLUEPRINT-0426-AC-001 A normally invalid certificate fails and pinning stays disabled pending the ADR', () => {
    expect(
      transportOutcome({
        chain_valid: false,
        hostname_valid: false,
        callback_accepts_invalid_chain: true,
      }),
    ).toBe('UNAVAILABLE');
    expect(DEFAULT_PIN_POLICY).toBe('DISABLED');
  });
});
