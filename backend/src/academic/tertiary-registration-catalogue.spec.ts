import {
  CatalogueManifestItem,
  CourseDraftContext,
  CourseDraftInput,
  evaluatePrerequisite,
  prerequisiteCycle,
  publishCatalogueClosure,
  validateCourseDraft,
  validateProgrammeDraft,
} from './tertiary-registration.helper';

/*
 * FR-019 / FR-020 / FR-021 / FR-006 (US-88.4, US-88.9). BP-TERTIARY-PROGRAMME-VERSION-001,
 * BP-TERTIARY-COURSE-VERSION-001, BP-TERTIARY-CATALOGUE-PUBLISH-001, BP-BLUEPRINT-0506-001.
 */

const leaf = 'leaf-school-1';

const ctx = (over: Partial<CourseDraftContext> = {}): CourseDraftContext => ({
  leafId: leaf,
  known: new Map([
    ['MTH101', { leafId: leaf }],
    ['MTH201', { leafId: leaf }],
    ['PHY101', { leafId: 'leaf-other' }],
  ]),
  prerequisiteGraph: new Map([['MTH101', []]]),
  existingCodes: new Set(['MTH101']),
  baseVersion: 2,
  latestVersion: 2,
  ...over,
});

const draft = (over: Partial<CourseDraftInput> = {}): CourseDraftInput => ({
  courseCode: 'MTH201',
  namespace: 'school-1',
  leafId: leaf,
  prerequisites: ['MTH101'],
  corequisites: [],
  equivalencies: [],
  loadUnits: { credit: 3 },
  ...over,
});

describe('FR-020 / US-88.9 course draft versions (BP-TERTIARY-COURSE-VERSION-001)', () => {
  it('a valid same-leaf draft gets the next immutable version', () => {
    expect(validateCourseDraft(draft(), ctx())).toEqual({
      status: 'valid',
      version: 3,
    });
  });

  it('refuses a duplicate identity in the namespace', () => {
    expect(validateCourseDraft(draft({ courseCode: 'MTH101' }), ctx())).toEqual(
      {
        status: 'refused',
        reason: 'duplicate_identity',
      },
    );
  });

  it('refuses an unknown reference and a cross-school reference', () => {
    expect(
      validateCourseDraft(draft({ prerequisites: ['NOPE'] }), ctx()),
    ).toEqual({
      status: 'refused',
      reason: 'unknown_reference',
    });
    expect(
      validateCourseDraft(draft({ corequisites: ['PHY101'] }), ctx()),
    ).toEqual({
      status: 'refused',
      reason: 'cross_leaf_reference',
    });
  });

  it('refuses a prerequisite cycle', () => {
    const graph = new Map([['MTH101', ['MTH201']]]);
    expect(
      validateCourseDraft(
        draft({ prerequisites: ['MTH101'] }),
        ctx({ prerequisiteGraph: graph, existingCodes: new Set() }),
      ),
    ).toEqual({ status: 'refused', reason: 'prerequisite_cycle' });
  });

  it('a co-requisite pair is not a prohibited cycle', () => {
    const graph = new Map([['MTH101', []]]);
    expect(
      validateCourseDraft(
        draft({ prerequisites: [], corequisites: ['MTH101'] }),
        ctx({ prerequisiteGraph: graph }),
      ).status,
    ).toBe('valid');
    expect(
      prerequisiteCycle(
        new Map([
          ['A', ['B']],
          ['B', []],
        ]),
        'A',
      ),
    ).toBe(false);
  });

  it('refuses a stale base', () => {
    expect(validateCourseDraft(draft(), ctx({ baseVersion: 1 }))).toEqual({
      status: 'refused',
      reason: 'stale_base',
    });
  });
});

describe('FR-019 / US-88.9 programme draft versions (BP-TERTIARY-PROGRAMME-VERSION-001)', () => {
  const base = {
    leafId: leaf,
    componentLeafIds: [leaf, leaf],
    ruleProvenance: ['rule-credit-v1', 'rule-contact-v1'],
    effectiveFrom: '2027-01-01',
    effectiveTo: '2028-01-01',
    baseVersion: 4,
    latestVersion: 4,
  };

  it('a valid programme draft gets the next version', () => {
    expect(validateProgrammeDraft(base)).toEqual({
      status: 'valid',
      version: 5,
    });
  });

  it('refuses a wrong-leaf component, missing rule provenance, invalid interval and stale base', () => {
    expect(
      validateProgrammeDraft({ ...base, componentLeafIds: ['leaf-other'] }),
    ).toEqual({
      status: 'refused',
      reason: 'cross_leaf_reference',
    });
    expect(
      validateProgrammeDraft({ ...base, ruleProvenance: [undefined] }),
    ).toEqual({
      status: 'refused',
      reason: 'rule_provenance_missing',
    });
    expect(
      validateProgrammeDraft({ ...base, effectiveTo: '2026-01-01' }),
    ).toEqual({
      status: 'refused',
      reason: 'invalid_interval',
    });
    expect(validateProgrammeDraft({ ...base, baseVersion: 3 })).toEqual({
      status: 'refused',
      reason: 'stale_base',
    });
  });
});

