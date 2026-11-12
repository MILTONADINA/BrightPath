// Feature 35 rows US-35.6, FR-016, FR-017, FR-018 (coexistence and recovery).
// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  type BackfillRow,
  type ClientIdentity,
  type ClientSupportPolicy,
  type CompatibilityCombination,
  type MigrationStep,
  type RecoveryCandidate,
  type SchemaState,
  CLIENT_VERSION_UNSUPPORTED,
  combinationKey,
  evaluateClientCompatibility,
  evaluateCompatibilityMatrix,
  evaluateMigrationPlan,
  runBackfillBatch,
  selectRecovery,
  startBackfill,
  strictConstraintsMayActivate,
} from './release-coexistence.helper';
import {
  type FreshnessInput,
  evaluateContractFreshness,
} from './client-contract-symmetry.helper';
import { sha256Digest } from './graph-surface-contracts-policy-helper';
import { ERROR_STATUS_MAP, ErrorCode } from './errors/error-codes';

const NOW = new Date('2026-11-10T12:00:00.000Z');
const POLICY: ClientSupportPolicy = {
  policyVersion: '1',
  policyDigest: sha256Digest('policy-1'),
  effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
  expiresAt: new Date('2026-12-01T00:00:00.000Z'),
  entries: [
    {
      kind: 'web',
      platform: 'web',
      channel: 'stable',
      minSupportedBuild: 41,
      latestBuild: 42,
      deprecatedBelowBuild: 42,
      deprecatedSince: new Date('2026-11-05T00:00:00.000Z'),
      sunsetAt: new Date('2026-11-20T00:00:00.000Z'),
      migrationGuideUrl: 'https://docs.example.test/upgrade',
      updateTarget: 'reload',
    },
    {
      kind: 'native',
      platform: 'android',
      channel: 'stable',
      minSupportedBuild: 100,
      latestBuild: 120,
      updateTarget: 'play-store',
    },
  ],
};
const WEB_OLD: ClientIdentity = {
  kind: 'web',
  platform: 'web',
  channel: 'stable',
  build: 41,
};
const WEB_NEW: ClientIdentity = {
  kind: 'web',
  platform: 'web',
  channel: 'stable',
  build: 42,
};
const WEB_STALE: ClientIdentity = {
  kind: 'web',
  platform: 'web',
  channel: 'stable',
  build: 30,
};
const NATIVE_OFFLINE: ClientIdentity = {
  kind: 'native',
  platform: 'android',
  channel: 'stable',
  build: 90,
};

