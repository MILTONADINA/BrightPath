/**
 * Feature 96 FR-015: how far a membership hides the legacy rows of its year.
 * The same rules are proved through whole fee runs on the migration chain by
 * fee-run-supersession.repo-contract.test.ts.
 */
import {
  DAY,
  fakeDb,
  prismaDouble,
  SCHOOL,
  type FakeStore,
} from './enrolment-read-fake.spec-helper';
import { loadMembershipFacts } from './membership-facts.helper';
import { supersededClauses } from './superseded.helper';

const recorded = (iso: string) => new Date(`${iso}T08:00:00Z`);

/** The fake store whose end facts also say when they were recorded. */
function withEnds(store: FakeStore, ends: [string, string][]) {
  const fakes = fakeDb(store);
  fakes.enrolment_membership_ends.findMany.mockResolvedValue(
    ends.map(([membership_id, iso]) => ({
      id: `end-${membership_id}`,
      membership_id,
      ended_on: DAY(iso),
      created_at: recorded(iso),
    })),
  );
  return prismaDouble(fakes);
}

const facts = (store: FakeStore, ends: [string, string][] = []) =>
  loadMembershipFacts(withEnds(store, ends), SCHOOL);

describe('FR-015 supersession bounds', () => {
  const twoEnded: FakeStore = {
    memberships: [
      { id: 'm1', learner: 'l1', cohort: 'linked' },
      { id: 'm2', learner: 'l1', cohort: 'other' },
    ],
    links: { linked: 's1', other: 's2' },
  };

  it('F2 a year with only ended memberships is bounded by the latest recorded end', async () => {
    for (const ends of [
      [
        ['m1', '2026-02-01'],
        ['m2', '2026-03-01'],
      ],
      [
        ['m1', '2026-03-01'],
        ['m2', '2026-02-01'],
      ],
    ] as [string, string][][]) {
      const out = await facts(twoEnded, ends);
      expect(out.superseded).toEqual([
        {
          learnerId: 'l1',
          academicYearId: 'y1',
          endedAt: recorded('2026-03-01'),
        },
      ]);
    }
  });

  it('F2 a membership still in force bounds nothing', async () => {
    const out = await facts(twoEnded, [['m1', '2026-02-01']]);
    expect(out.superseded).toEqual([{ learnerId: 'l1', academicYearId: 'y1' }]);
  });

  it('F1 a membership that begins after the term is not yet effective there', async () => {
    const store: FakeStore = {
      memberships: [
        { id: 'm1', learner: 'l1', cohort: 'linked', from: '2026-05-04' },
      ],
      links: { linked: 's1' },
    };
    const term = await loadMembershipFacts(withEnds(store, []), {
      ...SCHOOL,
      beganBy: DAY('2026-04-30'),
    });
    expect(term.superseded).toEqual([]);
    expect((await facts(store)).superseded).toHaveLength(1);
  });

  it('F2 an ended year hides only the rows recorded up to its end', () => {
    expect(
      supersededClauses([
        { learnerId: 'l1', academicYearId: 'y1' },
        {
          learnerId: 'l2',
          academicYearId: 'y1',
          endedAt: recorded('2026-03-01'),
        },
      ]),
    ).toEqual([
      { academic_year_id: 'y1', student_id: { in: ['l1'] } },
      {
        academic_year_id: 'y1',
        student_id: 'l2',
        created_at: { lte: recorded('2026-03-01') },
      },
    ]);
  });
});
