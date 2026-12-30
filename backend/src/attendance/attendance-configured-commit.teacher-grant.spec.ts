import { ForbiddenException } from '@nestjs/common';
import { AttendanceConfiguredCommitController } from './attendance-configured-commit.controller';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import {
  COMMIT,
  MARKS,
  commitDto,
  commitHarness,
  commitRow,
  sessionRow,
  SESSION,
} from './attendance-commit-fixture.spec-helper';
import {
  SCHOOL_A,
  admit,
  seedClass,
  seedLabel,
  seedStaff,
  seedTeacherGrant,
  teacherRequest,
  teacherWorld,
} from './teacher-grant-read.spec-helper';

/** The real capability guard and commit service; only the database is doubled. */
function setup() {
  const w = teacherWorld();
  const staff = seedStaff(w);
  seedClass(w, { id: 'class-own', homeroom: staff });
  const h = commitHarness();
  h.reset();
  Object.assign(w.db, h.prisma);
  h.prisma.attendance_sessions.findFirst.mockResolvedValue(
    sessionRow({ cohort_id: 'class-own', organization_id: SCHOOL_A }),
  );
  h.tx.attendance_commits.create.mockResolvedValue(
    commitRow({ organization_id: SCHOOL_A }),
  );
  const controller = new AttendanceConfiguredCommitController(
    new AttendanceConfiguredCommitService(w.prisma),
  );
  const commit = async () => {
    const req = teacherRequest(w);
    await admit(AttendanceConfiguredCommitController, 'commit', req, w.prisma);
    return controller.commit(
      req as never,
      SESSION,
      commitDto({ marks: MARKS }),
    );
  };
  return { w, h, commit };
}

describe('BP-ATTENDANCE-COMMIT-001 FR-002 configured commit by a grant-only teacher', () => {
  it('BP-ATTENDANCE-COMMIT-001 FR-002 commits, and a replay of the intent returns the same commit', async () => {
    const { w, h, commit } = setup();
    seedTeacherGrant(w);

    const first = await commit();
    expect(first).toMatchObject({ commit_id: COMMIT });

    h.prisma.attendance_commits.findFirst.mockResolvedValue(
      commitRow({ organization_id: SCHOOL_A }),
    );
    expect(await commit()).toEqual(first);
    expect(h.tx.attendance_commits.create).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no grant', false],
    ['only a teacher role label', true],
  ])(
    'BP-ATTENDANCE-COMMIT-001 FR-002 with %s the commit is refused with 403 and nothing is written',
    async (_name, labelled) => {
      const { w, h, commit } = setup();
      if (labelled) seedLabel(w, 'teacher');
      const refused = await commit().then(
        () => null,
        (error: unknown) => error,
      );
      expect(refused).toBeInstanceOf(ForbiddenException);
      expect((refused as ForbiddenException).getStatus()).toBe(403);
      expect(h.tx.attendance_commits.create).not.toHaveBeenCalled();
    },
  );
});
