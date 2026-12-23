import { listCurrentEnrolments } from './current-enrolments.helper';
import {
  DAY,
  fakeDb,
  prismaDouble,
  SCHOOL,
  type FakeStore,
} from './enrolment-read-fake.spec-helper';
import { liveLearnerIds, loadMembershipFacts } from './membership-facts.helper';
import { excludingSuperseded } from './superseded.helper';

const store = () => ({
  memberships: [
    { id: 'm1', learner: 'l1', cohort: 'linked' },
    { id: 'm2', learner: 'l2', cohort: 'unlinked' },
    { id: 'm3', learner: 'l3', cohort: 'linked', endedOn: '2026-03-01' },
    { id: 'm4', learner: 'l4', cohort: 'linked', from: '2026-05-01' },
  ],
  links: { linked: 's1' },
});

const over = (data: FakeStore) => {
  const fakes = fakeDb(data);
  return { fakes, db: prismaDouble(fakes) };
};
const learnersOf = (rows: { learnerId: string }[]) =>
  rows.map((m) => m.learnerId);

describe('FR-015 membership facts', () => {
  it('AC3 every query carries the tenant and the school', async () => {
    const { fakes, db } = over(store());
    await listCurrentEnrolments(db, SCHOOL);
    const scoped = { tenant_id: 't1', organization_id: 'o1' };
    for (const name of [
      'enrolment_memberships',
      'enrolment_membership_ends',
      'academic_calendar_versions',
      'cohort_section_link_versions',
      'students',
    ] as const) {
      expect(fakes[name].findMany.mock.calls.length).toBeGreaterThan(0);
      for (const [args] of fakes[name].findMany.mock.calls) {
        expect(args.where).toMatchObject(scoped);
      }
    }
    for (const [args] of fakes.class_sections.findMany.mock.calls) {
      expect(args.where).toMatchObject({
        tenant_id: 't1',
        classes: { is: scoped },
      });
    }
    const [[legacy]] = fakes.student_enrollments.findMany.mock.calls;
    expect(JSON.stringify(legacy.where)).toContain(
      '"tenant_id":"t1","deleted_at":null',
    );
    expect(JSON.stringify(legacy.where)).toContain(
      '"students":{"tenant_id":"t1","organization_id":"o1","deleted_at":null}',
    );
  });

  it('AC2 an unlinked member keeps the legacy year; placed and ended ones own it', async () => {
    const facts = await loadMembershipFacts(over(store()).db, SCHOOL);
    expect(learnersOf(facts.placed)).toEqual(['l1', 'l4']);
    expect(learnersOf(facts.unplaced)).toEqual(['l2']);
    expect(learnersOf(facts.superseded)).toEqual(['l1', 'l3', 'l4']);
  });

  it('AC2 an ended membership beside an unplaced one does not own the year', async () => {
    const facts = await loadMembershipFacts(
      over({
        memberships: [
          { id: 'm1', learner: 'l1', cohort: 'linked', endedOn: '2026-03-01' },
          { id: 'm2', learner: 'l1', cohort: 'unlinked' },
        ],
        links: { linked: 's1' },
      }).db,
      SCHOOL,
    );
    expect(facts.superseded).toEqual([]);
  });

  it('AC2 a dated read keeps an ended membership to its end day and ignores a later one', async () => {
    const onEndDay = await loadMembershipFacts(over(store()).db, {
      ...SCHOOL,
      asOf: DAY('2026-03-01'),
    });
    expect(learnersOf(onEndDay.placed)).toEqual(['l1', 'l3']);
    expect(learnersOf(onEndDay.superseded)).not.toContain('l4');
    const after = await loadMembershipFacts(over(store()).db, {
      ...SCHOOL,
      asOf: DAY('2026-03-02'),
    });
    expect(learnersOf(after.placed)).toEqual(['l1']);
    expect(learnersOf(after.superseded)).toContain('l3');
  });

  it('AC2 reads nothing without the store, without memberships or for no learner', async () => {
    const empty = {
      superseded: [],
      withdrawn: [],
      placed: [],
      unplaced: [],
    };
    await expect(loadMembershipFacts({}, SCHOOL)).resolves.toEqual(empty);
    await expect(
      loadMembershipFacts(over({ memberships: [], links: {} }).db, SCHOOL),
    ).resolves.toEqual(empty);
    const { fakes, db } = over(store());
    await expect(
      loadMembershipFacts(db, { ...SCHOOL, learnerIds: [] }),
    ).resolves.toEqual(empty);
    expect(fakes.enrolment_memberships.findMany).not.toHaveBeenCalled();
    await expect(liveLearnerIds({}, SCHOOL, ['l1'])).resolves.toEqual(
      new Set(),
    );
  });

  it('AC2 the helper merges both stores, drops non-live pupils and pages', async () => {
    const { db } = over({
      ...store(),
      gone: ['l4'],
      legacy: [
        {
          id: 'e9',
          student_id: 'l9',
          academic_year_id: 'y1',
          class_section_id: 's1',
          grade_level_id: 'g4',
        },
      ],
    });
    const out = await listCurrentEnrolments(db, {
      ...SCHOOL,
      classSectionId: 's1',
      limit: 1,
      page: 2,
    });
    expect(out.data).toMatchObject([{ source: 'legacy', learnerId: 'l9' }]);
    expect(out.meta).toMatchObject({ total: 2, unplacedTotal: 1 });
    const elsewhere = await listCurrentEnrolments(db, {
      ...SCHOOL,
      classSectionId: 'elsewhere',
    });
    expect(elsewhere.data.map((r) => r.source)).toEqual(['legacy']);
  });

  it('AC8 a predicate is left unchanged when nothing is superseded', () => {
    const where = { tenant_id: 't1' };
    expect(excludingSuperseded(where, [])).toBe(where);
    expect(
      excludingSuperseded(where, [
        { learnerId: 'l1', academicYearId: 'y1' },
        { learnerId: 'l2', academicYearId: 'y1' },
      ]),
    ).toEqual({
      AND: [
        where,
        {
          NOT: {
            OR: [{ academic_year_id: 'y1', student_id: { in: ['l1', 'l2'] } }],
          },
        },
      ],
    });
  });
});
