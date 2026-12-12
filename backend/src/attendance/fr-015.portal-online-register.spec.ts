// Row FR-015 (LB-07-ATTENDANCE, OWNER-UX-001-Q2, LB-06-F16, LB-18): the
// first-profile portal register is online-only and server-authoritative.
// Asserts: the server refuses a register that is not complete (a learner left
// out, a duplicate, or a foreign learner) with ATTENDANCE_COMMIT_INCOMPLETE and
// writes nothing — a client cannot make an incomplete register commit by
// omitting learners or relying on a default; and a correction of a committed
// register appends one superseding version through BP-ATTENDANCE-CORRECT and
// never rewrites the commit mark.
import { plainToInstance } from 'class-transformer';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { assertCompleteMarks } from './attendance-configured-commit-roster.helper';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import {
  ACTOR,
  LEARNER_A,
  LEARNER_B,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  commitDto,
  configuredPrismaMock,
  configuredServices,
  expectNoConfiguredWrite,
  sessionRow,
} from './attendance-capture.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));
// The legacy register path keeps its own class seam.
jest.mock('./attendance-class-ownership.helper', () => ({
  ...jest.requireActual('./attendance-class-ownership.helper'),
  resolveAttendanceClassOrganizationFromSnapshot: jest
    .fn()
    .mockResolvedValue('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('./attendance-tenant-day.helper', () => ({
  ...jest.requireActual('./attendance-tenant-day.helper'),
  assertNotFutureTenantDay: jest.fn().mockResolvedValue(undefined),
}));

const FOREIGN = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const COMMIT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CORRECTION_INTENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

describe('FR-015 portal online register', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
  });

  describe('server-side completeness', () => {
    const incompleteRegisters: [string, Record<string, unknown>[]][] = [
      [
        'a roster learner left out',
        [{ learner_id: LEARNER_A, status: 'PRESENT' }],
      ],
      [
        'a learner marked twice',
        [
          { learner_id: LEARNER_A, status: 'PRESENT' },
          { learner_id: LEARNER_A, status: 'ABSENT' },
        ],
      ],
      [
        'a learner who is not on the roster',
        [
          { learner_id: LEARNER_A, status: 'PRESENT' },
          { learner_id: LEARNER_B, status: 'PRESENT' },
          { learner_id: FOREIGN, status: 'PRESENT' },
        ],
      ],
    ];

    it.each(incompleteRegisters)(
      'refuses a register with %s and writes nothing',
      async (_label, marks) => {
        const prisma = configuredPrismaMock();
        prisma.attendance_sessions.findFirst.mockResolvedValue(sessionRow());
        const { commits } = configuredServices(prisma);
        await expect(
          commits.commit(ACTOR, TENANT, [], SESSION, commitDto({ marks })),
        ).rejects.toMatchObject({
          code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE,
        });
        expectNoConfiguredWrite(prisma);
      },
    );

    it('refuses an empty register: nothing is ever committed by default', () => {
      expect(() => assertCompleteMarks([LEARNER_A, LEARNER_B], [])).toThrow(
        expect.objectContaining({
          code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE,
        }),
      );
    });

    it('reads the roster in the session tenant and school, never from the client', async () => {
      const prisma = configuredPrismaMock();
      prisma.attendance_sessions.findFirst.mockResolvedValue(sessionRow());
      const { commits } = configuredServices(prisma);
      await commits
        .commit(
          ACTOR,
          TENANT,
          [],
          SESSION,
          commitDto({ marks: [{ learner_id: LEARNER_A, status: 'PRESENT' }] }),
        )
        .catch(() => undefined);
      expect(prisma.attendance_session_marks.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            organization_id: ORG,
            session_id: SESSION,
          },
        }),
      );
    });
  });

  describe('correction appends a superseding version (BP-ATTENDANCE-CORRECT)', () => {
    const prisma = {
      attendance_commits: { findFirst: jest.fn() },
      attendance_sessions: { findFirst: jest.fn() },
      attendance_policy_versions: { findFirst: jest.fn() },
      attendance_commit_marks: { findFirst: jest.fn() },
      attendance_corrections: { findFirst: jest.fn(), create: jest.fn() },
      audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
      ...auditFactsFake(),
      schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
      $transaction: jest.fn(async (work: (tx: object) => Promise<unknown>) =>
        work(prisma),
      ),
    };
    const service = new AttendanceCorrectionService(
      prisma as unknown as PrismaService,
    );

    beforeEach(() => {
      prisma.attendance_commits.findFirst.mockResolvedValue({
        id: COMMIT,
        session_id: SESSION,
        intent_id: '99999999-9999-4999-8999-999999999999',
        effect_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        base_roster_version: 3,
        policy_version_id: POLICY,
        entry_count: 2,
        committed_at: new Date(Date.now() - 60 * 60 * 1000),
        organization_id: ORG,
      });
      prisma.attendance_sessions.findFirst.mockResolvedValue({
        cohort_id: '33333333-3333-4333-8333-333333333333',
      });
      prisma.attendance_policy_versions.findFirst.mockResolvedValue({
        configuration: {
          sessions: [{ id: 'morning' }],
          statuses: ['PRESENT', 'ABSENT'],
          correction_window_days: 7,
        },
      });
      prisma.attendance_commit_marks.findFirst.mockResolvedValue({
        learner_id: LEARNER_B,
      });
      // No prior correction: the commit mark is v1, this correction is v2.
      prisma.attendance_corrections.findFirst.mockResolvedValue(null);
      prisma.attendance_corrections.create.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({
            id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            corrected_at: new Date('2026-11-10T10:00:00Z'),
            ...data,
          }),
      );
    });

    it('creates one new version row and never updates the committed mark', async () => {
      const dto = plainToInstance(CorrectAttendanceMarkDto, {
        intent_id: CORRECTION_INTENT,
        learner_id: LEARNER_B,
        status: 'PRESENT',
        reason: 'Arrived after the register was taken; gate log reconciled',
        base_version_no: 1,
      });
      const view = await service.correct(ACTOR, TENANT, [], COMMIT, dto);

      expect(prisma.attendance_corrections.create).toHaveBeenCalledTimes(1);
      const data = prisma.attendance_corrections.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        commit_id: COMMIT,
        learner_id: LEARNER_B,
        version_no: 2,
        status: 'PRESENT',
        corrected_by: ACTOR,
      });
      expect(view.version_no).toBe(2);
      // Append-only: the commit mark exposes only a read on this path.
      expect(Object.keys(prisma.attendance_commit_marks)).toEqual([
        'findFirst',
      ]);
    });
  });
});
