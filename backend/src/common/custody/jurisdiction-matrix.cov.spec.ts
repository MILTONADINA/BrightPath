import {
  missingMatrixFields,
  type JurisdictionMatrixEntry,
} from './jurisdiction-matrix.policy';

const full = (): JurisdictionMatrixEntry => ({
  jurisdiction: 'KE',
  dataClass: 'student',
  version: 1,
  lawfulPurpose: 'p',
  controllerRole: 'c',
  processorRole: 'pr',
  basis: 'b',
  minimumFields: ['a'],
  residency: 'r',
  transfer: 't',
  rightsHandling: {
    access: 'a',
    export: 'e',
    correction: 'c',
    objection: 'o',
    erasure: 'er',
  },
  retention: 'r',
  legalHold: 'l',
  backupTreatment: 'b',
  incidentDeadline: 'd',
  approver: 'x',
  effectiveFrom: new Date('2026-01-01'),
  effectiveUntil: null,
});

describe('missingMatrixFields coverage gaps', () => {
  it('is empty for a complete entry', () => {
    expect(missingMatrixFields(full())).toEqual([]);
  });
  it('reports a missing rightsHandling block', () => {
    const e = {
      ...full(),
      rightsHandling: undefined,
    } as unknown as JurisdictionMatrixEntry;
    expect(missingMatrixFields(e)).toEqual(['rightsHandling']);
  });
  it('reports a non-positive or fractional version', () => {
    expect(missingMatrixFields({ ...full(), version: 0 })).toEqual(['version']);
    expect(missingMatrixFields({ ...full(), version: 1.5 })).toEqual([
      'version',
    ]);
  });
  it('reports a non-Date effectiveFrom', () => {
    const e = {
      ...full(),
      effectiveFrom: '2026-01-01',
    } as unknown as JurisdictionMatrixEntry;
    expect(missingMatrixFields(e)).toEqual(['effectiveFrom']);
  });
});
