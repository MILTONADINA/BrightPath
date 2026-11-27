import {
  CUSTODY_CLAUSE_ID,
  assertReceiptHasNoSecret,
  buildLegacyInventoryReceipt,
  classifyCredentialPresentation,
  compareWithApprovedProfile,
  evaluateCredentialAuthority,
  evaluateCredentialChannelPolicy,
  evaluateRetirementRehearsal,
  readEffectiveSecurityParameters,
  REHEARSAL_STEPS,
  ReceiptSecretRefusedError,
  scanSourcesForRetiredFields,
  verifyCustodyTrace,
  type SecurityProfileVersion,
} from './graph-session-custody-policy-helper';

const NO_EVIDENCE = {
  landedClauseIds: [] as string[],
  acceptedThreatModelIds: [] as string[],
  acceptedAdrIds: [] as string[],
};

const PROFILE: SecurityProfileVersion = {
  profileId: 'FIRST_SCHOOL_PORTAL_V1',
  version: 1,
  evidenceMaxAgeSeconds: 86400,
  parameters: {
    entries: {
      'bff.session.idle_seconds': { min: 60, max: 3600 },
      'bff.session.absolute_seconds': { min: 3600, max: 43200 },
    },
    required_provider_features: ['refresh_token_rotation'],
  },
};

describe('BPA-SESSION-CUSTODY D2 policy helper', () => {
  it('BPA-SESSION-CUSTODY D2 BP-BLUEPRINT-0153-AC-001: refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence', () => {
    const accepted = verifyCustodyTrace(
      [
        {
          source: 'trace:native-profile',
          design: 'refresh-only-secure-adapter',
          status: 'ACCEPTED',
        },
      ],
      NO_EVIDENCE,
    );
    expect(accepted.ok).toBe(false);
    expect(accepted.custodyAccepted).toBe(false);
    expect(accepted.rejected[0]).toMatchObject({
      kind: 'rejected',
      reason: 'missing_evidence',
      missing: ['clause_absent', 'threat_model_absent', 'adr_absent'],
    });

    // No profile or SDK row may be enabled while custody is not accepted.
    const channels = evaluateCredentialChannelPolicy({
      profileId: 'NATIVE_V1',
      custodyAccepted: accepted.custodyAccepted,
      nativeReleaseEnabled: true,
      operations: [
        { operationId: 'attendance.mark', channels: ['BEARER'], enabled: true },
      ],
      rows: [
        { id: 'sdk:attendance', kind: 'sdk', native: true, enabled: true },
      ],
    });
    expect(channels.ok).toBe(false);
    expect(channels.violations.map((v) => v.reason).sort()).toEqual([
      'bearer_before_custody_accepted',
      'native_release_before_custody_accepted',
      'native_row_enabled_before_custody_accepted',
    ]);

    // One authority, zero duplicate stores, cookie+Bearer ambiguous.
    expect(
      classifyCredentialPresentation({
        hasSessionCookie: true,
        hasAuthorizationHeader: true,
      }),
    ).toBe('ambiguous');
    expect(
      evaluateCredentialAuthority([
        {
          surface: 'native',
          kind: 'platform_secure_adapter',
          location: 'apps/flutter/lib/core/auth/secure_storage.dart',
          holdsProviderCredential: true,
        },
      ]).ok,
    ).toBe(true);

    // The same design stated as a proposal passes as a proposal.
    const proposal = verifyCustodyTrace(
      [
        {
          source: 'trace:native-profile',
          design: 'refresh-only-secure-adapter',
          status: 'PROPOSED',
        },
      ],
      NO_EVIDENCE,
    );
    expect(proposal.ok).toBe(true);
    expect(proposal.verdicts[0].kind).toBe('proposal');
    expect(CUSTODY_CLAUSE_ID).toBe('INV-SEC-022');
  });

  it('BPA-SESSION-CUSTODY D2 BP-BLUEPRINT-0156-AC-001: configured parameters must equal the approved security profile', () => {
    const now = new Date('2026-11-10T00:00:00Z');
    const effective = {
      ...readEffectiveSecurityParameters({
        BFF_IDLE_TIMEOUT_SECONDS: '3600',
        BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
      }),
      // one unbound constant: configured with no approved entry
      'bff.provider.timeout_ms': { value: 10000, origin: 'env' as const },
    };
    const refused = compareWithApprovedProfile({
      effective,
      profile: PROFILE,
      providerEvidence: [],
      now,
    });
    expect(refused.ok).toBe(false);
    expect(refused.unbound).toEqual(['bff.provider.timeout_ms']);
    expect(refused.unsupportedFeatures).toEqual(['refresh_token_rotation']);

    const passed = compareWithApprovedProfile({
      effective: readEffectiveSecurityParameters({
        BFF_IDLE_TIMEOUT_SECONDS: '3600',
        BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
      }),
      profile: PROFILE,
      providerEvidence: [
        { feature: 'refresh_token_rotation', evidenceId: 'LB-31-receipt-1' },
      ],
      now,
    });
    expect(passed.ok).toBe(true);
    expect(passed.profileVersion).toBe(1);
    expect(passed.profileId).toBe('FIRST_SCHOOL_PORTAL_V1');
  });

  it('BPA-SESSION-CUSTODY D2 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001: redacted inventory, rehearsed removal and restore, no secret in receipts', () => {
    const canary = 'CANARY-$2b$12$abcdefghijklmnopqrstuv';
    const { receipt, digest } = buildLegacyInventoryReceipt({
      runId: '00000000-0000-4000-8000-000000000034',
      now: new Date('2026-11-10T00:00:00Z'),
      tableRlsEnabled: true,
      canaries: [canary],
      facts: [
        {
          column: 'password_hash',
          present: true,
          nonNullCount: 3,
          privileges: [],
        },
        {
          column: 'two_factor_secret',
          present: true,
          nonNullCount: 0,
          privileges: [{ grantee: 'postgres', privilege: 'SELECT' }],
        },
      ],
    });
    const text = JSON.stringify(receipt);
    expect(text).not.toContain(canary);
    expect(receipt.columns.map((c) => c.non_null_count)).toEqual([3, 0]);
    expect(receipt.threat.assessment).toBe('SERVER_ONLY');
    expect(digest).toMatch(/^sha256:[0-9a-f]{64}$/);

    // A canary that reaches a receipt is refused, never redacted.
    expect(() => assertReceiptHasNoSecret({ note: canary }, [canary])).toThrow(
      ReceiptSecretRefusedError,
    );

    const rehearsal = evaluateRetirementRehearsal(
      REHEARSAL_STEPS.map((step, i) => ({
        step,
        completed_at: `2026-11-10T00:0${i}:00Z`,
        artifact_digest: `sha256:${'a'.repeat(64)}`,
      })),
    );
    expect(rehearsal.ok).toBe(true);

    expect(
      scanSourcesForRetiredFields([
        {
          path: 'backend/src/users/users.service.ts',
          content: 'select: { password_hash: true }',
        },
      ]),
    ).toHaveLength(1);
  });
});
