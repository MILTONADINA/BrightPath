import {
  assertNoUploadSemantics,
  cancelDecision,
  canTransition,
  catalogueOperationIdFor,
  COHORT_EXPORT_PURPOSE_KEYS,
  COHORT_EXPORT_STATES,
  decideGenerationOutcome,
  readyInvariantHolds,
  revokeDecision,
  type CohortGenerationOutcome,
} from './api-cohort-export.helper';
import {
  bindCohortSnapshot,
  checkSourceAgainstSnapshot,
  containsActiveContent,
  csvCell,
  renderCohortCsv,
} from './cohort-export-snapshot.helper';
import {
  withDeadline,
  GenerationTimeout,
} from './cohort-export-generation.helper';
import { rosterFilterWhere } from './cohort-export-student-roster.source';

const T = '11111111-1111-4111-8111-111111111111';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const base: CohortGenerationOutcome = {
  cancelled: false,
  timedOut: false,
  processFailed: false,
  sourceChanged: false,
  rowCap: 100,
  cohortRowCount: 3,
  renderedRowCount: 3,
  artifactDigest: 'a'.repeat(64),
  unsafeActiveContent: false,
  requiresVerification: false,
};

describe('FR-004 export lifecycle', () => {
  it('FR-004: names every lifecycle state', () => {
    expect(COHORT_EXPORT_STATES).toEqual(
      expect.arrayContaining([
        'REQUESTED',
        'SNAPSHOT_BOUND',
        'GENERATING',
        'READY',
        'PARTIAL',
        'FAILED',
        'EXPIRED',
        'REVOKED_FOR_FUTURE_ACCESS',
        'PURGED',
      ]),
    );
  });

  it('FR-004: PARTIAL and FAILED can never become READY', () => {
    expect(canTransition('PARTIAL', 'READY')).toBe(false);
    expect(canTransition('FAILED', 'READY')).toBe(false);
    expect(canTransition('GENERATING', 'READY')).toBe(true);
  });

  it('FR-004: READY requires COMPLETE, matching counts and a digest', () => {
    const ready = {
      state: 'READY' as const,
      completeness: 'COMPLETE' as const,
      cohort_row_count: 3,
      artifact_row_count: 3,
      artifact_digest: 'x',
    };
    expect(readyInvariantHolds(ready)).toBe(true);
    expect(readyInvariantHolds({ ...ready, artifact_row_count: 2 })).toBe(
      false,
    );
    expect(readyInvariantHolds({ ...ready, completeness: 'PARTIAL' })).toBe(
      false,
    );
    expect(readyInvariantHolds({ ...ready, artifact_digest: null })).toBe(
      false,
    );
  });
});

describe('FR-005 cancel, timeout, partial and separate purposes', () => {
  it('FR-005: each purpose has its own catalogue operation id', () => {
    const ids = COHORT_EXPORT_PURPOSE_KEYS.map(catalogueOperationIdFor);
    expect(new Set(ids).size).toBe(4);
  });

  it('FR-005: cancel and timeout are FAILED, never READY', () => {
    expect(decideGenerationOutcome({ ...base, cancelled: true })).toEqual({
      state: 'FAILED',
      reason: 'CANCELLED',
    });
    expect(decideGenerationOutcome({ ...base, timedOut: true })).toEqual({
      state: 'FAILED',
      reason: 'TIMEOUT',
    });
  });

  it('FR-005: cancel is replay-safe and refused once READY', () => {
    expect(cancelDecision('GENERATING', null)).toBe('CANCEL');
    expect(cancelDecision('FAILED', 'CANCELLED')).toBe('ALREADY_CANCELLED');
    expect(cancelDecision('READY', null)).toBe('NOT_CANCELLABLE');
    expect(revokeDecision('REVOKED_FOR_FUTURE_ACCESS')).toBe('ALREADY_REVOKED');
  });

  it('FR-005: an export never carries upload, quarantine or scan semantics', () => {
    expect(() => assertNoUploadSemantics({ scan_state: 'CLEAN' })).toThrow();
    expect(() => assertNoUploadSemantics({ state: 'READY' })).not.toThrow();
  });

  it('FR-005: a deadline maps to a typed timeout', async () => {
    await expect(
      withDeadline(new Promise((r) => setTimeout(r, 50)), 1),
    ).rejects.toBeInstanceOf(GenerationTimeout);
  });
});

