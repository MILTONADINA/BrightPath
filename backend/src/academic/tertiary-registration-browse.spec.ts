import {
  browsePublishedOfferings,
  BrowsableOffering,
  saveRegistrationDraft,
} from './tertiary-registration.helper';

/*
 * FR-022 / FR-023 / US-88.10 (BP-TERTIARY-OFFERING-BROWSE-001, BP-TERTIARY-REGISTRATION-DRAFT-001).
 */

const offerings: BrowsableOffering[] = [
  {
    id: 'o1',
    schoolId: 's1',
    programmeId: 'p1',
    periodId: 'per1',
    published: true,
    category: 'core',
    seatsRemaining: 3,
    startsAt: '2027-01-11T08:00',
    endsAt: '2027-01-11T10:00',
  },
  {
    id: 'o2',
    schoolId: 's1',
    programmeId: 'p1',
    periodId: 'per1',
    published: true,
    category: 'core',
    seatsRemaining: 0,
    startsAt: '2027-01-11T09:00',
    endsAt: '2027-01-11T11:00',
  },
  {
    id: 'o3',
    schoolId: 's1',
    programmeId: 'p1',
    periodId: 'per1',
    published: false,
    category: 'core',
    seatsRemaining: 9,
    startsAt: '2027-01-12T08:00',
    endsAt: '2027-01-12T10:00',
  },
  {
    id: 'o4',
    schoolId: 's2',
    programmeId: 'p1',
    periodId: 'per1',
    published: true,
    category: 'core',
    seatsRemaining: 9,
    startsAt: '2027-01-12T08:00',
    endsAt: '2027-01-12T10:00',
  },
  {
    id: 'o5',
    schoolId: 's1',
    programmeId: 'p9',
    periodId: 'per1',
    published: true,
    category: 'elective',
    seatsRemaining: 9,
    startsAt: '2027-01-12T08:00',
    endsAt: '2027-01-12T10:00',
  },
];

const learner = {
  id: 'l1',
  schoolId: 's1',
  programmeId: 'p1',
  periodId: 'per1',
  membershipActive: true,
};

const browse = (
  over: Partial<Parameters<typeof browsePublishedOfferings>[0]['query']> = {},
) =>
  browsePublishedOfferings({
    offerings,
    learner,
    policyCategories: ['core', 'elective'],
    query: { categories: [], limit: 100, queryHash: 'q1', ...over },
  });

describe('FR-022 / US-88.10 published offering browse (BP-TERTIARY-OFFERING-BROWSE-001)', () => {
  it('shows only published offerings of the exact school, programme and period', () => {
    const out = browse();
    expect(out.status).toBe('ok');
    if (out.status === 'ok') {
      expect(out.rows.map((r) => r.id)).toEqual(['o1', 'o2']);
      expect(out.count).toBe(2);
    }
  });

  it('labels capacity truthfully and marks eligibility as advisory', () => {
    const out = browse();
    if (out.status !== 'ok') throw new Error('expected ok');
    expect(out.rows.map((r) => [r.id, r.capacity, r.eligibility])).toEqual([
      ['o1', 'available', 'advisory'],
      ['o2', 'full', 'advisory'],
    ]);
  });

  it('filters by a policy-selected category and refuses a category outside the policy', () => {
    const out = browse({ categories: ['elective'] });
    if (out.status !== 'ok') throw new Error('expected ok');
    expect(out.state).toBe('empty');
    expect(out.count).toBe(0);
    expect(browse({ categories: ['unlisted'] })).toEqual({
      status: 'refused',
      reason: 'category_not_selectable',
    });
  });

  it('paginates with at most 100 rows per page and a cursor that continues the same query', () => {
    const page1 = browsePublishedOfferings({
      offerings,
      learner,
      policyCategories: ['core'],
      query: { categories: [], limit: 1, queryHash: 'q1' },
    });
    if (page1.status !== 'ok') throw new Error('expected ok');
    expect(page1.rows.map((r) => r.id)).toEqual(['o1']);
    expect(page1.nextCursor).toBe('q1:1');
    const page2 = browsePublishedOfferings({
      offerings,
      learner,
      policyCategories: ['core'],
      query: {
        categories: [],
        limit: 1,
        queryHash: 'q1',
        cursor: page1.nextCursor,
      },
    });
    if (page2.status !== 'ok') throw new Error('expected ok');
    expect(page2.rows.map((r) => r.id)).toEqual(['o2']);
    expect(page2.nextCursor).toBeUndefined();
    expect(browse({ limit: 101 })).toEqual({
      status: 'refused',
      reason: 'limit_exceeded',
    });
  });

  it('a changed query makes its cursor restart explicitly', () => {
    expect(browse({ cursor: 'q1:1', queryHash: 'q2' })).toEqual({
      status: 'refused',
      reason: 'cursor_restart',
    });
  });

  it('revoked membership refuses the browse', () => {
    expect(
      browsePublishedOfferings({
        offerings,
        learner: { ...learner, membershipActive: false },
        policyCategories: ['core'],
        query: { categories: [], limit: 10, queryHash: 'q1' },
      }),
    ).toEqual({ status: 'refused', reason: 'membership_revoked' });
  });
});

describe('FR-023 / US-88.10 server-retained registration draft (BP-TERTIARY-REGISTRATION-DRAFT-001)', () => {
  const save = (
    over: Partial<Parameters<typeof saveRegistrationDraft>[0]> = {},
  ) =>
    saveRegistrationDraft({
      principal: { learnerId: 'l1', schoolId: 's1' },
      learnerId: 'l1',
      schoolId: 's1',
      programmeId: 'p1',
      periodId: 'per1',
      choiceMode: 'learner_choice',
      allowedChoiceModes: ['learner_choice'],
      baseVersion: 0,
      selections: [
        {
          offeringId: 'o1',
          startsAt: '2027-01-11T08:00',
          endsAt: '2027-01-11T10:00',
        },
        {
          offeringId: 'o2',
          startsAt: '2027-01-11T09:00',
          endsAt: '2027-01-11T11:00',
        },
      ],
      ...over,
    });

  it('keeps the selections, shows the overlap as an advisory conflict, and reserves nothing', () => {
    const out = save();
    expect(out.status).toBe('saved');
    if (out.status === 'saved') {
      expect(out.draft.selections).toEqual(['o1', 'o2']);
      expect(out.advisoryConflicts).toEqual([['o1', 'o2']]);
      expect(out.reservesCapacity).toBe(false);
      expect(out.draft.version).toBe(1);
    }
  });

  it('a replacement with a stale base is refused and the prior draft is preserved', () => {
    const first = save();
    if (first.status !== 'saved') throw new Error('expected saved');
    const stale = save({ existing: first.draft, baseVersion: 0 });
    expect(stale).toEqual({ status: 'refused', reason: 'stale_draft' });
    expect(first.draft.version).toBe(1);
  });

  it('a wrong learner or school, or a forbidden choice mode, refuses', () => {
    expect(save({ learnerId: 'other' })).toEqual({
      status: 'refused',
      reason: 'wrong_learner_or_school',
    });
    const existing = {
      learnerId: 'l1',
      schoolId: 'other',
      programmeId: 'p1',
      periodId: 'per1',
      choiceMode: 'learner_choice' as const,
      version: 0,
      selections: [],
    };
    expect(save({ existing })).toEqual({
      status: 'refused',
      reason: 'wrong_learner_or_school',
    });
    expect(save({ choiceMode: 'administrator_placement' })).toEqual({
      status: 'refused',
      reason: 'choice_mode_forbidden',
    });
  });
});
