import {
  allocateSection,
  appendAcademicPeriodVersion,
  prerequisiteCycle,
  publishCatalogueClosure,
  publishOffering,
} from './tertiary-registration.helper';

const dates = {
  periodId: 'per-1',
  model: 'semester' as const,
  timezone: 'Africa/Nairobi',
  startDate: '2026-02-01',
  endDate: '2026-04-30',
  registrationStart: '2026-01-01',
  registrationEnd: '2026-01-15',
  addDropEnd: '2026-02-15',
  examStart: '2026-05-01',
  examEnd: '2026-05-15',
  resultPublicationDate: '2026-06-15',
  effectiveFrom: '2026-01-01',
};

describe('tertiary registration refusals', () => {
  it('refuses a missing timezone, an impossible date and a bad break', () => {
    expect(
      appendAcademicPeriodVersion([], { ...dates, timezone: '' }).reason,
    ).toBe('timezone_invalid');
    expect(
      appendAcademicPeriodVersion([], { ...dates, timezone: 'Not/AZone' })
        .reason,
    ).toBe('timezone_invalid');
    expect(
      appendAcademicPeriodVersion([], { ...dates, startDate: '2026-02-31' })
        .reason,
    ).toBe('date_invalid');
    expect(
      appendAcademicPeriodVersion([], {
        ...dates,
        midBreakStart: 'nope',
        midBreakEnd: '2026-03-02',
      }).reason,
    ).toBe('date_invalid');
  });

  it('refuses an overloaded lecturer', () => {
    expect(
      publishOffering({
        hasOfferingCreateAuthority: true,
        catalogueCurrent: true,
        programmeCurrent: true,
        periodCurrent: true,
        providerAdmitted: true,
        lecturers: [
          {
            id: 'l1',
            qualified: true,
            assignmentCurrent: true,
            workloadOk: false,
          },
        ],
        capacity: { physical: 10, instructional: 10, safety: 10 },
      }),
    ).toEqual({ status: 'refused', reason: 'lecturer_workload_exceeded' });
  });

  it('replays a second allocation and refuses the wrong actor or a missing section', () => {
    const prior = {
      learnerId: 'stu-1',
      courseId: 'c1',
      sectionId: 's1',
      intentId: 'intent-a',
    };
    expect(
      allocateSection({
        policyMode: 'learner_choice',
        policyVersion: 1,
        requestPolicyVersion: 1,
        actor: 'allocator',
        learnerId: 'stu-1',
        courseId: 'c1',
        sectionId: 's2',
        intentId: 'intent-b',
        sections: [],
        allocations: [prior],
      }).status,
    ).toBe('replayed');
    expect(
      allocateSection({
        policyMode: 'administrator_placement',
        policyVersion: 1,
        requestPolicyVersion: 1,
        actor: 'allocator',
        learnerId: 'stu-2',
        courseId: 'c1',
        sectionId: 'missing',
        intentId: 'intent-c',
        sections: [{ id: 's1', courseId: 'c1', seatsRemaining: 1 }],
        allocations: [],
      }),
    ).toEqual({ status: 'refused', reason: 'section_not_found' });
    expect(
      allocateSection({
        policyMode: 'learner_choice',
        policyVersion: 1,
        requestPolicyVersion: 1,
        actor: 'allocator',
        learnerId: 'stu-9',
        courseId: 'c9',
        sectionId: 's9',
        intentId: 'intent-d',
        sections: [{ id: 's9', courseId: 'c9', seatsRemaining: 1 }],
        allocations: [],
      }),
    ).toEqual({ status: 'refused', reason: 'wrong_authority' });
  });

  it('skips a node already seen and refuses an unreviewed dependency', () => {
    const graph = new Map<string, string[]>([
      ['a', ['b']],
      ['b', ['c']],
      ['c', ['b']],
    ]);
    expect(prerequisiteCycle(graph, 'a')).toBe(false);
    expect(
      publishCatalogueClosure({
        leafId: 'leaf-1',
        publisherAuthorised: true,
        publisherIsDraftEditor: false,
        stalePublisherAuthority: false,
        items: [
          {
            kind: 'course',
            id: 'c1',
            leafId: 'leaf-1',
            reviewed: true,
            dependsOn: ['c2'],
          },
          {
            kind: 'course',
            id: 'c2',
            leafId: 'leaf-1',
            reviewed: false,
            dependsOn: [],
          },
        ],
      }),
    ).toEqual({ status: 'refused', reason: 'unreviewed_component' });
  });
});
