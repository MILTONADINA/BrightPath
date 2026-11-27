import {
  labelReport,
  withholdsRows,
  type ReportRunFacts,
} from './report-consistency.helper';

const base: ReportRunFacts = {
  consistency: 'LIVE_KEYSET',
  rowCount: 10,
  cappedAt: null,
  sourceChanged: false,
  scopeChanged: false,
  timedOut: false,
  estimated: false,
  asOf: new Date('2026-10-09T10:00:00.000Z'),
};

describe('FR-011 report states are labelled and never masquerade as a complete exact cohort', () => {
  it('FR-011: every one of the eight states gets its label', () => {
    const cases: [Partial<ReportRunFacts>, string][] = [
      [{ rowCount: 0 }, 'EMPTY'],
      [{}, 'LIVE'],
      [{ consistency: 'SNAPSHOT' }, 'SNAPSHOT'],
      [{ cappedAt: 100 }, 'CAPPED'],
      [{ sourceChanged: true }, 'SOURCE_CHANGED'],
      [{ scopeChanged: true }, 'SCOPE_CHANGED'],
      [{ timedOut: true }, 'TIMED_OUT'],
      [{ estimated: true }, 'ESTIMATE'],
    ];
    for (const [facts, label] of cases) {
      expect(labelReport({ ...base, ...facts }).label).toBe(label);
    }
  });

  it('FR-011: only an unqualified SNAPSHOT is a complete exact cohort', () => {
    expect(
      labelReport({ ...base, consistency: 'SNAPSHOT' }).complete_exact_cohort,
    ).toBe(true);
    for (const facts of [
      {},
      { consistency: 'SNAPSHOT' as const, cappedAt: 100 },
      { consistency: 'SNAPSHOT' as const, estimated: true },
      { consistency: 'SNAPSHOT' as const, timedOut: true },
      { consistency: 'SNAPSHOT' as const, sourceChanged: true },
    ]) {
      expect(labelReport({ ...base, ...facts }).complete_exact_cohort).toBe(
        false,
      );
    }
  });

  it('FR-011: a capped live report carries both labels and says it is not complete', () => {
    const c = labelReport({ ...base, cappedAt: 100 });
    expect(c.labels).toEqual(['CAPPED', 'LIVE']);
    expect(c.statement).toMatch(/not complete/);
  });

  it('FR-011: an empty report says "No authorized records match" and states its as-of', () => {
    const c = labelReport({ ...base, rowCount: 0 });
    expect(c.statement).toBe('No authorized records match');
    expect(c.as_of).toBe('2026-10-09T10:00:00.000Z');
  });

  it('FR-011: a scope change withholds rows; the statement never counts hidden rows', () => {
    const c = labelReport({ ...base, scopeChanged: true });
    expect(withholdsRows(c)).toBe(true);
    expect(c.statement).not.toMatch(/\d/);
  });
});
