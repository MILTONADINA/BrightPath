import {
  JurisdictionMatrixEntry,
  missingMatrixFields,
  resolveMatrixEntry,
} from './jurisdiction-matrix.policy';

const entry = (
  over: Partial<JurisdictionMatrixEntry> = {},
): JurisdictionMatrixEntry => ({
  jurisdiction: 'XX',
  dataClass: 'learner.attendance',
  version: 1,
  lawfulPurpose: 'p',
  controllerRole: 'school',
  processorRole: 'platform',
  basis: 'b',
  minimumFields: ['student_id'],
  residency: 'r',
  transfer: 't',
  rightsHandling: {
    access: 'a',
    export: 'e',
    correction: 'c',
    objection: 'o',
    erasure: 'x',
  },
  retention: 'set by counsel',
  legalHold: 'h',
  backupTreatment: 'bt',
  incidentDeadline: 'set by counsel',
  approver: 'counsel',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveUntil: null,
  ...over,
});
const at = new Date('2026-11-10T00:00:00Z');

describe('FR-019 versioned jurisdiction and data-class matrix', () => {
  it('a complete entry has no missing fields and resolves', () => {
    expect(missingMatrixFields(entry())).toEqual([]);
    expect(
      resolveMatrixEntry([entry()], 'XX', 'learner.attendance', at),
    ).not.toBeNull();
  });

  it('no field defaults: blank approver, retention or deadline blocks', () => {
    expect(missingMatrixFields(entry({ approver: '' }))).toContain('approver');
    expect(missingMatrixFields(entry({ retention: ' ' }))).toContain(
      'retention',
    );
    expect(missingMatrixFields(entry({ incidentDeadline: '' }))).toContain(
      'incidentDeadline',
    );
    expect(
      resolveMatrixEntry(
        [entry({ approver: '' })],
        'XX',
        'learner.attendance',
        at,
      ),
    ).toBeNull();
  });

  it('missing rights handling or minimum fields block', () => {
    expect(
      missingMatrixFields(
        entry({
          rightsHandling: {
            access: 'a',
            export: '',
            correction: 'c',
            objection: 'o',
            erasure: 'x',
          },
        }),
      ),
    ).toContain('rightsHandling.export');
    expect(missingMatrixFields(entry({ minimumFields: [] }))).toContain(
      'minimumFields',
    );
  });

  it('resolves nothing for another jurisdiction or data class', () => {
    expect(
      resolveMatrixEntry([entry()], 'YY', 'learner.attendance', at),
    ).toBeNull();
    expect(resolveMatrixEntry([entry()], 'XX', 'staff.payroll', at)).toBeNull();
  });

  it('respects the effective window and picks the highest effective version', () => {
    const v1 = entry({ effectiveUntil: new Date('2026-06-01T00:00:00Z') });
    const v2 = entry({
      version: 2,
      effectiveFrom: new Date('2026-06-01T00:00:00Z'),
    });
    const future = entry({
      version: 3,
      effectiveFrom: new Date('2027-01-01T00:00:00Z'),
    });
    expect(
      resolveMatrixEntry([v1, v2, future], 'XX', 'learner.attendance', at)
        ?.version,
    ).toBe(2);
    expect(resolveMatrixEntry([v1], 'XX', 'learner.attendance', at)).toBeNull();
  });

  it('two effective entries with the same version contradict and resolve nothing', () => {
    expect(
      resolveMatrixEntry(
        [entry(), entry({ basis: 'other' })],
        'XX',
        'learner.attendance',
        at,
      ),
    ).toBeNull();
  });
});
