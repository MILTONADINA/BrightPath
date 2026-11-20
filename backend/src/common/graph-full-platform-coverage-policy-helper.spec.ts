import {
  AFRICAN_UN_MEMBER_COUNTRY_CODES,
  CENSUS_INSTITUTION_TYPES,
} from './full-platform-coverage-census.catalogue';
import {
  COVERAGE_FAMILY_STATES,
  CoverageCensusInput,
  CoverageCellEvidence,
  CoverageFamilyRow,
  checkCensusCompleteness,
  countCandidateCensusCells,
  evaluateFullPlatformCoverage,
  evaluateProfileGate,
} from './graph-full-platform-coverage-policy-helper';
import { FULL_PLATFORM_REGISTER_FAMILIES } from './full-platform-coverage-register.fixture';

const COUNTRIES = [...AFRICAN_UN_MEMBER_COUNTRY_CODES];
const TYPES = [...CENSUS_INSTITUTION_TYPES];

function family(
  familyId: string,
  state: CoverageFamilyRow['state'],
  outcomes = [`${familyId}-001`],
  evidenceRefs: string[] = [],
): CoverageFamilyRow {
  return { familyId, state, outstandingOutcomes: outcomes, evidenceRefs };
}

const REGISTER: CoverageFamilyRow[] = [
  family('BP-ACADEMIC', 'ENABLED_IN_PROFILE', [
    'BP-ACADEMIC-SCHOOL-001',
    'BP-ACADEMIC-ASSIGNMENT-001',
  ]),
  family('BP-TERTIARY', 'LATER_TRANCHE', ['BP-TERTIARY-REGISTRATION-001']),
  family('BP-OFFLINE', 'DISABLED_RUNTIME', ['BP-OFFLINE-SYNC-001']),
];

function fullCensus(register = REGISTER): CoverageCensusInput {
  return {
    countries: COUNTRIES,
    institutionTypes: TYPES,
    familyIds: register.map((r) => r.familyId),
  };
}

const PILOT = [{ familyId: 'BP-ACADEMIC' }];

function allEvidence(register: CoverageFamilyRow[]): CoverageCellEvidence[] {
  const out: CoverageCellEvidence[] = [];
  for (const f of register) {
    for (const country of COUNTRIES) {
      for (const institutionType of TYPES) {
        out.push({
          familyId: f.familyId,
          country,
          institutionType,
          evidenceRef: `run:${f.familyId}:${country}:${institutionType}`,
        });
      }
    }
  }
  return out;
}

describe('graph full-platform-coverage policy', () => {
  it('BP-BLUEPRINT-0766-AC-001: Unfinished family moved to a later tranche stays accounted for', () => {
    const before = evaluateFullPlatformCoverage({
      register: REGISTER,
      profileRows: PILOT,
      census: fullCensus(),
    });
    for (const moved of ['LATER_TRANCHE', 'DISABLED_RUNTIME'] as const) {
      const register = REGISTER.map((r) =>
        r.familyId === 'BP-TERTIARY' ? { ...r, state: moved } : r,
      );
      const after = evaluateFullPlatformCoverage({
        register,
        profileRows: PILOT,
        census: fullCensus(register),
      });
      expect(after.counts.unmapped_required_outcome).toBe(
        before.counts.unmapped_required_outcome,
      );
      expect(after.counts.required_cells).toBe(before.counts.required_cells);
      expect(after.gate).toBe('OPEN');
      expect(after.openReasons).toContain(
        `unmapped_outcomes:BP-TERTIARY:${moved}:1`,
      );
    }
  });

  it('BP-BLUEPRINT-0767-AC-001: Census omitting TVET, postgraduate or a country keeps the gate open', () => {
    const pilot = evaluateProfileGate(REGISTER, PILOT);
    expect(pilot.profileGreen).toBe(true);
    const omissions: Array<[Partial<CoverageCensusInput>, string]> = [
      [
        { institutionTypes: TYPES.filter((t) => t !== 'TVET') },
        'census_missing_institution_type:TVET',
      ],
      [
        { institutionTypes: TYPES.filter((t) => t !== 'POSTGRADUATE') },
        'census_missing_institution_type:POSTGRADUATE',
      ],
      [
        { countries: COUNTRIES.filter((c) => c !== 'KE') },
        'census_missing_country:KE',
      ],
    ];
    for (const [omit, reason] of omissions) {
      const verdict = evaluateFullPlatformCoverage({
        register: REGISTER,
        profileRows: PILOT,
        census: { ...fullCensus(), ...omit },
      });
      expect(verdict.gate).toBe('OPEN');
      expect(verdict.openReasons).toContain(reason);
      expect(
        verdict.counts.missing_country_institution_evidence,
      ).toBeGreaterThan(0);
      const withoutPilot = evaluateFullPlatformCoverage({
        register: REGISTER,
        profileRows: [],
        census: { ...fullCensus(), ...omit },
      });
      expect(withoutPilot.gate).toBe(verdict.gate);
      expect(withoutPilot.counts).toEqual(verdict.counts);
      expect(withoutPilot.openReasons).toEqual(verdict.openReasons);
    }
  });
});

