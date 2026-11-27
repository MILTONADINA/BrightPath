import {
  readAchievementEvidence,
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

  it('returns achievement evidence newest version first across pages', async () => {
    const rows = Array.from({ length: total }, (_, i) => ({
      id: `e${String(i).padStart(5, '0')}`,
      achievement_version: i,
    }));
    const model = pagedModel(rows);
    const tx = { tertiary_achievement_evidence: model } as never;
    const got = await readAchievementEvidence(tx, leaf, 'st', ['C1']);
    expect(got).toHaveLength(total);
    expect(got[0].achievement_version).toBe(total - 1);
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

  it('decidePrerequisites bounds waivers by the prerequisite count', async () => {
    const empty = { findMany: jest.fn().mockResolvedValue([]) };
    const waivers = { findMany: jest.fn().mockResolvedValue([]) };
    const { decidePrerequisites } =
      await import('./university-prerequisite-evaluation.helper');
    await decidePrerequisites(
      {
        tertiary_achievement_evidence: empty,
        tertiary_prerequisite_waivers: waivers,
      } as never,
      leaf,
      'st',
      { prerequisites: ['A', 'B'], version: 1 },
      { client: 1, live: 1 },
    );
    expect(waivers.findMany.mock.calls[0][0].take).toBe(2);
  });
});
