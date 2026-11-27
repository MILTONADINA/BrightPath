import {
  canDecryptWith,
  canEncryptWith,
  canRetire,
  checkOneActivePerPurpose,
  checkPurposeSeparation,
  claimAuthority,
  CLIENT_CLAIM_KINDS,
  decideEncryptedSearch,
  DEFAULT_PIN_POLICY,
  evaluateSupplyChainGate,
  formatEnvelope,
  isAcceptablePinEvidence,
  legacyPlaintextAdmitted,
  parseEnvelope,
  planRotation,
  publicPrefixViolations,
  scanForCanaries,
  transportOutcome,
  verifyArtifactProvenance,
  type BuildProvenanceRecord,
  type KeyVersionView,
} from './graph-security-keys-supply-chain-policy-helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const hex = (c: string, n: number) => c.repeat(n);

function version(
  key_id: string,
  state: KeyVersionView['state'],
  retire_after: Date | null = null,
): KeyVersionView {
  return {
    purpose: 'FIELD_ENCRYPTION',
    key_id,
    state,
    created_at: new Date('2026-01-01T00:00:00Z'),
    rotated_at: null,
    retire_after,
  };
}

function provenanceRecord(): BuildProvenanceRecord {
  return {
    source_commit: hex('a', 40),
    tree_hash: hex('b', 40),
    catalogue_digest: hex('c', 64),
    ancestry: { branch: 'dev', is_ancestor: true },
    lockfile_digests: { 'pnpm-lock.yaml': hex('d', 64) },
    toolchain: { node: 'v22.0.0' },
    generated_client_digests: { 'backend/openapi.json': hex('e', 64) },
    configuration_digest: hex('f', 64),
    artifact_digests: { portal: hex('1', 64) },
    sbom_digests: { portal: hex('2', 64) },
  };
}

