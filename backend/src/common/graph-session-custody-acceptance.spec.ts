/**
 * BPA-SESSION-CUSTODY D5 - adverse, mutation and mixed-version acceptance.
 * Each case pins one enforcement boundary of SC-003 so that reverting it makes
 * the case fail (missing-evidence check, single-authority check, profile
 * comparison, receipt secret filter, column removal).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assertReceiptHasNoSecret,
  buildLegacyInventoryReceipt,
  compareWithApprovedProfile,
  evaluateColumnDropReadiness,
  evaluateCredentialAuthority,
  evaluateCredentialChannelPolicy,
  evaluateRetirementRehearsal,
  parseSecurityProfileParameters,
  prismaModelFields,
  readEffectiveSecurityParameters,
  ReceiptSecretRefusedError,
  REHEARSAL_STEPS,
  verifyCustodyTrace,
  type SecurityProfileVersion,
} from './graph-session-custody-policy-helper';

const NOW = new Date('2026-11-10T00:00:00Z');

describe('BPA-SESSION-CUSTODY D5 acceptance', () => {
  it('BPA-SESSION-CUSTODY D5 BP-BLUEPRINT-0153-AC-001: refresh-only custody cannot be recorded as accepted without INV-SEC-022 evidence', () => {
    const design = 'refresh-only-secure-adapter';
    // Adverse: each single missing piece of evidence still rejects.
    const pieces = {
      landedClauseIds: ['INV-SEC-022'],
      acceptedThreatModelIds: ['TM-1'],
      acceptedAdrIds: ['ADR-X'],
    };
    for (const drop of [
      'landedClauseIds',
      'acceptedThreatModelIds',
      'acceptedAdrIds',
    ] as const) {
      const registry = { ...pieces, [drop]: [] };
      const t = verifyCustodyTrace(
        [
          {
            source: 'receipt:r1',
            design,
            status: 'ACCEPTED',
            evidenceIds: ['TM-1', 'ADR-X'],
          },
        ],
        registry,
      );
      expect(t.ok).toBe(false);
      expect(t.custodyAccepted).toBe(false);
    }
    // Mixed version: an older trace that omits the field is "no claim"; a newer
    // one that relabels the proposal as accepted is rejected in the same run.
    const mixed = verifyCustodyTrace(
      [
        { source: 'trace:v1', design },
        { source: 'trace:v2', design, status: 'ACCEPTED' },
      ],
      { landedClauseIds: [], acceptedThreatModelIds: [], acceptedAdrIds: [] },
    );
    expect(mixed.verdicts.map((v) => v.kind)).toEqual(['no_claim', 'rejected']);
    // The rejection keeps every Bearer-class operation and native row disabled.
    const channels = evaluateCredentialChannelPolicy({
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      custodyAccepted: mixed.custodyAccepted,
      nativeReleaseEnabled: false,
      operations: [
        {
          operationId: 'session.current',
          channels: ['BFF_SESSION'],
          enabled: true,
        },
      ],
      rows: [{ id: 'sdk:native', kind: 'sdk', native: true, enabled: true }],
    });
    expect(channels.violations).toEqual([
      {
        subject: 'sdk:native',
        reason: 'native_row_enabled_before_custody_accepted',
      },
    ]);
    // Single authority holds whatever is proposed.
    const stores = evaluateCredentialAuthority([
      {
        surface: 'native',
        kind: 'platform_secure_adapter',
        location: 'a',
        holdsProviderCredential: true,
      },
      {
        surface: 'native',
        kind: 'queued_mutation_body',
        location: 'b',
        holdsProviderCredential: true,
      },
    ]);
    expect(stores.ok).toBe(false);
    expect(stores.authorityCount.native).toBe(1);
  });

  it('BPA-SESSION-CUSTODY D5 BP-BLUEPRINT-0156-AC-001: configured parameters must equal the approved security profile', () => {
    const v1: SecurityProfileVersion = {
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      version: 1,
      evidenceMaxAgeSeconds: 600,
      parameters: {
        entries: { 'bff.session.idle_seconds': { min: 60, max: 3600 } },
        required_provider_features: [],
      },
    };
    const v2: SecurityProfileVersion = {
      ...v1,
      version: 2,
      parameters: {
        entries: { 'bff.session.idle_seconds': { min: 60, max: 1800 } },
        required_provider_features: ['refresh_reuse_window'],
      },
    };
    const effective = readEffectiveSecurityParameters({
      BFF_IDLE_TIMEOUT_SECONDS: '3600',
    });
    // Mixed version: the same environment passes v1 and fails v2.
    expect(
      compareWithApprovedProfile({
        effective,
        profile: v1,
        providerEvidence: [],
        now: NOW,
      }).ok,
    ).toBe(true);
    const against2 = compareWithApprovedProfile({
      effective,
      profile: v2,
      providerEvidence: [],
      now: NOW,
    });
    expect(against2).toMatchObject({
      ok: false,
      profileVersion: 2,
      outOfSet: ['bff.session.idle_seconds'],
      unsupportedFeatures: ['refresh_reuse_window'],
    });
    // Adverse: a stored profile with an extension key never parses.
    expect(
      parseSecurityProfileParameters({
        ...v1.parameters,
        notes: 'example values',
      }).ok,
    ).toBe(false);
    // Adverse: a receipt older than evidence_max_age_seconds backs no activation.
    expect(
      compareWithApprovedProfile({
        effective,
        profile: v1,
        providerEvidence: [],
        evidenceCreatedAt: new Date(NOW.getTime() - 601_000),
        now: NOW,
      }).evidenceStale,
    ).toBe(true);
  });

  it('BPA-SESSION-CUSTODY D5 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001: redacted inventory, rehearsed removal and restore, no secret in receipts', () => {
    const canary = 'bp34-canary-JBSWY3DPEHPK3PXP';
    const { receipt } = buildLegacyInventoryReceipt({
      runId: '00000000-0000-4000-8000-000000000005',
      now: NOW,
      tableRlsEnabled: true,
      canaries: [canary],
      facts: [
        {
          column: 'password_hash',
          present: true,
          nonNullCount: 2,
          privileges: [],
        },
        {
          column: 'two_factor_secret',
          present: false,
          nonNullCount: null,
          privileges: [],
        },
      ],
    });
    expect(JSON.stringify(receipt)).not.toContain(canary);
    expect(() =>
      assertReceiptHasNoSecret({ ...receipt, debug: canary }, [canary]),
    ).toThrow(ReceiptSecretRefusedError);
    // Restore without re-applied quarantine is not a green rehearsal.
    const partial = evaluateRetirementRehearsal(
      REHEARSAL_STEPS.filter((s) => s !== 'quarantine_reapplied').map(
        (step) => ({
          step,
          completed_at: NOW.toISOString(),
          artifact_digest: `sha256:${'c'.repeat(64)}`,
        }),
      ),
    );
    expect(partial.ok).toBe(false);
    expect(
      evaluateColumnDropReadiness({
        rehearsal: partial,
        verifiedBackupId: 'b1',
        quarantineApplied: true,
        releasesWithZeroReaders: 1,
        sourceReaderCount: 0,
      }).blockers,
    ).toEqual(['rehearsal_not_green']);
    // Column removal from the generated Prisma contract.
    const schema = readFileSync(
      join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
      'utf8',
    );
    const fields = prismaModelFields(schema, 'public_users');
    expect(fields).not.toContain('password_hash');
    expect(fields).not.toContain('two_factor_secret');
  });
});
