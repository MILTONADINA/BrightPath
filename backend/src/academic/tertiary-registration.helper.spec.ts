import {
  classifyRegistrationCoverage,
  REGISTRATION_COVERAGE_FAMILIES,
  RegistrationCoverageProposal,
} from './tertiary-registration.helper';

/*
 * FR-001 / US-88.1 (BP-BLUEPRINT-0503-001, BP-BLUEPRINT-0503-AC-001).
 * Registration policy is classified separately from timetable, attendance,
 * progression and examination. Approving registration never approves the
 * others, and a proposal without an independent mapping cannot claim coverage.
 */
describe('FR-001 / US-88.1 registration coverage classification (BP-BLUEPRINT-0503-001)', () => {
  const fullMappings: RegistrationCoverageProposal['mappings'] = {
    registration: true,
    timetable: true,
    attendance: true,
    progression: true,
    examination: true,
  };

  it('approving registration alone activates only registration and claims no other coverage', () => {
    const result = classifyRegistrationCoverage({
      approved: ['registration'],
      mappings: fullMappings,
      claims: [],
    });
    expect(result.registrationApproved).toBe(true);
    expect(result.activatedFamilies).toEqual(['registration']);
    expect(result.coverage.timetable).toBe('not_claimed');
    expect(result.coverage.attendance).toBe('not_claimed');
    expect(result.coverage.progression).toBe('not_claimed');
    expect(result.coverage.examination).toBe('not_claimed');
  });

  it('a proposal with the independent mapping removed cannot claim the omitted outcome', () => {
    const result = classifyRegistrationCoverage({
      approved: ['registration'],
      mappings: { ...fullMappings, examination: false },
      claims: ['registration', 'examination'],
    });
    expect(result.coverage.examination).toBe('refused_mapping_missing');
    expect(result.coverage.registration).toBe('covered');
  });

  it('a mapped claim is covered but is not activation without its own approval', () => {
    const result = classifyRegistrationCoverage({
      approved: ['registration'],
      mappings: fullMappings,
      claims: ['timetable'],
    });
    expect(result.coverage.timetable).toBe('covered');
    expect(result.activatedFamilies).toEqual(['registration']);
  });

  it('emits no effect for any family', () => {
    const result = classifyRegistrationCoverage({
      approved: [...REGISTRATION_COVERAGE_FAMILIES],
      mappings: fullMappings,
      claims: [...REGISTRATION_COVERAGE_FAMILIES],
    });
    expect(result.effects).toEqual([]);
  });
});