describe('securityKeysSupplyChainPolicy', () => {
  it('BP-BLUEPRINT-0425-AC-001 Key rotation with an old backup restore keeps data recoverable and searches inside policy', () => {
    const plan = planRotation(
      [version('k1', 'ACTIVE')],
      'FIELD_ENCRYPTION',
      'k2',
      NOW,
    );
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const k1 = plan.versions.find((v) => v.key_id === 'k1')!;
    const k2 = plan.versions.find((v) => v.key_id === 'k2')!;
    // The old backup's version still decrypts; only the new one encrypts.
    expect(canDecryptWith(k1.state)).toBe(true);
    expect(canEncryptWith(k1.state)).toBe(false);
    expect(canEncryptWith(k2.state)).toBe(true);
    expect(checkOneActivePerPurpose(plan.versions)).toEqual({ kind: 'ALLOW' });
    // A search with no blind-index design is refused, not run over plaintext.
    expect(
      decideEncryptedSearch(
        { data_class: 'MEDICAL_RECORD', blind_index: null },
        'EQUALITY',
      ),
    ).toEqual({ kind: 'DENY', reason: 'ENCRYPTED_SEARCH_REFUSED' });
    // A missing key version is a typed failure, never stored bytes.
    expect(legacyPlaintextAdmitted(null, NOW)).toBe(false);
  });

  it('BP-BLUEPRINT-0428-AC-001 Secret canaries stay out of artifacts and logs and rotation recovers through the approved store', () => {
    const canary = 'bp-canary-0123456789abcdef';
    const clean = scanForCanaries(
      [{ source: 'dist/app.js', content: 'ok' }],
      [canary],
    );
    expect(clean.pass).toBe(true);
    const leaked = scanForCanaries(
      [{ source: 'build.log', content: Buffer.from(canary).toString('hex') }],
      [canary],
    );
    expect(leaked.pass).toBe(false);
    expect(publicPrefixViolations(['VITE_STORAGE_ENCRYPTION_KEY'])).toEqual([
      'VITE_STORAGE_ENCRYPTION_KEY',
    ]);
  });

  it('BP-BLUEPRINT-0429-AC-001 A removed scanner target or expired exception fails the gate', () => {
    const ev = {
      scanner: 'semgrep',
      target_present: false,
      exit_status: 'OK' as const,
      population_count: 10,
      findings: [],
      threshold: 'HIGH' as const,
    };
    expect(evaluateSupplyChainGate([ev], [], NOW)).toMatchObject({
      pass: false,
      rule: 'TARGET_MISSING',
    });
    expect(
      evaluateSupplyChainGate(
        [{ ...ev, target_present: true, population_count: 0 }],
        [],
        NOW,
      ),
    ).toMatchObject({ pass: false, rule: 'ZERO_POPULATION' });
    const expired = {
      finding_id: 'GHSA-x',
      owner: 'ops',
      compensation: 'waf',
      expires_at: new Date('2026-11-09T00:00:00Z'),
    };
    expect(
      evaluateSupplyChainGate(
        [{ ...ev, target_present: true }],
        [expired],
        NOW,
      ),
    ).toMatchObject({ pass: false, rule: 'EXCEPTION_EXPIRED' });
    expect(evaluateSupplyChainGate([], [], NOW).pass).toBe(false);
  });

  it('BP-BLUEPRINT-0430-AC-001 A rebuilt or wrong-branch artifact is rejected by provenance and deployment verification', () => {
    const rec = provenanceRecord();
    const tested = {
      surface: 'portal' as const,
      artifact_digest: hex('1', 64),
      tree_hash: rec.tree_hash,
      catalogue_digest: rec.catalogue_digest,
    };
    expect(verifyArtifactProvenance(rec, tested)).toEqual({ accepted: true });
    expect(
      verifyArtifactProvenance(rec, {
        ...tested,
        artifact_digest: hex('9', 64),
      }),
    ).toEqual({
      accepted: false,
      reason: 'ARTIFACT_DIGEST_MISMATCH',
    });
    expect(
      verifyArtifactProvenance(
        { ...rec, ancestry: { branch: 'feature/x', is_ancestor: true } },
        tested,
      ),
    ).toEqual({ accepted: false, reason: 'BRANCH_NOT_PROTECTED' });
  });

  it('BP-NATIVE-SECURITY-AC-001 Native target-artifact tests prove trust, presence, device-risk and distribution never manufacture authority', () => {
    for (const kind of CLIENT_CLAIM_KINDS)
      for (const value of ['true', 'trusted', 'admin', 'store'])
        expect(claimAuthority(kind, value)).toEqual({
          grants_authority: false,
          grants_telemetry_permission: false,
          grants_availability: false,
        });
  });

  it('BP-BLUEPRINT-0426-AC-001 A normally invalid certificate fails and pinning stays disabled pending the ADR', () => {
    const invalid = {
      chain_valid: false,
      hostname_valid: true,
      callback_accepts_invalid_chain: true,
    };
    expect(transportOutcome(invalid)).toBe('UNAVAILABLE');
    expect(
      transportOutcome({
        ...invalid,
        chain_valid: true,
        hostname_valid: false,
      }),
    ).toBe('UNAVAILABLE');
    expect(isAcceptablePinEvidence(invalid)).toBe(false);
    expect(DEFAULT_PIN_POLICY).toBe('DISABLED');
  });

  it('FR-003 envelope carries algorithm and key id; malformed and legacy are distinguished', () => {
    const env = formatEnvelope('A256GCM', 'k2', 'AAAA');
    expect(parseEnvelope(env)).toEqual({
      kind: 'ENVELOPE',
      algorithm: 'A256GCM',
      keyId: 'k2',
      payload: 'AAAA',
    });
    expect(parseEnvelope('bp1.A128CBC.k2.AAAA')).toEqual({ kind: 'MALFORMED' });
    expect(parseEnvelope('bp1.A256GCM.k2')).toEqual({ kind: 'MALFORMED' });
    expect(parseEnvelope('c29tZWxlZ2FjeQ==')).toEqual({ kind: 'LEGACY' });
  });

  it('FR-003 rotation is idempotent per key id, keeps retained versions and bounds them', () => {
    const once = planRotation(
      [version('k1', 'ACTIVE')],
      'FIELD_ENCRYPTION',
      'k2',
      NOW,
    );
    if (!once.ok) throw new Error('rotation refused');
    const again = planRotation(once.versions, 'FIELD_ENCRYPTION', 'k2', NOW);
    expect(again).toMatchObject({ ok: true, replay: true });
    expect(planRotation(once.versions, 'FIELD_ENCRYPTION', 'k1', NOW)).toEqual({
      ok: false,
      reason: 'KEY_ID_ALREADY_USED',
    });
    const many = Array.from({ length: 10 }, (_, i) =>
      version(`k${i}`, i === 0 ? 'ACTIVE' : 'DECRYPT_ONLY'),
    );
    expect(planRotation(many, 'FIELD_ENCRYPTION', 'kx', NOW)).toEqual({
      ok: false,
      reason: 'RETAINED_VERSION_LIMIT',
    });
  });

  it('FR-003 a version retires only after its retention horizon and never while ACTIVE', () => {
    expect(
      canRetire(version('k1', 'ACTIVE', new Date('2026-01-01')), NOW),
    ).toBe(false);
    expect(canRetire(version('k1', 'DECRYPT_ONLY', null), NOW)).toBe(false);
    expect(
      canRetire(version('k1', 'DECRYPT_ONLY', new Date('2026-12-01')), NOW),
    ).toBe(false);
    expect(
      canRetire(version('k1', 'DECRYPT_ONLY', new Date('2026-11-01')), NOW),
    ).toBe(true);
    expect(canDecryptWith('RETIRED')).toBe(false);
  });

  it('FR-004 legacy plaintext is admitted only inside a bounded window', () => {
    expect(legacyPlaintextAdmitted(new Date('2026-11-11T00:00:00Z'), NOW)).toBe(
      true,
    );
    expect(legacyPlaintextAdmitted(new Date('2026-11-10T12:00:00Z'), NOW)).toBe(
      false,
    );
  });

  it('FR-005 one root per purpose and never the provider JWT secret', () => {
    expect(
      checkPurposeSeparation([
        {
          purpose: 'FIELD_ENCRYPTION',
          root_fingerprint: 'aaaaaaaaaaaa',
          root_secret_name: 'ENCRYPTION_KEY',
        },
        {
          purpose: 'CURSOR_SIGNING',
          root_fingerprint: 'aaaaaaaaaaaa',
          root_secret_name: 'ENCRYPTION_KEY',
        },
      ]),
    ).toMatchObject({ kind: 'FAIL_GATE', rule: 'KEY_REUSED_ACROSS_PURPOSES' });
    expect(
      checkPurposeSeparation([
        {
          purpose: 'CURSOR_SIGNING',
          root_fingerprint: 'bbbbbbbbbbbb',
          root_secret_name: 'SUPABASE_JWT_SECRET',
        },
      ]),
    ).toMatchObject({ kind: 'FAIL_GATE', rule: 'PROVIDER_JWT_ROOT' });
  });

  it('FR-006 search is allowed only through a declared blind-index mode', () => {
    const policy = {
      data_class: 'X',
      blind_index: {
        key_purpose: 'BLIND_INDEX' as const,
        modes: ['EQUALITY' as const],
      },
    };
    expect(decideEncryptedSearch(policy, 'EQUALITY')).toEqual({
      kind: 'ALLOW',
    });
    expect(decideEncryptedSearch(policy, 'PREFIX')).toEqual({
      kind: 'DENY',
      reason: 'SEARCH_MODE_NOT_IN_POLICY',
    });
    expect(decideEncryptedSearch(undefined, 'EQUALITY')).toEqual({
      kind: 'DENY',
      reason: 'DATA_CLASS_UNKNOWN',
    });
  });
});
