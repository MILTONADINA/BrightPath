import { ForbiddenException } from '@nestjs/common';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { assertCourseSessionAttendanceAvailable } from './attendance-course-session.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTOR,
  COMMIT,
  EFFECT,
  LEARNER_A,
  LEARNER_B,
  LEARNER_C,
  MARKS,
  ORG,
  SESSION,
  TENANT,
  commitDto,
  commitHarness,
  commitRow,
  sessionRow,
} from './attendance-commit-fixture.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

/**
 * Backend clauses only. FR-008's device-side clauses (storage exhaustion,
 * interrupted migration, principal switch, device loss) are not backend-testable;
 * they are covered by the Flutter suite apps/flutter/test/features/attendance/
 * fr_008_test.dart, which this proof did NOT run.
 */
describe('BP-ATTENDANCE-COMMIT-001 FR-008 offline replay and lost acknowledgement', () => {
  const h = commitHarness();
  let service: AttendanceConfiguredCommitService;
  beforeEach(async () => {
    h.reset();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    service = await h.build();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-008: an offline replay after a roster change returns a typed conflict carrying both versions and writes no mark', async () => {
    h.prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ roster_version: 5 }),
    );
    await expect(
      service.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto({ base_roster_version: 3 }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
      details: { base_roster_version: 3, current_roster_version: 5 },
    });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-008: a learner added to the roster is never defaulted to present by a replay that did not mark them', async () => {
    h.prisma.attendance_session_marks.findMany.mockResolvedValue(
      [LEARNER_A, LEARNER_B, LEARNER_C].map((learner_id) => ({ learner_id })),
    );
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE,
    });
    expect(h.tx.attendance_session_marks.updateMany).not.toHaveBeenCalled();
    expect(h.tx.attendance_commit_marks.createMany).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-008: a learner removed from the roster makes the replay incomplete rather than recording a mark for them', async () => {
    h.prisma.attendance_session_marks.findMany.mockResolvedValue([
      { learner_id: LEARNER_A },
    ]);
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE,
    });
    expect(h.tx.attendance_commits.create).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-008: a lost acknowledgement reconciles to the stored commit and effect even after the roster moved on', async () => {
    h.prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ status: 'committed', roster_version: 7 }),
    );
    h.prisma.attendance_commits.findFirst.mockResolvedValue(commitRow());
    const view = await service.commit(ACTOR, TENANT, [], SESSION, commitDto());
    expect(view).toMatchObject({
      commit_id: COMMIT,
      effect_id: EFFECT,
      base_roster_version: 3,
    });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(
      h.prisma.attendance_commits.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, organization_id: ORG });
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-008: a replayed intent carrying different marks is an intent conflict, never a second effect', async () => {
    h.prisma.attendance_commits.findFirst.mockResolvedValue(commitRow());
    const changed = commitDto({
      marks: [{ learner_id: LEARNER_A, status: 'ABSENT' }, MARKS[1]],
    });
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, changed),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_INTENT_CONFLICT,
    });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-008: a reconciliation by a teacher whose assignment was revoked is refused before the stored commit is read', async () => {
    (resolveGrantedAttendanceCohort as jest.Mock).mockRejectedValueOnce(
      new ForbiddenException('revoked'),
    );
    h.prisma.attendance_commits.findFirst.mockResolvedValue(commitRow());
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.attendance_commits.findFirst).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-008: a session in a school the actor is not authorized for is refused and discloses no commit', async () => {
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValueOnce(
      '99999999-0000-4000-8000-000000000000',
    );
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.attendance_commits.findFirst).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-008: course capture has no preload, queue bound or custody rule, so it refuses before anything is saved or available', () => {
    let refused: unknown;
    try {
      assertCourseSessionAttendanceAvailable('capture');
    } catch (error) {
      refused = error;
    }
    expect(refused).toMatchObject({
      code: ErrorCode.ATTENDANCE_COURSE_SESSION_UNAVAILABLE,
      details: {
        operation: 'capture',
        unapproved_criteria: [
          'COURSE_ENROLMENT',
          'EVIDENCE_SOURCE',
          'ELIGIBILITY',
        ],
      },
    });
  });
});
