import {
  allocateSection,
  assignWithinWorkload,
  offerReleasedSeat,
  projectWorkload,
  publishOffering,
  OfferingPublishInput,
  WorkloadAssignment,
  WorkloadRule,
} from './tertiary-registration.helper';

/*
 * FR-015 / FR-016 / FR-017 / FR-018 (US-88.7, US-88.8). BP-BLUEPRINT-0509-001,
 * BP-BLUEPRINT-0510-001, BP-BLUEPRINT-0511-001, BP-BLUEPRINT-0512-001.
 */

describe('FR-015 / US-88.7 bounded waitlist offer (BP-BLUEPRINT-0509-001)', () => {
  const positions = [
    { learnerId: 'l-2', rank: 2, eligible: true },
    { learnerId: 'l-1', rank: 1, eligible: false },
    { learnerId: 'l-3', rank: 3, eligible: true },
  ];

  it('one released seat yields exactly one offer to the first eligible position', () => {
    const out = offerReleasedSeat({
      releaseId: 'rel-1',
      offeringId: 'off-A',
      positions,
      existingOffers: [],
      expiresAt: '2027-01-20T00:00:00Z',
      notificationOk: true,
    });
    expect(out.offer?.learnerId).toBe('l-2');
    expect(out.offer?.status).toBe('offered');
    expect(out.remainingLearners).toEqual(['l-1', 'l-3']);
  });

  it('two workers observing one release create at most one offer', () => {
    const first = offerReleasedSeat({
      releaseId: 'rel-1',
      offeringId: 'off-A',
      positions,
      existingOffers: [],
      expiresAt: '2027-01-20T00:00:00Z',
      notificationOk: true,
    });
    const second = offerReleasedSeat({
      releaseId: 'rel-1',
      offeringId: 'off-A',
      positions,
      existingOffers: first.offer ? [first.offer] : [],
      expiresAt: '2027-01-20T00:00:00Z',
      notificationOk: true,
    });
    expect(second.replayed).toBe(true);
    expect(second.offer).toEqual(first.offer);
  });

  it('a notification failure keeps the offer pending and leaves other positions untouched', () => {
    const out = offerReleasedSeat({
      releaseId: 'rel-2',
      offeringId: 'off-A',
      positions,
      existingOffers: [],
      expiresAt: '2027-01-20T00:00:00Z',
      notificationOk: false,
    });
    expect(out.offer?.status).toBe('notification_pending');
    expect(out.remainingLearners).toEqual(['l-1', 'l-3']);
  });

  it('no eligible position creates no offer and enrols nobody', () => {
    const out = offerReleasedSeat({
      releaseId: 'rel-3',
      offeringId: 'off-A',
      positions: [{ learnerId: 'l-9', rank: 1, eligible: false }],
      existingOffers: [],
      expiresAt: '2027-01-20T00:00:00Z',
      notificationOk: true,
    });
    expect(out.offer).toBeUndefined();
  });
});

describe('FR-016 / US-88.8 offering publication (BP-BLUEPRINT-0510-001)', () => {
  const base = (): OfferingPublishInput => ({
    hasOfferingCreateAuthority: true,
    catalogueCurrent: true,
    programmeCurrent: true,
    periodCurrent: true,
    providerAdmitted: true,
    lecturers: [
      {
        id: 'staff-1',
        qualified: true,
        assignmentCurrent: true,
        workloadOk: true,
      },
    ],
    capacity: { physical: 60, instructional: 40, safety: 50 },
  });

  it('a coordinator with offering-create authority publishes without a teaching assignment', () => {
    expect(publishOffering({ ...base(), lecturers: [] })).toEqual({
      status: 'published',
      effectiveCapacity: 40,
    });
  });

  it.each([
    ['hasOfferingCreateAuthority', false, 'publish_authority_missing'],
    ['catalogueCurrent', false, 'catalogue_version_stale'],
    ['programmeCurrent', false, 'programme_version_stale'],
    ['periodCurrent', false, 'period_version_stale'],
    ['providerAdmitted', false, 'provider_not_admitted'],
  ] as const)('refuses on %s as %s', (field, value, reason) => {
    expect(publishOffering({ ...base(), [field]: value })).toEqual({
      status: 'refused',
      reason,
    });
  });

  it('a stale or unqualified lecturer refuses only the publication that uses that assignment', () => {
    expect(
      publishOffering({
        ...base(),
        lecturers: [
          {
            id: 'staff-1',
            qualified: true,
            assignmentCurrent: false,
            workloadOk: true,
          },
        ],
      }),
    ).toEqual({ status: 'refused', reason: 'lecturer_assignment_stale' });
    expect(
      publishOffering({
        ...base(),
        lecturers: [
          {
            id: 'staff-1',
            qualified: false,
            assignmentCurrent: true,
            workloadOk: true,
          },
        ],
      }),
    ).toEqual({ status: 'refused', reason: 'lecturer_not_qualified' });
  });

  it('an override above physical or safety capacity is refused; one within it publishes', () => {
    const over = publishOffering({
      ...base(),
      capacity: { physical: 60, instructional: 40, safety: 50, override: 15 },
    });
    expect(over).toEqual({
      status: 'refused',
      reason: 'override_exceeds_safety',
    });
    const within = publishOffering({
      ...base(),
      capacity: { physical: 60, instructional: 40, safety: 50, override: 5 },
    });
    expect(within).toEqual({ status: 'published', effectiveCapacity: 45 });
  });
});

