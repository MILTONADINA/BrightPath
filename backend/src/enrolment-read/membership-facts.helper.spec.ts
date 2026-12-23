import { listCurrentEnrolments } from './current-enrolments.helper';
import { DAY, fakeDb, SCHOOL } from './enrolment-read-fake.spec-helper';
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

describe('FR-015 membership facts', () => {
  it('AC3 every query carries the tenant and the school', async () => {
    const db = fakeDb(store());
    await listCurrentEnrolments(db as never, SCHOOL);
    const scoped = { tenant_id: 't1', organization_id: 'o1' };
    for (const name of [
      'enrolment_memberships',
      'enrolment_membership_ends',
      'academic_calendar_versions',
      'cohort_section_link_versions',
      'students',
    ] as const) {
      expect(db[name].findMany.mock.calls.length).toBeGreaterThan(0);
      for (const [args] of db[name].findMany.mock.calls) {
        expect(args.where).toMatchObject(scoped);
      }
    }
    for (const [args] of db.class_sections.findMany.mock.calls) {
      expect(args.where).toMatchObject({
        tenant_id: 't1',
        classes: { is: scoped },
      });
    }
    const [[legacy]] = db.student_enrollments.findMany.mock.calls;
    expect(JSON.stringify(legacy.where)).toContain(
      '"tenant_id":"t1","deleted_at":null',
    );
    expect(JSON.stringify(legacy.where)).toContain(
      '"students":{"tenant_id":"t1","organization_id":"o1","deleted_at":null}',
    );
  });

  it('AC2 current facts: placed, unplaced, ended and every superseded learner-year', async () => {
    const facts = await loadMembershipFacts(fakeDb(store()) as never, SCHOOL);
    expect(facts.placed.map((m) => m.learnerId)).toEqual(['l1', 'l4']);
    expect(facts.unplaced.map((m) => m.learnerId)).toEqual(['l2']);
    expect(facts.superseded.map((s) => s.learnerId)).toEqual([
      'l1',
      'l2',
      'l3',
      'l4',
    ]);
  });

  it('AC2 a dated read keeps an ended membership to its end day and ignores a later one', async () => {
    const onEndDay = await loadMembershipFacts(fakeDb(store()) as never, {
      ...SCHOOL,
      asOf: DAY('2026-03-01'),
    });
    expect(onEndDay.placed.map((m) => m.learnerId)).toEqual(['l1', 'l3']);
    expect(onEndDay.superseded.map((s) => s.learnerId)).not.toContain('l4');
    const after = await loadMembershipFacts(fakeDb(store()) as never, {
      ...SCHOOL,
      asOf: DAY('2026-03-02'),
    });
    expect(after.placed.map((m) => m.learnerId)).toEqual(['l1']);
    expect(after.superseded.map((s) => s.learnerId)).toContain('l3');
  });

  it('AC2 reads nothing without the store, without memberships or for no learner', async () => {
    const empty = { superseded: [], placed: [], unplaced: [] };
    await expect(loadMembershipFacts({}, SCHOOL)).resolves.toEqual(empty);
    await expect(
      loadMembershipFacts(
        fakeDb({ memberships: [], links: {} }) as never,
        SCHOOL,
      ),
    ).resolves.toEqual(empty);
    const db = fakeDb(store());
    await expect(
      loadMembershipFacts(db as never, { ...SCHOOL, learnerIds: [] }),
    ).resolves.toEqual(empty);
    expect(db.enrolment_memberships.findMany).not.toHaveBeenCalled();
    await expect(liveLearnerIds({}, SCHOOL, ['l1'])).resolves.toEqual(
      new Set(),
    );
  });

  it('AC2 the helper merges both stores, drops non-live pupils and pages', async () => {
    const db = fakeDb({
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
    const out = await listCurrentEnrolments(db as never, {
      ...SCHOOL,
      classSectionId: 's1',
      limit: 1,
      page: 2,
    });
    expect(out.data).toMatchObject([{ source: 'legacy', learnerId: 'l9' }]);
    expect(out.meta).toMatchObject({ total: 2, unplacedTotal: 1 });
    const other = await listCurrentEnrolments(db as never, {
      ...SCHOOL,
      classSectionId: 'elsewhere',
    });
    expect(other.data.map((r) => r.source)).toEqual(['legacy']);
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
