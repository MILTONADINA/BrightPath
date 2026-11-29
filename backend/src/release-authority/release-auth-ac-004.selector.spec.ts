/**
 * RELEASE-AUTH-AC-004 (INV-AUTHZ-043): deterministic selection. Overlapping
 * selectable rows are also refused by the database exclusion indexes
 * (supabase/migrations/tests/release_authority_control_plane.test.mjs).
 */
import {
  resolveCohort,
  selectProfile,
  type CohortAssignment,
  type SelectionContext,
} from './profile-selector.helper';
import { selectionContextAtIngress } from './release-authority-gate.helper';
import type { SelectableManifest } from './release-authority.types';

const T = 'self-hosted:test-instance-1:local-test';
const NOW = new Date('2026-06-01T00:00:00Z');
const FROM = new Date('2026-01-01T00:00:00Z');
const TO = new Date('2027-01-01T00:00:00Z');
const m = (
  digest: string,
  over: Partial<SelectableManifest> = {},
): SelectableManifest => ({
  manifest_digest: digest,
  target_key: T,
  state: 'ENABLED',
  cohort: null,
  scope_kind: 'PUBLICATION',
  effective_from: FROM,
  effective_to: TO,
  enabled_operations: ['op'],
  ...over,
});
const ctx = (
  cohort: SelectionContext['cohort'],
  over: Partial<SelectionContext> = {},
): SelectionContext => ({
  target_key: T,
  cohort,
  now: NOW,
  ...over,
});
const baseline = m('baseline');
const staged = m('staged', {
  state: 'STAGED',
  cohort: { cohort_id: 'pilot', revision: 2 },
});

describe('RELEASE-AUTH-AC-004 deterministic profile selection', () => {
  it.each(['TENANT', 'SCHOOL', undefined] as const)(
    'D10-3 denies a cohort-free ENABLED %s row before service',
    (scope_kind) => {
      expect(
        selectProfile(ctx({ kind: 'RESOLVED', assignment: null }), [
          m('business', { scope_kind }),
        ]),
      ).toEqual({ selected: false, reason: 'NO_MATCH' });
    },
  );
  it('a matching staged cohort replaces the enabled baseline (never a union)', () => {
    const r = selectProfile(
      ctx({
        kind: 'RESOLVED',
        assignment: { cohort_id: 'pilot', revision: 2 },
      }),
      [baseline, staged],
    );
    expect(r).toEqual({
      selected: true,
      manifest: staged,
      tier: 'STAGED_COHORT',
    });
  });

  it('a cohort revision mismatch does not select the staged profile', () => {
    const r = selectProfile(
      ctx({
        kind: 'RESOLVED',
        assignment: { cohort_id: 'pilot', revision: 1 },
      }),
      [baseline, staged],
    );
    expect(r).toEqual({
      selected: true,
      manifest: baseline,
      tier: 'ENABLED_BASELINE',
    });
  });

  it('an actor with no cohort gets the baseline; none at all denies', () => {
    expect(
      selectProfile(ctx({ kind: 'RESOLVED', assignment: null }), [
        baseline,
        staged,
      ]),
    ).toEqual(
      expect.objectContaining({ selected: true, tier: 'ENABLED_BASELINE' }),
    );
    expect(
      selectProfile(ctx({ kind: 'RESOLVED', assignment: null }), [staged]),
    ).toEqual({ selected: false, reason: 'NO_MATCH' });
  });

  it.each([
    [
      'two enabled baselines',
      [baseline, m('baseline-2')],
      { kind: 'RESOLVED', assignment: null },
    ],
    [
      'two staged for the same cohort and revision',
      [
        staged,
        m('staged-2', {
          state: 'STAGED',
          cohort: { cohort_id: 'pilot', revision: 2 },
        }),
      ],
      { kind: 'RESOLVED', assignment: { cohort_id: 'pilot', revision: 2 } },
    ],
    ['an ambiguous durable assignment', [baseline], { kind: 'AMBIGUOUS' }],
  ] as const)('%s always denies', (_n, manifests, cohort) => {
    expect(
      selectProfile(ctx(cohort as SelectionContext['cohort']), manifests),
    ).toEqual({ selected: false, reason: 'AMBIGUOUS' });
  });

  it('an unresolved scope with any staged cohort profile denies instead of guessing the baseline', () => {
    expect(
      selectProfile(ctx({ kind: 'UNRESOLVED' }), [baseline, staged]),
    ).toEqual({ selected: false, reason: 'COHORT_UNRESOLVED' });
    expect(selectProfile(ctx({ kind: 'UNRESOLVED' }), [baseline])).toEqual(
      expect.objectContaining({ selected: true }),
    );
  });

  it('a host/channel (target) mismatch or an out-of-window manifest never matches', () => {
    expect(
      selectProfile(
        ctx(
          { kind: 'RESOLVED', assignment: null },
          { target_key: 'vercel:prj:production' },
        ),
        [baseline],
      ),
    ).toEqual({ selected: false, reason: 'NO_MATCH' });
    expect(
      selectProfile(ctx({ kind: 'RESOLVED', assignment: null }, { now: TO }), [
        baseline,
      ]),
    ).toEqual({ selected: false, reason: 'NO_MATCH' });
  });

  it('suspended, disabled and terminal manifests are never selectable', () => {
    for (const state of [
      'SUSPENDED',
      'DISABLED',
      'REVOKED',
      'EXPIRED',
      'SUPERSEDED',
    ] as const) {
      expect(
        selectProfile(ctx({ kind: 'RESOLVED', assignment: null }), [
          m('x', { state }),
        ]),
      ).toEqual({ selected: false, reason: 'NO_MATCH' });
    }
  });

  it('selection is deterministic regardless of input order', () => {
    const a = selectProfile(
      ctx({
        kind: 'RESOLVED',
        assignment: { cohort_id: 'pilot', revision: 2 },
      }),
      [baseline, staged],
    );
    const b = selectProfile(
      ctx({
        kind: 'RESOLVED',
        assignment: { cohort_id: 'pilot', revision: 2 },
      }),
      [staged, baseline],
    );
    expect(a).toEqual(b);
  });
});

