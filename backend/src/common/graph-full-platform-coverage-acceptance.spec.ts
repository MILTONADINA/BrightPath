import { readFileSync } from 'fs';
import { join } from 'path';
import {
  AFRICAN_UN_MEMBER_COUNTRY_CODES,
  CENSUS_INSTITUTION_TYPES,
  INSTITUTION_SCHOOL_LEVELS,
} from './full-platform-coverage-census.catalogue';
import { FULL_PLATFORM_REGISTER_FAMILIES } from './full-platform-coverage-register.fixture';
import {
  CoverageFamilyRow,
  evaluateFullPlatformCoverage,
  evaluateProfileGate,
} from './graph-full-platform-coverage-policy-helper';
import {
  collectOpenApiDescriptions,
  findUnsupportedAvailabilityClaims,
} from './full-platform-coverage-claims.helper';
import {
  ActiveReleaseProfile,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
  admittedLevelsOf,
} from './active-release-profile';
import {
  isLevelAdmitted,
  resolveInstitutionLevel,
} from '../institution/institution-level-admission.helper';
import { FullPlatformCoverageService } from '../platform/full-platform-coverage.service';

const REGISTER = FULL_PLATFORM_REGISTER_FAMILIES;
const census = (register: readonly CoverageFamilyRow[]) => ({
  countries: [...AFRICAN_UN_MEMBER_COUNTRY_CODES],
  institutionTypes: [...CENSUS_INSTITUTION_TYPES],
  familyIds: register.map((r) => r.familyId),
});

const LEVEL_PATHS = [
  '/api/v1/institution/pre-primary/stats',
  '/api/v1/preprimary/students/s/daily-report',
  '/api/v1/institution/primary/stats',
  '/api/v1/institution/jss/clubs',
  '/api/v1/institution/junior-secondary/stats',
  '/api/v1/institution/secondary/stats',
];

describe('graph full-platform-coverage acceptance', () => {
  it('BP-BLUEPRINT-0766-AC-001: Unfinished family moved to a later tranche stays accounted for', () => {
    const before = evaluateFullPlatformCoverage({
      register: REGISTER,
      profileRows: [],
      census: census(REGISTER),
    });
    const moved = REGISTER.map((r) =>
      r.familyId === 'BP-TERTIARY' ? { ...r, state: 'LATER_TRANCHE' } : r,
    );
    const after = evaluateFullPlatformCoverage({
      register: moved,
      profileRows: [],
      census: census(moved),
    });
    expect(after.counts.unmapped_required_outcome).toBe(
      before.counts.unmapped_required_outcome,
    );
    expect(
      after.openReasons.some((r) =>
        r.startsWith('unmapped_outcomes:BP-TERTIARY:LATER_TRANCHE:'),
      ),
    ).toBe(true);
    expect(after.gate).toBe('OPEN');

    // No reachable success path: the unsigned profile admits no level.
    const admitted = admittedLevelsOf(UNSIGNED_EMPTY_RELEASE_PROFILE);
    for (const path of LEVEL_PATHS)
      expect(isLevelAdmitted(resolveInstitutionLevel(path), admitted)).toBe(
        false,
      );

    // No availability claim names the family in the coverage responses.
    const service = new FullPlatformCoverageService(
      UNSIGNED_EMPTY_RELEASE_PROFILE,
      moved,
    );
    const page = service.census({ limit: 100 });
    const family = service.family('BP-TERTIARY');
    expect(family.state).toBe('LATER_TRANCHE');
    expect(family.outstandingOutcome).toBeGreaterThan(0);
    const texts = [JSON.stringify(page), JSON.stringify(family)].map(
      (text, i) => ({ source: `response-${i}`, text }),
    );
    expect(findUnsupportedAvailabilityClaims(texts, [])).toEqual([]);
  });

  it('BP-BLUEPRINT-0767-AC-001: Census omitting TVET, postgraduate or a country keeps the gate open', () => {
    const pilotRegister = REGISTER.map((r, i) =>
      i === 0 ? { ...r, state: 'ENABLED_IN_PROFILE' } : r,
    );
    const pilotRows = [{ familyId: pilotRegister[0].familyId }];
    expect(evaluateProfileGate(pilotRegister, pilotRows).profileGreen).toBe(
      true,
    );
    const full = census(pilotRegister);
    const cases: Array<[Partial<typeof full>, string]> = [
      [
        { institutionTypes: full.institutionTypes.filter((t) => t !== 'TVET') },
        'census_missing_institution_type:TVET',
      ],
      [
        {
          institutionTypes: full.institutionTypes.filter(
            (t) => t !== 'POSTGRADUATE',
          ),
        },
        'census_missing_institution_type:POSTGRADUATE',
      ],
      [
        { countries: full.countries.filter((c) => c !== 'NG') },
        'census_missing_country:NG',
      ],
    ];
    for (const [omit, reason] of cases) {
      const withPilot = evaluateFullPlatformCoverage({
        register: pilotRegister,
        profileRows: pilotRows,
        census: { ...full, ...omit },
      });
      const withoutPilot = evaluateFullPlatformCoverage({
        register: pilotRegister,
        profileRows: [],
        census: { ...full, ...omit },
      });
      expect(withPilot.gate).toBe('OPEN');
      expect(withPilot.openReasons).toContain(reason);
      expect(
        withPilot.counts.missing_country_institution_evidence,
      ).toBeGreaterThan(0);
      expect({ ...withPilot, rejectedProfileRows: [] }).toEqual({
        ...withoutPilot,
        rejectedProfileRows: [],
      });
    }
  });
});