describe('FR-006 one safe content-addressed artifact or explicit partial/failed', () => {
  it('FR-006: a complete render is READY with COMPLETE', () => {
    expect(decideGenerationOutcome(base)).toEqual({
      state: 'READY',
      completeness: 'COMPLETE',
    });
  });

  it('FR-006: a cap is PARTIAL with truncation evidence', () => {
    const v = decideGenerationOutcome({
      ...base,
      cohortRowCount: 150,
      renderedRowCount: 100,
    });
    expect(v).toEqual({
      state: 'PARTIAL',
      completeness: 'PARTIAL',
      truncation: {
        cohort_row_count: 150,
        rendered_row_count: 100,
        row_cap: 100,
      },
    });
  });

  it('FR-006: an incomplete render or missing digest is FAILED', () => {
    expect(
      decideGenerationOutcome({ ...base, renderedRowCount: 2 }).state,
    ).toBe('FAILED');
    expect(
      decideGenerationOutcome({ ...base, artifactDigest: null }).state,
    ).toBe('FAILED');
  });

  it('FR-006: formula injection is neutralised in every cell', () => {
    for (const payload of ['=1+1', '+1', '-1', '@SUM(A1)', '\tx', '\rx']) {
      expect(csvCell(payload).startsWith(`"'`)).toBe(true);
    }
    expect(csvCell('a"b')).toBe('"a""b"');
  });

  it('FR-006: equal content gives an equal digest (content addressing)', () => {
    const rows = [{ a: '1' }, { a: '2' }];
    expect(renderCohortCsv(['a'], rows, 10).digest).toBe(
      renderCohortCsv(['a'], rows, 10).digest,
    );
  });

  it('FR-006: unsafe active output is detected', () => {
    expect(containsActiveContent(Buffer.from('%PDF /OpenAction'))).toBe(true);
    expect(containsActiveContent(Buffer.from('"a","b"'))).toBe(false);
    expect(
      decideGenerationOutcome({ ...base, unsafeActiveContent: true }).state,
    ).toBe('FAILED');
  });

  it('FR-003/FR-006: filters are an allow-list, never interpolated', () => {
    expect(rosterFilterWhere({ current_status: 'active' })).toEqual({
      current_status: 'active',
    });
    expect(() => rosterFilterWhere({ current_status: "x' OR 1=1" })).toThrow();
    expect(() => rosterFilterWhere({ tenant_id: T })).toThrow();
  });
});

describe('FR-007 source change during generation', () => {
  const snapshot = bindCohortSnapshot(
    [
      { source_id: 's2', source_version: 'v1', organization_id: A },
      { source_id: 's1', source_version: 'v1', organization_id: A },
    ],
    new Date('2026-11-10T00:00:00Z'),
  );

  it('FR-007: the snapshot is ordered and digest-bound', () => {
    expect(snapshot.members.map((m) => m.source_id)).toEqual(['s1', 's2']);
    expect(snapshot.cohort_row_count).toBe(2);
    expect(snapshot.cohort_digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it('FR-007: a corrected source row is a typed conflict, never mixed bytes', () => {
    const check = checkSourceAgainstSnapshot(
      snapshot,
      [
        {
          source_id: 's1',
          source_version: 'v2',
          organization_id: A,
          tenant_id: T,
        },
        {
          source_id: 's2',
          source_version: 'v1',
          organization_id: A,
          tenant_id: T,
        },
      ],
      T,
    );
    expect(check).toEqual({
      ok: false,
      reason: 'SOURCE_CHANGED',
      changed_count: 1,
    });
    expect(decideGenerationOutcome({ ...base, sourceChanged: true })).toEqual({
      state: 'FAILED',
      reason: 'SOURCE_CONFLICT',
    });
  });

  it('FR-007: a cross-scope row is refused at render', () => {
    const check = checkSourceAgainstSnapshot(
      snapshot,
      [
        {
          source_id: 's1',
          source_version: 'v1',
          organization_id: A,
          tenant_id: 'other',
        },
      ],
      T,
    );
    expect(check.ok).toBe(false);
  });

  it('FR-007: the unchanged frozen cohort passes', () => {
    expect(
      checkSourceAgainstSnapshot(
        snapshot,
        snapshot.members.map((m) => ({ ...m, tenant_id: T })),
        T,
      ),
    ).toEqual({ ok: true });
  });
});