describe('RELEASE-AUTH-AC-004 server-owned cohort resolution', () => {
  const TENANT_A = '10000000-0000-4000-8000-00000000000a';
  const TENANT_B = '10000000-0000-4000-8000-00000000000b';
  const SCHOOL_1 = '70000000-0000-4000-8000-000000000001';
  const SCHOOL_2 = '70000000-0000-4000-8000-000000000002';
  const a = (over: Partial<CohortAssignment>): CohortAssignment => ({
    tenant_id: TENANT_A,
    school_id: null,
    cohort_id: 'pilot',
    revision: 2,
    generation: 1,
    effective_from: FROM,
    effective_to: TO,
    ...over,
  });

  it('tenant switching recomputes the cohort: the former tenant cohort does not follow', () => {
    const assignments = [a({})];
    expect(
      resolveCohort(assignments, { tenant_id: TENANT_A, school_id: null }, NOW),
    ).toEqual({
      kind: 'RESOLVED',
      assignment: { cohort_id: 'pilot', revision: 2 },
    });
    expect(
      resolveCohort(assignments, { tenant_id: TENANT_B, school_id: null }, NOW),
    ).toEqual({ kind: 'RESOLVED', assignment: null });
  });

  it('school switching / resource movement: a school-specific assignment wins and does not leak to a sibling', () => {
    const assignments = [
      a({ school_id: SCHOOL_1, cohort_id: 'school-pilot', revision: 1 }),
      a({}),
    ];
    expect(
      resolveCohort(
        assignments,
        { tenant_id: TENANT_A, school_id: SCHOOL_1 },
        NOW,
      ),
    ).toEqual({
      kind: 'RESOLVED',
      assignment: { cohort_id: 'school-pilot', revision: 1 },
    });
    expect(
      resolveCohort(
        assignments,
        { tenant_id: TENANT_A, school_id: SCHOOL_2 },
        NOW,
      ),
    ).toEqual({
      kind: 'RESOLVED',
      assignment: { cohort_id: 'pilot', revision: 2 },
    });
  });

  it('an expired assignment is stale membership and does not apply; conflicting current ones are AMBIGUOUS', () => {
    expect(
      resolveCohort(
        [a({ effective_to: NOW })],
        { tenant_id: TENANT_A, school_id: null },
        NOW,
      ),
    ).toEqual({ kind: 'RESOLVED', assignment: null });
    expect(
      resolveCohort(
        [a({}), a({ revision: 3 })],
        { tenant_id: TENANT_A, school_id: null },
        NOW,
      ),
    ).toEqual({ kind: 'AMBIGUOUS' });
  });

  it('RA-REV-F9-versioned only the newest assignment row per scope is current; a NULL row unassigns', () => {
    const scope = { tenant_id: TENANT_A, school_id: null };
    expect(
      resolveCohort(
        [a({ generation: 1 }), a({ generation: 2, revision: 3 })],
        scope,
        NOW,
      ),
    ).toEqual({
      kind: 'RESOLVED',
      assignment: { cohort_id: 'pilot', revision: 3 },
    });
    expect(
      resolveCohort(
        [a({ generation: 1 }), a({ generation: 2, cohort_id: null })],
        scope,
        NOW,
      ),
    ).toEqual({ kind: 'RESOLVED', assignment: null });
    // A newer school-level unassignment falls back to the tenant-wide assignment.
    const school = { tenant_id: TENANT_A, school_id: SCHOOL_1 };
    expect(
      resolveCohort(
        [
          a({ generation: 1 }),
          a({ school_id: SCHOOL_1, cohort_id: 'x', generation: 2 }),
          a({ school_id: SCHOOL_1, cohort_id: null, generation: 3 }),
        ],
        school,
        NOW,
      ),
    ).toEqual({
      kind: 'RESOLVED',
      assignment: { cohort_id: 'pilot', revision: 2 },
    });
  });

  it('caller-supplied selectors (headers, query, token claims, body) cannot change the ingress context', () => {
    const forged = {
      headers: {
        'x-release-profile': 'staged',
        'x-cohort-id': 'pilot',
        authorization: 'Bearer forged',
      },
      query: { profile: 'staged', cohort: 'pilot' },
      body: { cohort_id: 'pilot', revision: 2 },
      user: { app_metadata: { cohort: 'pilot' } },
    };
    expect(selectionContextAtIngress(T, NOW, forged)).toEqual(
      selectionContextAtIngress(T, NOW, {}),
    );
    expect(selectionContextAtIngress(T, NOW, forged).cohort).toEqual({
      kind: 'UNRESOLVED',
    });
  });
});
