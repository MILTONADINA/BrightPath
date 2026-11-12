import {
  assertNoDangerousnessLabel,
  projectConductForExport,
  projectConductForReader,
  type ConductRecordFacts,
} from './conduct-disclosure.policy';
import { ConductGateError } from './conduct-errors';

/** Returns the ConductGateError code thrown by fn, or undefined if none. */
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

/**
 * FR-021 — conduct data is minimum-disclosure on every read, excluded from
 * exports and never combined into a dangerousness label.
 */
describe('FR-021 minimum disclosure, export exclusion and label separation', () => {
  const record: ConductRecordFacts = {
    allegationId: 'a-1',
    studentId: 's-1',
    learnerStatus: 'allegation',
    narrative: 'Narrative as reported',
    reporterUserId: 'u-1',
    witnessNames: ['Witness Name'],
    evidenceIds: ['ev-1'],
    safeguardingNote: 'Safeguarding detail',
    outcomeSummary: 'Outcome detail',
    appealSummary: 'Appeal detail',
  };

  it('returns only id and status to a reader with no partition grant', () => {
    const view = projectConductForReader(record, []);

    expect(view).toEqual({ allegationId: 'a-1', learnerStatus: 'allegation' });
    expect(view).not.toHaveProperty('narrative');
    expect(view).not.toHaveProperty('witnessNames');
    expect(view).not.toHaveProperty('safeguardingNote');
  });

  it('returns exactly the granted partitions and nothing else', () => {
    const view = projectConductForReader(record, ['allegation', 'appeal']);

    expect(view).toEqual({
      allegationId: 'a-1',
      learnerStatus: 'allegation',
      narrative: 'Narrative as reported',
      reporterUserId: 'u-1',
      appealSummary: 'Appeal detail',
    });
    expect(view).not.toHaveProperty('witnessNames');
    expect(view).not.toHaveProperty('evidenceIds');
    expect(view).not.toHaveProperty('safeguardingNote');
    expect(view).not.toHaveProperty('outcomeSummary');
  });

  it('never exports conduct data, even with every partition granted', () => {
    expect(codeOf(() => projectConductForExport(record))).toBe('EXPORT_DENIED');
  });

  it('refuses a dangerousness label that draws on conduct data', () => {
    expect(() => assertNoDangerousnessLabel(['conduct'])).toThrow(
      ConductGateError,
    );
    expect(
      codeOf(() =>
        assertNoDangerousnessLabel([
          'counseling',
          'health',
          'transport',
          'conduct',
        ]),
      ),
    ).toBe('DANGEROUSNESS_LABEL_DENIED');
  });

  it('allows a label built only from domains other than conduct', () => {
    expect(() =>
      assertNoDangerousnessLabel(['counseling', 'health', 'transport']),
    ).not.toThrow();
  });
});