describe('BPA-SURFACE-CONTRACTS D3', () => {
  it('BP-RELEASE-AC-009: old/new clients across every supported server, schema and profile state', () => {
    const clients = [WEB_OLD, WEB_NEW, WEB_STALE, NATIVE_OFFLINE];
    const states: SchemaState[] = [
      'pre_expand',
      'expanded',
      'backfilled',
      'contracted',
    ];
    const combos: CompatibilityCombination[] = [];
    for (const client of clients)
      for (const schemaState of states)
        for (const serverVersion of ['1.1.0', '1.2.0']) {
          combos.push({
            client,
            serverVersion,
            schemaState,
            profileId: 'FIRST_SCHOOL_PORTAL_V1',
            scenario:
              client === NATIVE_OFFLINE
                ? 'offline-return-after-window'
                : 'online',
          });
        }
    // Old client works until contract; out-of-window clients are always refused.
    const supported = (c: CompatibilityCombination) =>
      evaluateClientCompatibility(c.client, POLICY, NOW).outcome !==
        'unsupported' &&
      !(c.client.build < 42 && c.schemaState === 'contracted');
    const evidence = combos.map((c) => ({
      combinationKey: combinationKey(c),
      expected: supported(c) ? ('supported' as const) : ('refused' as const),
      observed: supported(c) ? ('passed' as const) : ('refused' as const),
    }));
    expect(
      evaluateCompatibilityMatrix(combos, supported, evidence).activatable,
    ).toBe(true);
    const gap = evaluateCompatibilityMatrix(
      combos,
      supported,
      evidence.slice(1),
    );
    expect(gap.activatable).toBe(false);
    expect(gap.findings[0].subject).toMatch(/:missing$/);
    const wrong = evidence.map((e, i) =>
      i === 0 ? { ...e, observed: 'failed' as const } : e,
    );
    expect(
      evaluateCompatibilityMatrix(combos, supported, wrong).activatable,
    ).toBe(false);

    const refused = evaluateClientCompatibility(NATIVE_OFFLINE, POLICY, NOW);
    expect(refused).toEqual({
      outcome: 'unsupported',
      status: 426,
      code: 'CLIENT.VERSION.UNSUPPORTED',
      retryable: false,
      safeDetails: { minimumSupportedBuild: 100, updateTarget: 'play-store' },
      nativePresentation: 'log_only',
      offlineQueue: 'locked',
    });
    const recovery = selectRecovery({
      candidates: [
        {
          manifestDigest: sha256Digest('lkg'),
          admittedAt: NOW,
          securityFloor: 3,
          schemaStates: ['expanded', 'backfilled'],
          supportsClient: () => true,
        },
      ],
      currentSchemaState: 'backfilled',
      currentSecurityFloor: 3,
      activeClients: [WEB_OLD, WEB_NEW],
      pointOfNoReturnPassed: false,
      rehearsals: {
        beforePointOfNoReturn: 'reh-1',
        afterPointOfNoReturn: 'reh-2',
      },
    });
    expect(recovery).toMatchObject({
      action: 'rollback',
      manifestDigest: sha256Digest('lkg'),
    });
  });

  it('BP-BLUEPRINT-0004-R01-AC-001: coexistence: stale TypeScript derivation fails, regeneration preserves semantics', () => {
    const v1 = sha256Digest('openapi-1');
    const v2 = sha256Digest('openapi-2');
    const proj = (language: 'typescript' | 'dart', source: string) => ({
      language,
      sourceOpenapiDigest: source,
      generator: language === 'dart' ? 'openapi-generator' : 'derive',
      generatorVersion: language === 'dart' ? '7.20.0' : '1.0.0',
      checkedInDigest: sha256Digest(`${language}-${source}`),
      reproducedDigest: sha256Digest(`${language}-${source}`),
    });
    const input = (tsSource: string): FreshnessInput => ({
      checkedInOpenapiDigest: v2,
      exportedOpenapiDigest: v2,
      pins: [
        { language: 'typescript', generator: 'derive', version: '1.0.0' },
        { language: 'dart', generator: 'openapi-generator', version: '7.20.0' },
      ],
      projections: [proj('typescript', tsSource), proj('dart', v2)],
    });
    expect(evaluateContractFreshness(input(v1)).findings).toEqual([
      { reason: 'contract_projection_stale', subject: 'typescript:source' },
    ]);
    expect(evaluateContractFreshness(input(v2)).fresh).toBe(true);
    // Old client keeps working against the regenerated server in the coexistence window.
    expect(evaluateClientCompatibility(WEB_OLD, POLICY, NOW).outcome).toBe(
      'deprecated',
    );
  });

  it('BP-BLUEPRINT-0072-R01-AC-001: expand/backfill/contract states and destructive cleanup before retirement', () => {
    const steps: MigrationStep[] = [
      {
        file: '20261110120000_35_expand.sql',
        phase: 'expand',
        destructive: false,
        remainingReaders: 0,
      },
      {
        file: '20261110130000_35_backfill.sql',
        phase: 'backfill',
        destructive: false,
        remainingReaders: 0,
      },
      {
        file: '20261110140000_35_contract.sql',
        phase: 'contract',
        destructive: true,
        remainingReaders: 0,
        rehearsalReceipt: 'restore-reh-1',
      },
    ];
    const premature = evaluateMigrationPlan({
      steps,
      oldClientRetired: false,
      unresolvedBackfillRows: 0,
    });
    expect(premature.admitted).toBe(false);
    expect(premature.findings).toEqual([
      {
        reason: 'migration_contract_premature',
        subject: '20261110140000_35_contract.sql:old-client-active',
      },
    ]);
    const ready = evaluateMigrationPlan({
      steps,
      oldClientRetired: true,
      unresolvedBackfillRows: 0,
    });
    expect(ready).toMatchObject({
      admitted: true,
      pointOfNoReturn: '20261110140000_35_contract.sql',
    });

    const lkg: RecoveryCandidate = {
      manifestDigest: sha256Digest('pre'),
      admittedAt: NOW,
      securityFloor: 2,
      schemaStates: ['expanded', 'backfilled'],
      supportsClient: () => true,
    };
    const rehearsals = {
      beforePointOfNoReturn: 'reh-before',
      afterPointOfNoReturn: 'reh-after',
    };
    const before = selectRecovery({
      candidates: [lkg],
      currentSchemaState: 'backfilled',
      currentSecurityFloor: 2,
      activeClients: [WEB_NEW],
      pointOfNoReturnPassed: false,
      rehearsals,
    });
    expect(before.action).toBe('rollback');
    const after = selectRecovery({
      candidates: [lkg],
      currentSchemaState: 'contracted',
      currentSecurityFloor: 2,
      activeClients: [WEB_NEW],
      pointOfNoReturnPassed: true,
      rehearsals,
      forwardFix: {
        manifestDigest: sha256Digest('fix'),
        rehearsalReceipt: 'reh-fwd',
      },
    });
    expect(after).toMatchObject({
      action: 'forward',
      manifestDigest: sha256Digest('fix'),
    });
  });

  it('BP-BLUEPRINT-0073-R01-AC-001: interrupted tenant-bounded backfill leaves ambiguous rows unresolved', () => {
    const rows: BackfillRow[] = [
      { id: 'r01', tenantId: 't1', ambiguity: null },
      { id: 'r02', tenantId: 't1', ambiguity: 'currency' },
      { id: 'r03', tenantId: 't1', ambiguity: null },
      { id: 'r04', tenantId: 't1', ambiguity: 'timezone' },
      { id: 'r05', tenantId: 't2', ambiguity: null },
    ];
    const first = runBackfillBatch(startBackfill('t1'), rows, 2); // then "interrupted"
    expect(first.state).toMatchObject({
      cursor: 'r02',
      complete: false,
      resolved: ['r01'],
    });
    expect(first.findings).toEqual([
      { reason: 'backfill_out_of_tenant', subject: 'r05' },
    ]);
    expect(strictConstraintsMayActivate([first.state])).toBe(false);

    const retried = runBackfillBatch(first.state, rows, 2);
    const again = runBackfillBatch(retried.state, rows, 2);
    expect(again.state.resolved).toEqual(['r01', 'r03']);
    expect(again.state.unresolved).toEqual([
      { id: 'r02', ambiguity: 'currency' },
      { id: 'r04', ambiguity: 'timezone' },
    ]);
    expect(again.state.complete).toBe(true);
    expect(strictConstraintsMayActivate([again.state])).toBe(false);
    expect(
      evaluateMigrationPlan({
        steps: [
          {
            file: '20261110140000_35_contract.sql',
            phase: 'contract',
            destructive: true,
            remainingReaders: 0,
            rehearsalReceipt: 'r',
          },
        ],
        oldClientRetired: true,
        unresolvedBackfillRows: again.state.unresolved.length,
      }).findings[0].subject,
    ).toMatch(/unresolved-backfill$/);
  });
});

