import 'reflect-metadata';
import { validationFields } from './validation-fields.spec-helper';
import { plainToInstance } from 'class-transformer';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { isAttendanceBulkMarkingApproved } from './attendance-bulk-policy.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTOR,
  INTENT,
  LEARNER_A,
  MARKS,
  ORG,
  POLICY,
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

const TEACHER_B_INTENT = '66666666-6666-4666-8666-0000000000b2';

describe("BP-ATTENDANCE-COMMIT-001 FR-007 a stale roster submission never overwrites another teacher's commit", () => {
  const h = commitHarness();
  let service: AttendanceConfiguredCommitService;
  beforeEach(async () => {
    h.reset();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    service = await h.build();
  });

  it("BP-ATTENDANCE-COMMIT-001 FR-007: teacher B on a stale roster gets a conflict naming both versions, and teacher A's commit stays recoverable by replay", async () => {
    h.prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ roster_version: 4 }),
    );
    await expect(
      service.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto({ intent_id: TEACHER_B_INTENT, base_roster_version: 3 }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
      details: { base_roster_version: 3, current_roster_version: 4 },
    });
    expect(h.tx.attendance_session_marks.updateMany).not.toHaveBeenCalled();
    expect(h.tx.attendance_commits.create).not.toHaveBeenCalled();
    expect(h.tx.attendance_commit_marks.createMany).not.toHaveBeenCalled();
    // Teacher A retries their own intent and still gets the one stored commit and its marks.
    h.prisma.attendance_commits.findFirst.mockResolvedValue(commitRow());
    const recovered = await service.commit(
      ACTOR,
      TENANT,
      [],
      SESSION,
      commitDto(),
    );
    expect(recovered).toMatchObject({
      intent_id: INTENT,
      entry_count: 2,
      status: 'committed',
    });
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-007: a closed session wins over a stale roster so B never sees a conflict that invites an overwrite', async () => {
    h.prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ status: 'committed', roster_version: 9 }),
    );
    await expect(
      service.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto({ intent_id: TEACHER_B_INTENT, base_roster_version: 3 }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_SESSION_COMMITTED });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-007: learners left unmarked make the commit incomplete, so nothing defaults to present', async () => {
    const dto = commitDto({ marks: [MARKS[0]] });
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dto),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE,
    });
    expect(h.tx.attendance_session_marks.updateMany).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-007: the request has no UNMARKED status and no mark-all or default-present field', async () => {
    const pipe = new BrightPathValidationPipe();
    const meta = {
      type: 'body' as const,
      metatype: CommitConfiguredSessionDto,
    };
    const base = {
      intent_id: INTENT,
      base_roster_version: 3,
      policy_version_id: POLICY,
      marks: MARKS,
    };
    await expect(pipe.transform(base, meta)).resolves.toBeInstanceOf(
      CommitConfiguredSessionDto,
    );
    for (const [forged, expected] of [
      [
        { ...base, mark_all_present: true },
        ['mark_all_present:whitelistValidation'],
      ],
      [
        { ...base, default_status: 'PRESENT' },
        ['default_status:whitelistValidation'],
      ],
      [{ ...base, bulk: { status: 'PRESENT' } }, ['bulk:whitelistValidation']],
      [
        { ...base, marks: [{ learner_id: LEARNER_A, status: 'UNMARKED' }] },
        ['marks.0.status:isIn'],
      ],
    ] as const) {
      expect(await validationFields(pipe.transform(forged, meta))).toEqual(
        expected,
      );
    }
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-007: bulk present is not approved for any school in this release', () => {
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-007: committing and correcting absence depend on no messaging or notification service, so no guardian message can be created', () => {
    // Structural supplement only: the behavioural proof is the next test, which
    // shows a commit writes attendance plus its mandatory audit fact only.
    for (const cls of [
      AttendanceConfiguredCommitService,
      AttendanceCorrectionService,
    ]) {
      expect(Reflect.getMetadata('design:paramtypes', cls)).toEqual([
        PrismaService,
      ]);
    }
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-007: committing an absence writes attendance and its mandatory audit row, never a guardian message', async () => {
    const dto = plainToInstance(CommitConfiguredSessionDto, {
      intent_id: INTENT,
      base_roster_version: 3,
      policy_version_id: POLICY,
      marks: [{ learner_id: LEARNER_A, status: 'ABSENT' }, MARKS[1]],
    });
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, dto),
    ).resolves.toMatchObject({ status: 'committed' });
    // The commit resolves with attendance, its audit and read-only scope/enrolment
    // delegates only; a guardian-message write still has no delegate and fails.
    expect(
      Object.keys(h.prisma).filter(
        (k) => k !== '$transaction' && !k.startsWith('attendance_'),
      ),
    ).toEqual([]);
    expect(Object.keys(h.tx).sort()).toEqual([
      '$executeRaw',
      'attendance_commit_marks',
      'attendance_commits',
      'attendance_session_marks',
      'audit_facts',
      'audit_logs',
      'schools',
      'student_enrollments',
    ]);
    expect(h.tx.audit_logs.create).toHaveBeenCalledTimes(1);
    // The chained fact is the dual write beside the legacy row (feature 15 FR-003).
    expect(h.tx.audit_facts.create).toHaveBeenCalledTimes(1);
    expect(Object.keys(h.tx.schools)).toEqual(['findFirst']);
    // Both scope and G5.4 enrolment lookups are read-only.
    expect(Object.keys(h.tx.student_enrollments)).toEqual(['findMany']);
    expect(
      h.tx.attendance_commit_marks.createMany.mock.calls[0][0].data[0],
    ).toMatchObject({ learner_id: LEARNER_A, status: 'ABSENT' });
  });
});