describe('FR-017 / US-88.8 workload projection and racing assignments (BP-BLUEPRINT-0511-001)', () => {
  const rule: WorkloadRule = {
    version: 3,
    maxCourses: 4,
    maxCreditHundredths: 2000,
  };
  const a = (
    courseId: string,
    credits: number,
    schoolId = 'school-1',
    endedAt?: string,
  ): WorkloadAssignment => ({
    schoolId,
    courseId,
    creditHundredths: credits,
    contactHundredths: 300,
    endedAt,
  });

  it('projects exact course count, credit total and contact total with the rule version', () => {
    const list = [
      a('c1', 500),
      a('c2', 1000),
      a('c3', 250, 'school-1', '2026-12-01'),
    ];
    expect(
      projectWorkload(list, { schoolId: 'school-1', authorised: true }, rule),
    ).toEqual({
      ruleVersion: 3,
      courseCount: 2,
      teachingCreditHundredths: 1500,
      contactHundredths: 600,
    });
  });

  it('another school or an unauthorised viewer sees neither rows nor totals', () => {
    const list = [a('c1', 500)];
    expect(
      projectWorkload(list, { schoolId: 'school-2', authorised: true }, rule)
        ?.courseCount,
    ).toBe(0);
    expect(
      projectWorkload(list, { schoolId: 'school-1', authorised: false }, rule),
    ).toBeNull();
  });

  it('racing assignments at the four-course limit: the fifth refuses without an override', () => {
    let current: WorkloadAssignment[] = [];
    for (const c of ['c1', 'c2', 'c3', 'c4']) {
      const out = assignWithinWorkload(current, a(c, 300), rule);
      expect(out.status).toBe('assigned');
      if (out.status === 'assigned') current = out.assignments;
    }
    expect(assignWithinWorkload(current, a('c5', 300), rule)).toEqual({
      status: 'refused',
      reason: 'workload_limit',
    });
  });

  it('an authorised override for the same rule version admits the assignment', () => {
    const current = [a('c1', 300), a('c2', 300), a('c3', 300), a('c4', 300)];
    expect(
      assignWithinWorkload(current, a('c5', 300), rule, {
        ruleVersion: 3,
        authorised: true,
      }).status,
    ).toBe('assigned');
    expect(
      assignWithinWorkload(current, a('c5', 300), rule, {
        ruleVersion: 2,
        authorised: true,
      }).status,
    ).toBe('refused');
  });

  it('a rule with no decided limit refuses instead of defaulting', () => {
    expect(
      assignWithinWorkload([], a('c1', 300), {
        version: 1,
        maxCourses: undefined,
        maxCreditHundredths: 2000,
      }),
    ).toEqual({ status: 'refused', reason: 'rule_unconfigured' });
  });

  it('ending an assignment changes the current projection but leaves the historical row', () => {
    const history = [a('c1', 300), a('c2', 300, 'school-1', '2026-10-01')];
    const now = projectWorkload(
      history,
      { schoolId: 'school-1', authorised: true },
      rule,
    );
    expect(now?.courseCount).toBe(1);
    expect(history).toHaveLength(2);
    expect(history[1].endedAt).toBe('2026-10-01');
  });
});

describe('FR-018 / US-88.8 section allocation policy (BP-BLUEPRINT-0512-001)', () => {
  const sections = [
    { id: 'sec-A', courseId: 'course-1', seatsRemaining: 1 },
    { id: 'sec-B', courseId: 'course-1', seatsRemaining: 0 },
  ];
  const req = (over: Partial<Parameters<typeof allocateSection>[0]> = {}) => ({
    policyMode: 'learner_choice' as const,
    policyVersion: 1,
    requestPolicyVersion: 1,
    actor: 'learner' as const,
    learnerId: 'learner-1',
    courseId: 'course-1',
    sectionId: 'sec-A',
    intentId: 'intent-1',
    sections,
    allocations: [],
    ...over,
  });

  it('learner choice allocates the selected available section once', () => {
    const out = allocateSection(req());
    expect(out.status).toBe('allocated');
  });

  it('a duplicate response loss with the same intent does not allocate twice', () => {
    const first = allocateSection(req());
    if (first.status !== 'allocated') throw new Error('expected allocation');
    const replay = allocateSection(req({ allocations: [first.allocation] }));
    expect(replay).toEqual({
      status: 'replayed',
      allocation: first.allocation,
    });
  });

  it('learner choice requested under an administrator-placement profile is denied', () => {
    expect(
      allocateSection(req({ policyMode: 'administrator_placement' })),
    ).toEqual({
      status: 'refused',
      reason: 'learner_choice_denied',
    });
  });

  it('under administrator placement only the allocator places the learner', () => {
    expect(
      allocateSection(
        req({ policyMode: 'administrator_placement', actor: 'allocator' }),
      ).status,
    ).toBe('allocated');
  });

  it('changing the policy before commit gives a typed refusal', () => {
    expect(allocateSection(req({ requestPolicyVersion: 0 }))).toEqual({
      status: 'refused',
      reason: 'policy_changed',
    });
  });

  it('a full section refuses with section_full', () => {
    expect(allocateSection(req({ sectionId: 'sec-B' }))).toEqual({
      status: 'refused',
      reason: 'section_full',
    });
  });
});