describe('FR-016 versioned compatibility window and typed upgrade-required', () => {
  it('supports in-window, deprecates with headers, refuses out-of-window and fails closed on an expired policy', () => {
    expect(evaluateClientCompatibility(WEB_NEW, POLICY, NOW)).toEqual({
      outcome: 'supported',
    });
    const dep = evaluateClientCompatibility(WEB_OLD, POLICY, NOW);
    expect(dep.outcome).toBe('deprecated');
    if (dep.outcome === 'deprecated') {
      expect(Object.keys(dep.headers).sort()).toEqual([
        'Deprecation',
        'Link',
        'Sunset',
      ]);
    }
    expect(evaluateClientCompatibility(WEB_STALE, POLICY, NOW)).toMatchObject({
      outcome: 'unsupported',
      nativePresentation: 'not_applicable',
    });
    expect(
      evaluateClientCompatibility(
        WEB_NEW,
        POLICY,
        new Date('2027-01-01T00:00:00.000Z'),
      ).outcome,
    ).toBe('unsupported');
    expect(
      evaluateClientCompatibility({ ...WEB_NEW, channel: 'beta' }, POLICY, NOW)
        .outcome,
    ).toBe('unsupported');
    expect(CLIENT_VERSION_UNSUPPORTED).toEqual({
      status: 426,
      code: 'CLIENT.VERSION.UNSUPPORTED',
      retryable: false,
    });
  });
});

