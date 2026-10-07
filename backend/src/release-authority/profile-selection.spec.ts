import type { ActivationState } from './activation-state';
import type { AdmittedManifest, ProfileSelector } from './profile-manifest';
import {
  type ActivationRecord,
  hasLiveStagedManifest,
  selectManifest,
} from './profile-selection';

/** INV-AUTHZ-032 / RELEASE-AUTH-AC-004: deterministic, ambiguity-denying selection. */
describe('profile selection (INV-AUTHZ-032)', () => {
  const now = new Date('2026-12-01T12:00:00.000Z');
  const record = (
    name: string,
    state: ActivationState,
    selector: ProfileSelector = { kind: 'COHORT_FREE' },
    window: [string, string] = [
      '2026-11-01T00:00:00.000Z',
      '2027-03-01T00:00:00.000Z',
    ],
  ): ActivationRecord => ({
    state,
    generation: 1,
    manifest: {
      digest: `sha256:${name}`,
      manifestId: name,
      sequence: 1,
      effectiveFrom: new Date(window[0]),
      expiresAt: new Date(window[1]),
      selector,
      enabledOperations: new Set([`http.${name}.op`]),
    } satisfies AdmittedManifest,
  });
  const cohort = { cohortId: 'first-school', revision: 2 };
  const staged = (name: string, revision = 2) =>
    record(name, 'STAGED', {
      kind: 'COHORT',
      cohortId: 'first-school',
      revision,
    });
  const pick = (records: ActivationRecord[], context = { cohort: null, now }) =>
    selectManifest(records, context);

  it('selects the single cohort-free ENABLED baseline', () => {
    const baseline = record('baseline', 'ENABLED');
    expect(pick([baseline])).toEqual({ kind: 'SELECTED', record: baseline });
  });

  it('denies when no manifest is live', () => {
    expect(pick([])).toEqual({ kind: 'NONE' });
    for (const state of [
      'DISABLED',
      'SUSPENDED',
      'REVOKED',
      'EXPIRED',
      'SUPERSEDED',
    ] as const) {
      expect(pick([record(state, state)])).toEqual({ kind: 'NONE' });
    }
  });

  it('denies two overlapping baselines instead of choosing one', () => {
    expect(pick([record('a', 'ENABLED'), record('b', 'ENABLED')])).toEqual({
      kind: 'AMBIGUOUS',
    });
  });

  it('lets an exact cohort match replace the baseline, never merge with it', () => {
    const baseline = record('baseline', 'ENABLED');
    const cohortManifest = staged('cohort');
    expect(pick([baseline, cohortManifest], { cohort, now })).toEqual({
      kind: 'SELECTED',
      record: cohortManifest,
    });
  });

  it('falls back to the baseline on a stale cohort revision or another cohort', () => {
    const baseline = record('baseline', 'ENABLED');
    expect(pick([baseline, staged('old', 1)], { cohort, now })).toEqual({
      kind: 'SELECTED',
      record: baseline,
    });
    expect(
      pick([baseline, staged('cohort')], {
        cohort: { cohortId: 'another-school', revision: 2 },
        now,
      }),
    ).toEqual({ kind: 'SELECTED', record: baseline });
  });

  it('denies two staged manifests for the same cohort', () => {
    expect(pick([staged('one'), staged('two')], { cohort, now })).toEqual({
      kind: 'AMBIGUOUS',
    });
  });

  it('never selects a cohort-scoped manifest as an ENABLED baseline', () => {
    const scopedEnabled = record('scoped', 'ENABLED', {
      kind: 'COHORT',
      cohortId: 'first-school',
      revision: 2,
    });
    expect(pick([scopedEnabled])).toEqual({ kind: 'NONE' });
  });

  it('honors each manifest window exactly at its boundaries', () => {
    const future = record('future', 'ENABLED', { kind: 'COHORT_FREE' }, [
      '2026-12-01T12:00:00.001Z',
      '2027-03-01T00:00:00.000Z',
    ]);
    const ended = record('ended', 'ENABLED', { kind: 'COHORT_FREE' }, [
      '2026-11-01T00:00:00.000Z',
      '2026-12-01T12:00:00.000Z',
    ]);
    expect(pick([future, ended])).toEqual({ kind: 'NONE' });
  });

  it('reports whether a live staged manifest makes unscoped context undecidable', () => {
    expect(hasLiveStagedManifest([record('a', 'ENABLED')], now)).toBe(false);
    expect(hasLiveStagedManifest([staged('s')], now)).toBe(true);
    expect(
      hasLiveStagedManifest(
        [
          record('s', 'STAGED', { kind: 'COHORT_FREE' }, [
            '2025-01-01T00:00:00.000Z',
            '2025-02-01T00:00:00.000Z',
          ]),
        ],
        now,
      ),
    ).toBe(false);
  });
});