describe('FR-021 / US-88.9 catalogue closure publish (BP-TERTIARY-CATALOGUE-PUBLISH-001)', () => {
  const items = (): CatalogueManifestItem[] => [
    {
      kind: 'faculty',
      id: 'fac-1',
      leafId: leaf,
      reviewed: true,
      dependsOn: [],
    },
    {
      kind: 'course',
      id: 'MTH201',
      leafId: leaf,
      reviewed: true,
      dependsOn: ['fac-1'],
    },
  ];
  const input = (
    over: Partial<Parameters<typeof publishCatalogueClosure>[0]> = {},
  ) => ({
    leafId: leaf,
    items: items(),
    publisherAuthorised: true,
    publisherIsDraftEditor: false,
    stalePublisherAuthority: false,
    ...over,
  });

  it('a valid reviewed closure publishes as one manifest', () => {
    expect(publishCatalogueClosure(input())).toEqual({
      status: 'published',
      itemCount: 2,
    });
  });

  it('draft-edit authority alone cannot publish', () => {
    expect(
      publishCatalogueClosure(
        input({ publisherAuthorised: false, publisherIsDraftEditor: true }),
      ),
    ).toEqual({ status: 'refused', reason: 'publisher_authority' });
  });

  it('a missing dependency, an unreviewed component or a wrong-leaf component refuses the whole manifest', () => {
    const missing = input({
      items: [
        {
          kind: 'course',
          id: 'MTH201',
          leafId: leaf,
          reviewed: true,
          dependsOn: ['fac-9'],
        },
      ],
    });
    expect(publishCatalogueClosure(missing)).toEqual({
      status: 'refused',
      reason: 'missing_dependency',
    });
    const unreviewed = input({
      items: [
        {
          kind: 'course',
          id: 'MTH201',
          leafId: leaf,
          reviewed: false,
          dependsOn: [],
        },
      ],
    });
    expect(publishCatalogueClosure(unreviewed)).toEqual({
      status: 'refused',
      reason: 'unreviewed_component',
    });
    const wrongLeaf = input({
      items: [
        {
          kind: 'course',
          id: 'MTH201',
          leafId: 'leaf-other',
          reviewed: true,
          dependsOn: [],
        },
      ],
    });
    expect(publishCatalogueClosure(wrongLeaf)).toEqual({
      status: 'refused',
      reason: 'wrong_leaf',
    });
  });
});

describe('FR-006 / US-88.4 prerequisite decision with exact evidence (BP-BLUEPRINT-0506-001)', () => {
  const base = {
    requiredCourseCode: 'MTH101',
    ruleVersion: 7,
    catalogueVersion: 12,
    liveCatalogueVersion: 12,
  };

  it('a passed published achievement meets the rule and records exact versions', () => {
    const out = evaluatePrerequisite({
      ...base,
      achievements: [
        {
          courseCode: 'MTH101',
          achievementVersion: 3,
          grade: 'published',
          passed: true,
        },
      ],
    });
    expect(out).toEqual({
      outcome: 'met',
      ruleVersion: 7,
      catalogueVersion: 12,
      evidence: [
        {
          courseCode: 'MTH101',
          achievementVersion: 3,
          transferEquivalencyId: undefined,
        },
      ],
    });
  });

  it('a transfer equivalency corrected during evaluation yields a safe appeal outcome with the exact evidence', () => {
    const out = evaluatePrerequisite({
      ...base,
      achievements: [
        {
          courseCode: 'MTH101',
          achievementVersion: 3,
          grade: 'published',
          passed: true,
          transferEquivalency: { id: 'eq-1', corrected: true },
        },
      ],
    });
    expect(out.outcome).toBe('appeal_required');
    expect(out.evidence[0].transferEquivalencyId).toBe('eq-1');
  });

  it('an unpublished grade yields appeal_required; a changed catalogue yields stale_catalogue', () => {
    expect(
      evaluatePrerequisite({
        ...base,
        achievements: [
          {
            courseCode: 'MTH101',
            achievementVersion: 3,
            grade: 'unpublished',
            passed: true,
          },
        ],
      }).outcome,
    ).toBe('appeal_required');
    expect(
      evaluatePrerequisite({
        ...base,
        liveCatalogueVersion: 13,
        achievements: [],
      }).outcome,
    ).toBe('stale_catalogue');
  });

  it('an approved waiver for the same rule version waives; a missing one stays unmet', () => {
    expect(
      evaluatePrerequisite({
        ...base,
        achievements: [],
        waiver: { ruleVersion: 7, approved: true },
      }).outcome,
    ).toBe('waived');
    expect(
      evaluatePrerequisite({
        ...base,
        achievements: [],
        waiver: { ruleVersion: 6, approved: true },
      }).outcome,
    ).toBe('unmet');
  });
});
