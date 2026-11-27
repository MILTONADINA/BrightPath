// Feature 35 rows FR-016, FR-017, FR-018 of BP-RELEASE-COEXISTENCE-001.
import {
  type ClientIdentity,
  type ClientSupportPolicy,
  type CompatibilityCombination,
  type RecoveryCandidate,
  combinationKey,
  evaluateClientCompatibility,
  evaluateCompatibilityMatrix,
  evaluateMigrationPlan,
  evaluateVersionBounds,
  type VersionBounds,
  type VersionSet,
  runBackfillBatch,
  selectRecovery,
  startBackfill,
  strictConstraintsMayActivate,
} from './release-coexistence.helper';
import { sha256Digest } from './graph-surface-contracts-policy-helper';

const NOW = new Date('2026-11-10T12:00:00.000Z');
const POLICY: ClientSupportPolicy = {
  policyVersion: '7',
  policyDigest: sha256Digest('p7'),
  effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
  expiresAt: new Date('2026-12-01T00:00:00.000Z'),
  entries: [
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
const droid = (build: number): ClientIdentity => ({
  kind: 'native',
  platform: 'android',
  channel: 'stable',
  build,
});

describe('BP-RELEASE-COEXISTENCE-001 FR-016: min/max compatible window, offline return and rollout lag', () => {
  it('BP-RELEASE-COEXISTENCE-001 FR-016: bounds are inclusive, offline return after the window is refused with the typed outcome, and the matrix proves old/new x old/new', () => {
    expect(evaluateClientCompatibility(droid(100), POLICY, NOW).outcome).toBe(
      'supported',
    );
    expect(evaluateClientCompatibility(droid(120), POLICY, NOW).outcome).toBe(
      'supported',
    );
    // store rollout lag: a build newer than the latest published one is refused
    expect(evaluateClientCompatibility(droid(121), POLICY, NOW).outcome).toBe(
      'unsupported',
    );
    // offline device returns after the window: below minimum
    expect(evaluateClientCompatibility(droid(99), POLICY, NOW)).toEqual({
      outcome: 'unsupported',
      status: 426,
      code: 'CLIENT.VERSION.UNSUPPORTED',
      retryable: false,
      safeDetails: { minimumSupportedBuild: 100, updateTarget: 'play-store' },
      nativePresentation: 'log_only',
      offlineQueue: 'locked',
    });
    // policy window itself is bounded: before effectiveFrom and at expiry
    expect(
      evaluateClientCompatibility(
        droid(110),
        POLICY,
        new Date('2026-10-31T23:59:59.000Z'),
      ).outcome,
    ).toBe('unsupported');
    expect(
      evaluateClientCompatibility(droid(110), POLICY, POLICY.expiresAt).outcome,
    ).toBe('unsupported');
    // tampered (non-content-addressed) policy digest fails closed
    expect(
      evaluateClientCompatibility(
        droid(110),
        { ...POLICY, policyDigest: 'latest' },
        NOW,
      ).outcome,
    ).toBe('unsupported');

    const combos: CompatibilityCombination[] = [];
    for (const build of [99, 100, 120])
      for (const schemaState of ['expanded', 'contracted'] as const)
        for (const scenario of ['steady', 'offline-return', 'rollout-lag'])
          combos.push({
            client: droid(build),
            serverVersion: 'srv-2',
            schemaState,
            profileId: 'p1',
            scenario,
          });
    const supported = (c: CompatibilityCombination) =>
      evaluateClientCompatibility(c.client, POLICY, NOW).outcome ===
      'supported';
    const evidence = combos.map((c) => ({
      combinationKey: combinationKey(c),
      expected: supported(c) ? ('supported' as const) : ('refused' as const),
      observed: supported(c) ? ('passed' as const) : ('refused' as const),
    }));
    expect(evaluateCompatibilityMatrix(combos, supported, evidence)).toEqual({
      activatable: true,
      findings: [],
    });
    // an old client observed passing where it must be refused blocks activation
    const bad = evidence.map((e, i) =>
      i === 0 ? { ...e, observed: 'passed' as const } : e,
    );
    const r = evaluateCompatibilityMatrix(combos, supported, bad);
    expect(r.activatable).toBe(false);
    expect(r.findings).toHaveLength(1);
    // a missing combination blocks activation too
    expect(
      evaluateCompatibilityMatrix(combos, supported, evidence.slice(1))
        .activatable,
    ).toBe(false);
  });
  it('BP-RELEASE-COEXISTENCE-001 FR-016: min/max bounds for server, web, native, API, SDK, database and manifest reject any out-of-range component', () => {
    const rng = (min: string, max: string) => ({ min, max });
    const bounds: VersionBounds = {
      server: rng('2.0.0', '2.9.9'),
      web: rng('5.1', '5.4'),
      native: rng('100', '120'),
      api: rng('1', '2'),
      sdk: rng('3.0.0', '3.2.0'),
      database: rng('20260101', '20261110'),
      manifest: rng('7', '9'),
    };
    const ok: VersionSet = {
      server: '2.5.1',
      web: '5.4',
      native: '100',
      api: '2',
      sdk: '3.1.0',
      database: '20261110',
      manifest: '8',
    };
    expect(evaluateVersionBounds(bounds, ok)).toEqual({
      compatible: true,
      findings: [],
    });
    const cases: [keyof VersionSet, string, string][] = [
      ['server', '1.9.9', 'below-min'],
      ['web', '5.5', 'above-max'],
      ['native', '99', 'below-min'],
      ['api', '3', 'above-max'],
      ['sdk', '2.9.9', 'below-min'],
      ['database', '20261111', 'above-max'],
      ['manifest', '10', 'above-max'],
    ];
    for (const [component, version, why] of cases) {
      const r = evaluateVersionBounds(bounds, { ...ok, [component]: version });
      expect(r.compatible).toBe(false);
      expect(r.findings).toHaveLength(1);
      expect(r.findings[0].subject).toBe(`${component}:${why}`);
    }
    // malformed version and inverted bound fail closed
    expect(
      evaluateVersionBounds(bounds, { ...ok, sdk: 'latest' }).compatible,
    ).toBe(false);
    expect(
      evaluateVersionBounds({ ...bounds, api: rng('3', '1') }, ok).compatible,
    ).toBe(false);
  });
});

describe('BP-RELEASE-COEXISTENCE-001 FR-017: expand, backfill, contract and ambiguous rows', () => {
  const step = (file: string, phase: 'expand' | 'backfill' | 'contract') => ({
    file,
    phase,
    destructive: phase === 'contract',
    remainingReaders: 0,
    rehearsalReceipt: phase === 'contract' ? 'rcpt' : undefined,
  });
  it('BP-RELEASE-COEXISTENCE-001 FR-017: destructive cleanup before old-client retirement fails admission and ambiguous rows stay unresolved without early strict constraints', () => {
    const steps = [
      step('20261110120000_a.sql', 'expand'),
      step('20261110130000_b.sql', 'backfill'),
      step('20261110140000_c.sql', 'contract'),
    ];
    const ok = evaluateMigrationPlan({
      steps,
      oldClientRetired: true,
      unresolvedBackfillRows: 0,
    });
    expect(ok).toMatchObject({
      admitted: true,
      pointOfNoReturn: '20261110140000_c.sql',
    });
    const early = evaluateMigrationPlan({
      steps,
      oldClientRetired: false,
      unresolvedBackfillRows: 0,
    });
    expect(early.admitted).toBe(false);
    expect(early.findings.map((f) => f.reason)).toEqual([
      'migration_contract_premature',
    ]);

    // tenant-bounded, interrupted and retried backfill
    const rows = [
      { id: 'r1', tenantId: 't1', ambiguity: null },
      { id: 'r2', tenantId: 't1', ambiguity: 'currency' as const },
      { id: 'r3', tenantId: 't1', ambiguity: 'timezone' as const },
      { id: 'r4', tenantId: 't2', ambiguity: null },
      { id: 'r5', tenantId: 't1', ambiguity: 'identity' as const },
    ];
    const first = runBackfillBatch(startBackfill('t1'), rows, 2);
    expect(first.state.complete).toBe(false);
    expect(first.findings.map((f) => f.subject)).toEqual(['r4']);
    // retry of the interrupted batch changes nothing twice
    const retry = runBackfillBatch(first.state, rows.slice(0, 2), 2);
    expect(retry.state.resolved).toEqual(['r1']);
    expect(retry.state.unresolved).toEqual(first.state.unresolved);
    const done = runBackfillBatch(first.state, rows, 2);
    expect(done.state.complete).toBe(true);
    expect(done.state.unresolved.map((u) => u.ambiguity)).toEqual([
      'currency',
      'timezone',
      'identity',
    ]);
    expect(done.state.resolved).toEqual(['r1']);
    expect(strictConstraintsMayActivate([first.state])).toBe(false);
    expect(strictConstraintsMayActivate([done.state])).toBe(false);
    // unresolved rows also block the contract step
    const blocked = evaluateMigrationPlan({
      steps,
      oldClientRetired: true,
      unresolvedBackfillRows: done.state.unresolved.length,
    });
    expect(blocked.findings.map((f) => f.subject)).toEqual([
      '20261110140000_c.sql:unresolved-backfill',
    ]);
    // only a clean complete backfill allows strict constraints
    const clean = runBackfillBatch(startBackfill('t1'), [rows[0]], 5);
    expect(strictConstraintsMayActivate([clean.state])).toBe(true);
  });
});

describe('BP-RELEASE-COEXISTENCE-001 FR-018: last-known-good or rehearsed forward recovery', () => {
  const rehearsals = { beforePointOfNoReturn: 'a', afterPointOfNoReturn: 'b' };
  const cand = (
    name: string,
    at: string,
    floor: number,
    min: number,
  ): RecoveryCandidate => ({
    manifestDigest: sha256Digest(name),
    admittedAt: new Date(at),
    securityFloor: floor,
    schemaStates: ['expanded'],
    supportsClient: (c) => c.build >= min,
  });
  it('BP-RELEASE-COEXISTENCE-001 FR-018: rollback picks the newest compatible content-addressed set, never lowers the floor, and forward recovery needs a rehearsal after the point of no return', () => {
    const base = {
      currentSchemaState: 'expanded' as const,
      currentSecurityFloor: 3,
      activeClients: [droid(110)],
      rehearsals,
    };
    const lowerFloor = cand('floor', '2026-11-09T00:00:00Z', 2, 0);
    const incompatible = cand('inc', '2026-11-08T00:00:00Z', 5, 200);
    const older = cand('older', '2026-11-01T00:00:00Z', 3, 100);
    const newer = cand('newer', '2026-11-05T00:00:00Z', 4, 100);
    const rb = selectRecovery({
      ...base,
      candidates: [lowerFloor, incompatible, older, newer],
      pointOfNoReturnPassed: false,
    });
    expect(rb).toMatchObject({
      action: 'rollback',
      manifestDigest: sha256Digest('newer'),
    });
    expect(rb.findings.map((f) => f.reason).sort()).toEqual([
      'recovery_floor_lowered',
      'recovery_incompatible',
    ]);
    // only floor-lowering / incompatible sets: never rollback to them
    const none = selectRecovery({
      ...base,
      candidates: [lowerFloor, incompatible],
      pointOfNoReturnPassed: false,
    });
    expect(none.action).toBe('halt');
    // a non-content-addressed candidate is never selected
    expect(
      selectRecovery({
        ...base,
        candidates: [{ ...newer, manifestDigest: 'latest' }],
        pointOfNoReturnPassed: false,
      }).action,
    ).toBe('halt');
    // after the point of no return rollback is not offered; rehearsed forward fix is
    const fwd = selectRecovery({
      ...base,
      candidates: [newer],
      pointOfNoReturnPassed: true,
      forwardFix: {
        manifestDigest: sha256Digest('fix'),
        rehearsalReceipt: 'r',
      },
    });
    expect(fwd).toMatchObject({
      action: 'forward',
      manifestDigest: sha256Digest('fix'),
    });
    expect(
      selectRecovery({
        ...base,
        candidates: [newer],
        pointOfNoReturnPassed: true,
        forwardFix: { manifestDigest: sha256Digest('fix') },
      }).action,
    ).toBe('halt');
    // both sides rehearsed: a missing side halts even with an eligible set
    for (const missing of ['beforePointOfNoReturn', 'afterPointOfNoReturn']) {
      const r = { ...rehearsals, [missing]: undefined };
      const v = selectRecovery({
        ...base,
        rehearsals: r,
        candidates: [newer],
        pointOfNoReturnPassed: false,
      });
      expect(v.action).toBe('halt');
      expect(v.findings.map((f) => f.reason)).toContain(
        'recovery_rehearsal_missing',
      );
    }
  });
});