describe('feature 61 acceptance rows', () => {
  it('BP-BLUEPRINT-0766-001 FR-003: every school level and alias resolves, and an unrecognised segment refuses', () => {
    expect(LEVEL_PATHS.map(resolveInstitutionLevel)).toEqual([
      'PRE_PRIMARY',
      'PRE_PRIMARY',
      'PRIMARY',
      'JUNIOR_SECONDARY',
      'JUNIOR_SECONDARY',
      'SECONDARY',
    ]);
    expect(resolveInstitutionLevel('/api/v1/institution/unknown/x')).toBeNull();
    expect(resolveInstitutionLevel('/api/v1/institution/%70rimary/stats')).toBe(
      'PRIMARY',
    );
    const forged: ActiveReleaseProfile = {
      profileId: 'PILOT',
      signed: false,
      rows: [],
      admittedLevels: [...INSTITUTION_SCHOOL_LEVELS],
    };
    expect(admittedLevelsOf(forged).size).toBe(0);
  });

  it('BP-BLUEPRINT-0766-001 FR-004: the generated coverage OpenAPI descriptions carry no unsupported availability claim', () => {
    const file = join(__dirname, '..', '..', 'openapi.json');
    const doc = JSON.parse(readFileSync(file, 'utf8')) as {
      paths?: Record<string, unknown>;
    };
    const coveragePaths = Object.fromEntries(
      Object.entries(doc.paths ?? {}).filter(([p]) =>
        p.includes('/platform/coverage'),
      ),
    );
    expect(
      findUnsupportedAvailabilityClaims(
        collectOpenApiDescriptions(coveragePaths),
        [],
      ),
    ).toEqual([]);
    const reach = findUnsupportedAvailabilityClaims(
      collectOpenApiDescriptions(doc),
      [],
    ).filter((f) => f.term === 'all-54-countries');
    expect(reach).toEqual([]);
  });

  it('BP-BLUEPRINT-0766-001 BP-BLUEPRINT-0767-001 FR-007: the census read is server-derived; the response carries no tenant, school or learner field', () => {
    const service = new FullPlatformCoverageService(
      UNSIGNED_EMPTY_RELEASE_PROFILE,
      REGISTER,
    );
    const first = service.census({ limit: 100 });
    expect(Object.keys(first).sort()).toEqual([
      'counts',
      'evaluatedAt',
      'gate',
      'openReasons',
      'page',
      'registerDigest',
    ]);
    expect(first.openReasons.length).toBeLessThanOrEqual(100);
    expect(Object.keys(first.counts).sort()).toEqual([
      'evidenced_cells',
      'missing_country_institution_evidence',
      'required_cells',
      'unmapped_required_outcome',
    ]);
    expect(JSON.stringify(first)).not.toMatch(
      /tenant_id|school_id|organization_id|student_id|learner_id/i,
    );
    const second = service.census({
      limit: 100,
      cursor: first.page.next ?? undefined,
    });
    expect(second.openReasons[0]).not.toBe(first.openReasons[0]);
    expect(() => service.family('BP-NOT-A-FAMILY')).toThrow();
  });
});
