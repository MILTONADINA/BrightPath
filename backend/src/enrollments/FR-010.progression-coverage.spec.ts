/**
 * FR-010 (feature 14) / BP-BLUEPRINT-0548-R04-AC-001: a lifecycle mapping that
 * omits standing, probation or deferral reports each as a distinct missing
 * requirement and never claims complete coverage; probation is never derived
 * from another decision. Also BP-BLUEPRINT-0210-R04-AC-001: no score,
 * attendance or balance change progresses a learner automatically.
 */
import {
  claimsProbationCoverage,
  reportProgressionLifecycleCoverage,
} from './progression-lifecycle-coverage.helper';
import {
  automaticProgressionFrom,
  impliedDecisions,
  LIFECYCLE_DECISIONS,
} from '../common/graph-domain-persistence-policy-helper';

const CORE = [
  'promotion',
  'repetition',
  'withdrawal',
  'graduation',
  're-entry',
];

describe('FR-010 progression lifecycle coverage', () => {
  it('reports STANDING, PROBATION and DEFERRAL as distinct missing requirements', () => {
    const report = reportProgressionLifecycleCoverage(
      CORE.map((decision) => ({ decision })),
    );
    expect(report.complete).toBe(false);
    expect(report.missing.map((m) => m.code)).toEqual([
      'MISSING_STANDING_DECISION',
      'MISSING_PROBATION_DECISION',
      'MISSING_DEFERRAL_DECISION',
    ]);
    expect(report.missing.every((m) => m.independent)).toBe(true);
  });

  it('reports only the one omitted independent decision when the others are mapped', () => {
    const report = reportProgressionLifecycleCoverage(
      [...CORE, 'standing', 'deferral'].map((decision) => ({ decision })),
    );
    expect(report.complete).toBe(false);
    expect(report.missing).toEqual([
      {
        decision: 'probation',
        code: 'MISSING_PROBATION_DECISION',
        independent: true,
      },
    ]);
  });

  it('never derives probation from repetition or any other decision', () => {
    const mapping = [
      ...CORE.map((decision) => ({ decision })),
      { decision: 'standing' },
      { decision: 'deferral' },
      { decision: 'probation', derived_from: 'repetition' },
    ];
    const report = reportProgressionLifecycleCoverage(mapping);
    expect(report.complete).toBe(false);
    expect(report.covered).not.toContain('probation');
    expect(report.missing.map((m) => m.code)).toContain(
      'MISSING_PROBATION_DECISION',
    );
    expect(report.rejected).toEqual([
      {
        decision: 'probation',
        reason: 'DERIVED_FROM_OTHER_DECISION',
        derived_from: 'repetition',
      },
    ]);
    expect(claimsProbationCoverage(mapping)).toBe(false);
  });

  it('declares complete coverage only when every decision is independently mapped', () => {
    const report = reportProgressionLifecycleCoverage(
      LIFECYCLE_DECISIONS.map((decision) => ({ decision })),
    );
    expect(report.complete).toBe(true);
    expect(report.missing).toEqual([]);
    expect(
      claimsProbationCoverage(
        LIFECYCLE_DECISIONS.map((decision) => ({ decision })),
      ),
    ).toBe(true);
  });

  it('rejects unknown and duplicate entries without counting them as coverage', () => {
    const report = reportProgressionLifecycleCoverage([
      { decision: 'auto-stream' },
      { decision: 'promotion' },
      { decision: 'promotion' },
    ]);
    expect(report.rejected.map((r) => r.reason)).toEqual([
      'UNKNOWN_DECISION',
      'DUPLICATE_DECISION',
    ]);
    expect(report.covered).toEqual(['promotion']);
  });

  it('none of promotion, repetition, withdrawal, graduation or re-entry implies probation', () => {
    for (const decision of CORE) {
      expect(impliedDecisions(decision)).not.toContain('probation');
    }
  });

  it('BP-BLUEPRINT-0210-R04-AC-001: score, attendance or balance changes never progress a learner', () => {
    for (const kind of ['score', 'attendance', 'balance'] as const) {
      expect(automaticProgressionFrom({ kind })).toBeNull();
    }
  });
});