describe('FR-017 expand, backfill, contract ordering', () => {
  it('refuses out-of-order phases, destructive expand, remaining readers and unrehearsed contract', () => {
    const v = evaluateMigrationPlan({
      steps: [
        {
          file: '20261110120000_a.sql',
          phase: 'backfill',
          destructive: false,
          remainingReaders: 0,
        },
        {
          file: '20261110130000_b.sql',
          phase: 'expand',
          destructive: true,
          remainingReaders: 0,
        },
        {
          file: '20261110140000_c.sql',
          phase: 'contract',
          destructive: true,
          remainingReaders: 2,
        },
      ],
      oldClientRetired: true,
      unresolvedBackfillRows: 0,
    });
    expect(v.findings.map((f) => f.subject)).toEqual([
      '20261110130000_b.sql:expand',
      '20261110130000_b.sql:destructive-in-expand',
      '20261110140000_c.sql:readers=2',
      '20261110140000_c.sql',
    ]);
    expect(
      evaluateMigrationPlan({
        steps: [
          {
            file: '20261110130000_b.sql',
            phase: 'expand',
            destructive: false,
            remainingReaders: 0,
          },
          {
            file: '20261110120000_a.sql',
            phase: 'backfill',
            destructive: false,
            remainingReaders: 0,
          },
        ],
        oldClientRetired: false,
        unresolvedBackfillRows: 0,
      }).findings[0].subject,
    ).toBe('file-order');
  });
});

describe('FR-018 recovery never routes incompatible clients or lowers a floor', () => {
  const rehearsals = { beforePointOfNoReturn: 'a', afterPointOfNoReturn: 'b' };
  it('skips lower-floor and incompatible sets, halts without rehearsal', () => {
    const low: RecoveryCandidate = {
      manifestDigest: sha256Digest('low'),
      admittedAt: NOW,
      securityFloor: 1,
      schemaStates: ['expanded'],
      supportsClient: () => true,
    };
    const incompatible: RecoveryCandidate = {
      manifestDigest: sha256Digest('inc'),
      admittedAt: NOW,
      securityFloor: 5,
      schemaStates: ['expanded'],
      supportsClient: (c) => c.build >= 50,
    };
    const v = selectRecovery({
      candidates: [low, incompatible],
      currentSchemaState: 'expanded',
      currentSecurityFloor: 3,
      activeClients: [WEB_NEW],
      pointOfNoReturnPassed: false,
      rehearsals,
    });
    expect(v.action).toBe('halt');
    expect(v.findings.map((f) => f.reason)).toEqual([
      'recovery_floor_lowered',
      'recovery_incompatible',
      'recovery_rehearsal_missing',
    ]);
    const noReh = selectRecovery({
      candidates: [],
      currentSchemaState: 'expanded',
      currentSecurityFloor: 0,
      activeClients: [],
      pointOfNoReturnPassed: false,
      rehearsals: {},
    });
    expect(noReh.action).toBe('halt');
    const unrehearsedForward = selectRecovery({
      candidates: [],
      currentSchemaState: 'contracted',
      currentSecurityFloor: 0,
      activeClients: [],
      pointOfNoReturnPassed: true,
      rehearsals,
      forwardFix: { manifestDigest: sha256Digest('f') },
    });
    expect(unrehearsedForward.action).toBe('halt');
  });
});

describe('US-35.6 old and new clients coexist and recovery is rehearsed', () => {
  it('old and new clients run against expand and backfill; contract before old-client retirement is refused', () => {
    for (const client of [WEB_OLD, WEB_NEW]) {
      expect(evaluateClientCompatibility(client, POLICY, NOW).outcome).not.toBe(
        'unsupported',
      );
    }
    const plan = (oldClientRetired: boolean) =>
      evaluateMigrationPlan({
        steps: [
          {
            file: '20261110120000_35_expand.sql',
            phase: 'expand',
            destructive: false,
            remainingReaders: 0,
          },
          {
            file: '20261110130000_35_backfill.sql',
            phase: 'backfill',
            destructive: false,
            remainingReaders: 0,
          },
          {
            file: '20261110140000_35_contract.sql',
            phase: 'contract',
            destructive: true,
            remainingReaders: 0,
            rehearsalReceipt: 'reh',
          },
        ],
        oldClientRetired,
        unresolvedBackfillRows: 0,
      });
    expect(plan(false).admitted).toBe(false);
    expect(plan(true).admitted).toBe(true);
  });

  it('the upgrade-required outcome is the one registered code and status', () => {
    expect(ErrorCode.CLIENT_VERSION_UNSUPPORTED).toBe(
      CLIENT_VERSION_UNSUPPORTED.code,
    );
    expect(ERROR_STATUS_MAP[ErrorCode.CLIENT_VERSION_UNSUPPORTED]).toBe(
      CLIENT_VERSION_UNSUPPORTED.status,
    );
  });
});
