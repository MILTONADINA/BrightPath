// PREFLIGHT G5.4 (docs/release/V1_PREFLIGHT_EVIDENCE.md row G5.4; feature-01
// US-01.2/US-01.3, FR-002, FR-003, FR-013, FR-015, FR-018; feature-31
// BP-ATTENDANCE-SESSION/COMMIT/CORRECT-001). Service half; the database half is
// G5.4.attendance-db.repo-contract.test.ts.
//  1. A configured session with no marks reads back UNMARKED, never present.
//  2. Bulk mark-all is not approved in FIRST_SCHOOL_PORTAL_V1 (FR-013: "absent or
//     denied at the server"); the enabled confirmation path is NOT_PROVEN because
//     no approved school-policy source exists (see fr-003.attendance-bulk.spec.ts).
//  3. Roster drift: a learner enrolled or withdrawn after the session opened is
//     surfaced as a typed roster conflict (counts only), never silently applied
//     to a commit; the joiner enters the open roster UNMARKED.
//  4. A correction appends a version; the committed mark reads back unchanged
//     beside the corrected current status.
import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { AttendanceCommitReadService } from './attendance-commit-read.service';
import {
  ACTOR,
  COMMIT,
  LEARNER_A,
  LEARNER_B,
  LEARNER_C,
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

const GRANTS: SchoolCapabilityGrant[] = [
  {
    organizationId: ORG,
    role: 'teacher',
    capability: 'BP-ATTENDANCE-PROJECTION-001',
  },
];

beforeEach(() => {
  (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
});

describe('G5.4 unmarked configured session', () => {
  it('G5.4: an opened session with no marks reads back every learner UNMARKED, with no default status', async () => {
    const prisma = {
      attendance_sessions: {
        findFirst: jest.fn().mockResolvedValue(sessionRow()),
      },
      attendance_session_marks: {
        findMany: jest.fn().mockResolvedValue([
          { learner_id: LEARNER_A, status: 'UNMARKED' },
          { learner_id: LEARNER_B, status: 'UNMARKED' },
        ]),
      },
      attendance_corrections: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const module = await Test.createTestingModule({
      providers: [
        AttendanceConfiguredSessionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const page = await module
      .get(AttendanceConfiguredSessionService)
      .roster(ACTOR, TENANT, { grants: GRANTS }, SESSION, {});
    expect(page.data).toEqual([
      { learner_id: LEARNER_A, status: 'UNMARKED' },
      { learner_id: LEARNER_B, status: 'UNMARKED' },
    ]);
  });
});

describe('G5.4 roster drift after the session opened', () => {
  const h = commitHarness();
  const driftTx = {
    ...h.tx,
    attendance_session_marks: {
      ...h.tx.attendance_session_marks,
      createMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    attendance_sessions: { findFirstOrThrow: jest.fn() },
  };
  beforeEach(() => {
    h.reset();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    h.prisma.$transaction.mockImplementation(
      (fn: (client: typeof driftTx) => unknown) => Promise.resolve(fn(driftTx)),
    );
    driftTx.attendance_sessions.findFirstOrThrow.mockResolvedValue({
      roster_version: 5,
    });
  });

  it('G5.4: a learner enrolled after open refuses the commit with a typed conflict and joins the roster UNMARKED', async () => {
    h.tx.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER_A },
      { student_id: LEARNER_B },
      { student_id: LEARNER_C },
    ]);
    const service = await h.build();
    const refusal = await service
      .commit(ACTOR, TENANT, GRANTS, SESSION, commitDto())
      .catch((e: { code: ErrorCode; getResponse: () => unknown }) => e);
    expect(refusal).toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
    });
    expect(JSON.stringify(refusal.getResponse())).not.toContain(LEARNER_C);
    expect(refusal.getResponse()).toMatchObject({
      details: {
        base_roster_version: 3,
        current_roster_version: 5,
        added_count: 1,
        removed_count: 0,
      },
    });
    expect(driftTx.attendance_session_marks.createMany).toHaveBeenCalledWith({
      data: [
        {
          tenant_id: TENANT,
          organization_id: ORG,
          session_id: SESSION,
          learner_id: LEARNER_C,
          status: 'UNMARKED',
        },
      ],
    });
    expect(h.tx.attendance_commits.create).not.toHaveBeenCalled();
    expect(h.tx.attendance_session_marks.updateMany).not.toHaveBeenCalled();
  });

  it('G5.4: a learner withdrawn after open refuses the commit and leaves the open roster; nothing is committed', async () => {
    h.tx.student_enrollments.findMany.mockResolvedValue([
      { student_id: LEARNER_A },
    ]);
    const service = await h.build();
    await expect(
      service.commit(ACTOR, TENANT, GRANTS, SESSION, commitDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
      response: { details: { added_count: 0, removed_count: 1 } },
    });
    expect(driftTx.attendance_session_marks.deleteMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: ORG,
        session_id: SESSION,
        learner_id: { in: [LEARNER_B] },
      },
    });
    expect(h.tx.attendance_commits.create).not.toHaveBeenCalled();
    expect(h.tx.attendance_commit_marks.createMany).not.toHaveBeenCalled();
  });

  it('G5.4: the enrolment re-read is scoped to the tenant, the school leaf, the cohort and the session day', async () => {
    const service = await h.build();
    await service.commit(ACTOR, TENANT, GRANTS, SESSION, commitDto());
    const where = h.tx.student_enrollments.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      class_sections: { class_id: sessionRow().cohort_id, tenant_id: TENANT },
      students: { tenant_id: TENANT, organization_id: ORG },
      enrollment_date: { lte: sessionRow().session_date },
    });
    // No drift: the roster is untouched and the commit lands.
    expect(driftTx.attendance_session_marks.createMany).not.toHaveBeenCalled();
    expect(driftTx.attendance_session_marks.deleteMany).not.toHaveBeenCalled();
    expect(h.tx.attendance_commits.create).toHaveBeenCalledTimes(1);
  });
});

describe('G5.4 corrections append and read back', () => {
  it('G5.4: after a correction the committed mark reads back unchanged beside the corrected current status and version', async () => {
    const prisma = {
      attendance_sessions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(sessionRow({ status: 'committed' })),
      },
      attendance_commits: {
        findFirst: jest.fn().mockResolvedValue(commitRow()),
      },
      profiles: { findFirst: jest.fn().mockResolvedValue(null) },
      attendance_commit_marks: {
        findMany: jest.fn().mockResolvedValue([
          { learner_id: LEARNER_A, status: 'PRESENT' },
          { learner_id: LEARNER_B, status: 'ABSENT' },
        ]),
      },
      attendance_corrections: {
        findMany: jest.fn().mockResolvedValue([
          { learner_id: LEARNER_A, version_no: 2, status: 'ABSENT' },
          { learner_id: LEARNER_A, version_no: 3, status: 'EXCUSED' },
        ]),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        AttendanceCommitReadService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const view = await module
      .get(AttendanceCommitReadService)
      .committed(ACTOR, TENANT, { grants: GRANTS }, SESSION, {});
    expect(view.commit_id).toBe(COMMIT);
    expect(view.marks.data).toEqual([
      {
        learner_id: LEARNER_A,
        committed_status: 'PRESENT',
        current_status: 'EXCUSED',
        version_no: 3,
      },
      {
        learner_id: LEARNER_B,
        committed_status: 'ABSENT',
        current_status: 'ABSENT',
        version_no: 1,
      },
    ]);
  });
});
