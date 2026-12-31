import { readAchievementEvidence } from './qualifications/governed-qualification-reads.helper';
import {
  readLecturerAssignments,
  readSchoolCourseVersions,
  UNIVERSITY_READ_BUDGET,
} from './university-catalogue-reads.helper';

const leaf = { tenant_id: 't1', organization_id: 'o1' };

/** A fake findMany honouring take / cursor / skip over an id-ordered row list. */
function pagedModel(rows: Array<{ id: string }>) {
  const findMany = jest.fn(
    async (args: { take: number; cursor?: { id: string }; skip?: number }) => {
      const start = args.cursor
        ? rows.findIndex((r) => r.id === args.cursor?.id) + (args.skip ?? 0)
        : 0;
      return rows.slice(start, start + args.take);
    },
  );
  return { findMany };
}

describe('university complete reads', () => {
  const total = UNIVERSITY_READ_BUDGET.pageSize * 2 + 7;

  it('walks every page of school course versions without dropping rows', async () => {
    const rows = Array.from({ length: total }, (_, i) => ({
      id: `c${String(i).padStart(5, '0')}`,
    }));
    const model = pagedModel(rows);
    const tx = { tertiary_course_versions: model } as never;
    const got = await readSchoolCourseVersions(tx, leaf);
    expect(got).toHaveLength(total);
    expect(model.findMany).toHaveBeenCalledTimes(3);
    for (const [args] of model.findMany.mock.calls) {
      expect(args.take).toBe(UNIVERSITY_READ_BUDGET.pageSize);
    }
  });

  it('walks every lecturer assignment page', async () => {
    const rows = Array.from({ length: total }, (_, i) => ({
      id: `a${String(i).padStart(5, '0')}`,
    }));
    const model = pagedModel(rows);
    const tx = { tertiary_lecturer_assignments: model } as never;
    expect(await readLecturerAssignments(tx, leaf, 's1')).toHaveLength(total);
  });

  it('returns achievement evidence of every record page, newest first', async () => {
    const rows = Array.from({ length: total }, (_, i) => ({
      id: `e${String(i).padStart(5, '0')}`,
      programme_id: 'ap',
      subject_id: 'st',
      criterion: `C${i}`,
      version: i + 1,
      state: 'accepted',
      passed: true,
      grade_state: 'published',
      source_kind: 'published_result',
      source_id: 'r',
      transfer_corrected: false,
      effective_to: new Date('2099-01-01'),
      created_at: new Date(i),
    }));
    rows.push({ ...rows[total - 1], id: 'z', version: 1, state: 'revoked' });
    const tx = { university_qualification_facts: pagedModel(rows) } as never;
    const got = await readAchievementEvidence(tx, leaf, 'st', ['C1']);
    expect(got).toHaveLength(total);
    expect(got[0].achievement_version).toBe(total);
    expect(got[0].course_key).toBe(`C${total - 1}`);
  });

  it('throws rather than truncating past the ceiling', async () => {
    const rows = Array.from(
      { length: UNIVERSITY_READ_BUDGET.ceiling + 1 },
      (_, i) => ({ id: `x${String(i).padStart(6, '0')}` }),
    );
    const tx = { tertiary_course_versions: pagedModel(rows) } as never;
    await expect(readSchoolCourseVersions(tx, leaf)).rejects.toThrow(
      /complete read|completely/,
    );
  });
});

describe('provably bounded university reads pass a take', () => {
  it('membershipActive reads at most the one unique programme', async () => {
    const programs = { findMany: jest.fn().mockResolvedValue([]) };
    const { membershipActive } =
      await import('./university-learner-access.helper');
    await membershipActive({ programs } as never, leaf, 'st', 'P1');
    expect(programs.findMany.mock.calls[0][0].take).toBe(1);
  });

  it('decidePrerequisites walks waiver records in bounded pages', async () => {
    const page = Array.from(
      { length: UNIVERSITY_READ_BUDGET.pageSize },
      (_, i) => ({
        id: `w${i}`,
        version: 1,
        state: 'revoked',
        criterion: 'A',
      }),
    );
    const waivers = {
      findMany: jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce(page)
        .mockResolvedValue([]),
    };
    const { decidePrerequisites } =
      await import('./university-prerequisite-evaluation.helper');
    await decidePrerequisites(
      {
        university_qualification_facts: waivers,
      } as never,
      leaf,
      'st',
      { prerequisites: ['A', 'B'], version: 1 },
      { client: 1, live: 1 },
    );
    const reads = waivers.findMany.mock.calls
      .map(([query]) => query)
      .filter((query) => query.where.family === 'prerequisite_waiver');
    const first = {
      where: {
        ...leaf,
        family: 'prerequisite_waiver',
        subject_id: 'st',
        criterion: { in: ['A', 'B'] },
      },
      orderBy: { id: 'asc' },
      take: UNIVERSITY_READ_BUDGET.pageSize,
    };
    expect(reads).toEqual([
      first,
      { ...first, cursor: { id: page[page.length - 1].id }, skip: 1 },
    ]);
    expect(reads[0].take).toBeGreaterThan(0);
  });
});
