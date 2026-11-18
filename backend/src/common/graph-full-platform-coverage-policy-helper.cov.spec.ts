import {
  checkCensusCompleteness,
  evaluateFullPlatformCoverage,
  type CoverageFamilyRow,
} from './graph-full-platform-coverage-policy-helper';

const catalogue = { countries: ['KE'], institutionTypes: ['SCHOOL'] };

function family(overrides: Partial<CoverageFamilyRow> = {}): CoverageFamilyRow {
  return {
    familyId: 'BP-ACADEMIC',
    state: 'LATER_TRANCHE',
    outstandingOutcomes: ['BP-ACADEMIC-001'],
    evidenceRefs: [],
    ...overrides,
  };
}

describe('full platform coverage uncovered branches', () => {
  it('names an empty census catalogue', () => {
    expect(
      checkCensusCompleteness(
        { countries: [], institutionTypes: [], familyIds: [] },
        ['BP-ACADEMIC'],
        { countries: ['KE'], institutionTypes: [] },
      ),
    ).toContain('census_catalogue_missing:institution_types');
  });

  it('names a duplicate family, an invalid state, an unknown cell and a blank evidence ref', () => {
    const verdict = evaluateFullPlatformCoverage({
      register: [
        family(),
        family({ familyId: 'BP-ACADEMIC' }),
        family({ familyId: 'BP-OTHER', state: 'NOPE' as 'LATER_TRANCHE' }),
      ],
      profileRows: [],
      census: {
        countries: ['KE'],
        institutionTypes: ['SCHOOL'],
        familyIds: ['BP-ACADEMIC', 'BP-OTHER'],
      },
      evidence: [
        {
          familyId: 'MISSING',
          country: 'ZZ',
          institutionType: 'NOPE',
          evidenceRef: 'run-1',
        },
        {
          familyId: 'BP-ACADEMIC',
          country: 'KE',
          institutionType: 'SCHOOL',
          evidenceRef: '   ',
        },
      ],
      catalogue,
    });
    expect(verdict.openReasons).toEqual(
      expect.arrayContaining([
        'duplicate_family:BP-ACADEMIC',
        'invalid_family_state:BP-OTHER',
        'evidence_unknown_cell:MISSING:ZZ:NOPE',
        'evidence_without_ref:BP-ACADEMIC:KE:SCHOOL',
      ]),
    );
    expect(verdict.gate).toBe('OPEN');
  });
});