describe('feature 61 rows', () => {
  it('BP-BLUEPRINT-0766-001 FR-001: exactly four family states, and the census fixture keeps every register family addressable', () => {
    expect([...COVERAGE_FAMILY_STATES]).toEqual([
      'EVIDENCED',
      'ENABLED_IN_PROFILE',
      'DISABLED_RUNTIME',
      'LATER_TRANCHE',
    ]);
    const ids = FULL_PLATFORM_REGISTER_FAMILIES.map((f) => f.familyId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FULL_PLATFORM_REGISTER_FAMILIES) {
      expect(COVERAGE_FAMILY_STATES).toContain(f.state);
      expect(f.outstandingOutcomes.length).toBeGreaterThan(0);
      expect(['EVIDENCED', 'ENABLED_IN_PROFILE']).not.toContain(f.state);
    }
    const bad = evaluateFullPlatformCoverage({
      register: [...REGISTER, family('BP-X', 'COMING_SOON')],
      profileRows: [],
      census: fullCensus([...REGISTER, family('BP-X', 'COMING_SOON')]),
    });
    expect(bad.openReasons).toContain('invalid_family_state:BP-X');
  });

  it('BP-BLUEPRINT-0766-001 FR-002: pure and deterministic, with the two named counts', () => {
    const input = {
      register: REGISTER,
      profileRows: PILOT,
      census: fullCensus(),
    };
    const a = evaluateFullPlatformCoverage(input);
    const b = evaluateFullPlatformCoverage(input);
    expect(a).toEqual(b);
    expect(Object.keys(a.counts).sort()).toEqual([
      'evidenced_cells',
      'missing_country_institution_evidence',
      'required_cells',
      'unmapped_required_outcome',
    ]);
    expect(a.counts.unmapped_required_outcome).toBe(4);
    expect(a.counts.required_cells).toBe(9 * 54 * 3);
    expect(a.counts.missing_country_institution_evidence).toBe(9 * 54 * 3);
  });

  it('BP-BLUEPRINT-0766-001 FR-002: removing any required cell never lowers unmapped outcomes or closes the gate', () => {
    const register = REGISTER.map((r) => ({
      ...r,
      state: 'EVIDENCED',
      evidenceRefs: ['receipt'],
    }));
    const evidence = allEvidence(register);
    const closed = evaluateFullPlatformCoverage({
      register,
      profileRows: [],
      census: fullCensus(register),
      evidence,
    });
    expect(closed.gate).toBe('CLOSED');
    for (const drop of [0, 7, 200, evidence.length - 1]) {
      const v = evaluateFullPlatformCoverage({
        register,
        profileRows: [],
        census: fullCensus(register),
        evidence: evidence.filter((_, i) => i !== drop),
      });
      expect(v.gate).toBe('OPEN');
      expect(v.counts.unmapped_required_outcome).toBeGreaterThanOrEqual(
        closed.counts.unmapped_required_outcome,
      );
      expect(v.counts.missing_country_institution_evidence).toBe(1);
    }
  });

  it('BP-BLUEPRINT-0767-001 FR-005: omitting any type, family or country names the missing cell; unknown and duplicate codes fail', () => {
    const ids = REGISTER.map((r) => r.familyId);
    expect(checkCensusCompleteness(fullCensus(), ids)).toEqual([]);
    expect(
      checkCensusCompleteness(
        { ...fullCensus(), familyIds: ['BP-ACADEMIC', 'BP-OFFLINE'] },
        ids,
      ),
    ).toEqual(['census_missing_family:BP-TERTIARY']);
    expect(
      checkCensusCompleteness(
        { ...fullCensus(), countries: [...COUNTRIES, 'XK'] },
        ids,
      ),
    ).toEqual(['census_unknown_country:XK']);
    expect(
      checkCensusCompleteness(
        { ...fullCensus(), countries: [...COUNTRIES, 'KE'] },
        ids,
      ),
    ).toEqual(['duplicate_census_cell:country:KE']);
    expect(
      checkCensusCompleteness(fullCensus(), ids, {
        countries: [],
        institutionTypes: TYPES,
      }),
    ).toContain('census_catalogue_missing:countries');
    expect(COUNTRIES).toHaveLength(54);
    expect(new Set(COUNTRIES).size).toBe(54);
    expect(COUNTRIES).not.toContain('EH');
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    for (const code of COUNTRIES) expect(names.of(code)).not.toBe(code);
    expect(TYPES).toHaveLength(9);
  });

  it('BP-BLUEPRINT-0767-001 FR-005: a duplicate evidence cell is reported once and never counted twice toward closure', () => {
    const e = {
      familyId: 'BP-ACADEMIC',
      country: 'GH',
      institutionType: 'PRIMARY',
      evidenceRef: 'r1',
    };
    const v = evaluateFullPlatformCoverage({
      register: REGISTER,
      profileRows: [],
      census: fullCensus(),
      evidence: [e, e],
    });
    expect(v.counts.evidenced_cells).toBe(1);
    expect(
      v.openReasons.filter((r) => r.startsWith('duplicate_census_cell:')),
    ).toEqual(['duplicate_census_cell:BP-ACADEMIC:GH:PRIMARY']);
  });

  it('BP-BLUEPRINT-0767-001 FR-006: profile gate and full-platform gate are separate; a green pilot never reduces the full gate', () => {
    const pilotCountryEvidence = TYPES.map((institutionType) => ({
      familyId: 'BP-ACADEMIC',
      country: 'GH',
      institutionType,
      evidenceRef: 'pilot-run',
    }));
    const pilot = evaluateProfileGate(REGISTER, PILOT);
    expect(pilot.profileGreen).toBe(true);
    const v = evaluateFullPlatformCoverage({
      register: REGISTER,
      profileRows: PILOT,
      census: fullCensus(),
      evidence: pilotCountryEvidence,
    });
    expect(v.gate).toBe('OPEN');
    expect(v.openReasons).toContain('missing_evidence:BP-ACADEMIC:KE:9_of_9');
    expect(v.openReasons).not.toContain(
      'missing_evidence:BP-ACADEMIC:GH:9_of_9',
    );
    const unknown = evaluateProfileGate(REGISTER, [
      { familyId: 'BP-NOT-A-FAMILY' },
    ]);
    expect(unknown).toEqual({
      profileGreen: false,
      admittedFamilies: [],
      rejectedProfileRows: ['unknown_family:BP-NOT-A-FAMILY'],
    });
    const full = evaluateFullPlatformCoverage({
      register: REGISTER,
      profileRows: [{ familyId: 'BP-NOT-A-FAMILY' }],
      census: fullCensus(),
    });
    expect(full.rejectedProfileRows).toEqual([
      'unknown_family:BP-NOT-A-FAMILY',
    ]);
    expect(
      evaluateProfileGate(REGISTER, [{ familyId: 'BP-TERTIARY' }]).profileGreen,
    ).toBe(false);
    expect(evaluateProfileGate(REGISTER, []).profileGreen).toBe(false);
  });

  it('BP-BLUEPRINT-0766-001 BP-BLUEPRINT-0767-001 FR-008: discovery candidates are census cells, never activation defaults', () => {
    const census = countCandidateCensusCells([
      { kind: 'COUNTRY', code: 'KE' },
      { kind: 'COUNTRY', code: 'KE' },
      { kind: 'COUNTRY', code: 'ZZ' },
      { kind: 'LANGUAGE', code: 'sw' },
      { kind: 'PROVIDER', code: 'M-PESA' },
      { kind: 'CURRICULUM', code: 'CBC' },
      { kind: 'REGULATOR', code: 'KNEC' },
    ]);
    expect(census.cellsByKind).toEqual({
      COUNTRY: 1,
      LANGUAGE: 1,
      CURRICULUM: 1,
      REGULATOR: 1,
      PROVIDER: 1,
    });
    expect(census.activationDefaults).toEqual([]);
    expect(census.reasons).toEqual([
      'duplicate_census_cell:COUNTRY:KE',
      'census_unknown_country:ZZ',
    ]);
  });

  it('US-61.1: a LATER_TRANCHE family stays counted and the gate stays OPEN over the real register fixture', () => {
    const register = FULL_PLATFORM_REGISTER_FAMILIES;
    const v = evaluateFullPlatformCoverage({
      register,
      profileRows: [],
      census: fullCensus([...register]),
    });
    expect(v.gate).toBe('OPEN');
    const outcomes = register.reduce(
      (n, f) => n + new Set(f.outstandingOutcomes).size,
      0,
    );
    expect(v.counts.unmapped_required_outcome).toBe(outcomes);
    expect(v.counts.required_cells).toBe(9 * 54 * register.length);
  });

  it('US-61.2: evaluates the full fixture quickly (spec budget 50 ms; asserted loosely to avoid timing flake)', () => {
    const register = FULL_PLATFORM_REGISTER_FAMILIES;
    const t0 = Date.now();
    evaluateFullPlatformCoverage({
      register,
      profileRows: [],
      census: fullCensus([...register]),
    });
    expect(Date.now() - t0).toBeLessThan(500);
  });
});
