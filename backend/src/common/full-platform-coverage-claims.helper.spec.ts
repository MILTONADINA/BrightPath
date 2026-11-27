import {
  censusCountryNames,
  collectOpenApiDescriptions,
  findUnsupportedAvailabilityClaims,
} from './full-platform-coverage-claims.helper';

describe('feature 61 FR-004 availability claims', () => {
  it('BP-BLUEPRINT-0766-001 FR-004: an availability claim for a type or country the profile does not enable is a finding', () => {
    const findings = findUnsupportedAvailabilityClaims(
      [
        {
          source: 'doc',
          text: 'BrightPath is now available for TVET colleges. University support is on the roadmap.',
        },
        { source: 'ui', text: 'Supported in Kenya and Ghana.' },
        { source: 'api', text: 'Serving schools in all 54 African countries.' },
      ],
      ['ke'],
    );
    expect(findings.map((f) => `${f.source}:${f.term}`)).toEqual([
      'doc:college',
      'doc:tvet',
      'ui:GH',
      'api:all-54-countries',
    ]);
  });

  it('BP-BLUEPRINT-0766-001 FR-004: roadmap mentions and refusals are census cells, not claims', () => {
    expect(
      findUnsupportedAvailabilityClaims(
        [
          {
            source: 'doc',
            text: 'The census counts pre-primary, TVET and postgraduate cells in Nigeria.',
          },
          {
            source: 'ui',
            text: "This level is not available in your school's release.",
          },
          {
            source: 'doc',
            text: 'Pre-primary is a later tranche and is not supported yet.',
          },
        ],
        [],
      ),
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0766-001 FR-004: an enabled exact term is allowed, and pre-primary is not read as primary', () => {
    expect(
      findUnsupportedAvailabilityClaims(
        [{ source: 'doc', text: 'Primary schools are supported.' }],
        ['primary'],
      ),
    ).toEqual([]);
    expect(
      findUnsupportedAvailabilityClaims(
        [{ source: 'doc', text: 'Pre-primary is supported.' }],
        ['primary'],
      ).map((f) => f.term),
    ).toEqual(['pre-primary']);
  });

  it('BP-BLUEPRINT-0766-001 FR-004: collects every description and summary of an OpenAPI document', () => {
    const doc = {
      paths: {
        '/x': {
          get: {
            summary: 'S',
            description: 'D',
            responses: { 200: { description: 'OK' } },
          },
        },
      },
    };
    expect(
      collectOpenApiDescriptions(doc)
        .map((s) => s.text)
        .sort(),
    ).toEqual(['D', 'OK', 'S']);
    expect(censusCountryNames().size).toBe(54);
  });
});
