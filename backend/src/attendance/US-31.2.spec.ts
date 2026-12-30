// Row US-31.2 (Attendance sessions are configured, distinct and complete before
// commit). Independent test from the story: open two sessions on one cohort and
// day; mark deliberately from UNMARKED; commit, lose the response, retry under a
// new request id: one aggregate, one effect id; a stale roster becomes a typed
// conflict. The open and commit services share one in-memory store here.
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { OpenConfiguredSessionDto } from './dto/attendance-configured-session.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COHORT = '33333333-3333-4333-8333-333333333333';
const TEACHER = '44444444-4444-4444-8444-444444444444';
const POLICY = '55555555-5555-4555-8555-555555555555';
const OPEN_AM = '66666666-6666-4666-8666-000000000001';
const OPEN_PM = '66666666-6666-4666-8666-000000000002';
const COMMIT_INTENT = '66666666-6666-4666-8666-000000000003';
const SESSION_AM = '77777777-7777-4777-8777-000000000001';
const SESSION_PM = '77777777-7777-4777-8777-000000000002';
const EFFECT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LEARNER_A = '88888888-8888-4888-8888-888888888888';
const LEARNER_B = '99999999-9999-4999-8999-999999999999';

type Q = { where?: any; data?: any };

interface SessionRow {
  id: string;
  organization_id: string;
  cohort_id: string;
  session_date: Date;
  configured_session_id: string;
  policy_version_id: string;
  roster_version: number;
  status: string;
  opened_at: Date;
  open_intent_id: string | null;
}

describe('US-31.2 configured, distinct and complete before commit', () => {
  const sessions: SessionRow[] = [];
  const marks: { session_id: string; learner_id: string; status: string }[] =
    [];
  const commits: Record<string, unknown>[] = [];
  const commitMarks: {
    commit_id: string;
    learner_id: string;
    status: string;
  }[] = [];

  const pick = <T extends object>(list: T[], where: Record<string, unknown>) =>
    list.filter((row) =>
      Object.entries(where).every(([key, value]) => {
        if (key === 'tenant_id' || key === 'organization_id') return true;
        const actual = (row as unknown as Record<string, unknown>)[key];
        if (value instanceof Date && actual instanceof Date) {
          return value.getTime() === actual.getTime();
        }
        if (value && typeof value === 'object' && 'in' in value) {
          return (value as { in: unknown[] }).in.includes(actual);
        }
        return actual === value;
      }),
    );

  const prisma = {
    attendance_policy_versions: {
      findFirst: jest.fn(async () => ({
        id: POLICY,
        configuration: {
          sessions: [{ id: 'morning' }, { id: 'afternoon' }],
          statuses: ['PRESENT', 'ABSENT'],
        },
      })),
    },
    student_enrollments: {
      findMany: jest.fn(async () => [
        { student_id: LEARNER_A },
        { student_id: LEARNER_B },
      ]),
    },
    attendance_sessions: {
      findFirst: jest.fn(
        async ({ where }: Q) => pick(sessions, where)[0] ?? null,
      ),
      findFirstOrThrow: jest.fn(
        async ({ where }: Q) => pick(sessions, where)[0],
      ),
      create: jest.fn(async ({ data }: Q) => {
        const id =
          data.configured_session_id === 'morning' ? SESSION_AM : SESSION_PM;
        sessions.push({
          id,
          organization_id: data.organization_id,
          cohort_id: data.cohort_id,
          session_date: data.session_date,
          configured_session_id: data.configured_session_id,
          policy_version_id: data.policy_version_id,
          roster_version: 1,
          status: 'open',
          opened_at: new Date('2026-11-10T06:00:00Z'),
          open_intent_id: data.open_intent_id,
        });
        return { id };
      }),
    },
    attendance_session_marks: {
      createMany: jest.fn(async ({ data }: Q) => {
        marks.push(...data);
        return { count: data.length };
      }),
      findMany: jest.fn(async ({ where }: Q) => pick(marks, where)),
      updateMany: jest.fn(async ({ where, data }: Q) => {
        const hit = pick(marks, where);
        hit.forEach((m) => (m.status = data.status));
        return { count: hit.length };
      }),
    },
    attendance_commits: {
      findFirst: jest.fn(
        async ({ where }: Q) => pick(commits, where)[0] ?? null,
      ),
      create: jest.fn(async ({ data }: Q) => {
        const row = {
          ...data,
          id: `cccccccc-cccc-4ccc-8ccc-00000000000${commits.length + 1}`,
          effect_id: EFFECT,
          committed_at: new Date('2026-11-10T09:00:00Z'),
        };
        commits.push(row);
        const session = sessions.find((s) => s.id === data.session_id);
        if (session) session.status = 'committed';
        return row;
      }),
    },
    attendance_commit_marks: {
      findMany: jest.fn(async ({ where }: Q) => pick(commitMarks, where)),
      createMany: jest.fn(async ({ data }: Q) => {
        commitMarks.push(...data);
        return { count: data.length };
      }),
    },
    $transaction: jest.fn(),
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    ...auditFactsFake(),
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
  };

  let open: AttendanceConfiguredSessionService;
  let commit: AttendanceConfiguredCommitService;

  const openDto = (intent: string, configured: string) =>
    Object.assign(new OpenConfiguredSessionDto(), {
      intent_id: intent,
      cohort_id: COHORT,
      session_date: '2026-11-10',
      configured_session_id: configured,
    });

  beforeEach(async () => {
    jest.clearAllMocks();
    sessions.length = 0;
    marks.length = 0;
    commits.length = 0;
    commitMarks.length = 0;
    prisma.$transaction.mockImplementation(
      async (fn: (tx: typeof prisma) => unknown) => fn(prisma),
    );
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceConfiguredSessionService,
        AttendanceConfiguredCommitService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    open = module.get(AttendanceConfiguredSessionService);
    commit = module.get(AttendanceConfiguredCommitService);
  });

  it('opens two distinct sessions, commits one complete aggregate once and turns a stale roster into a typed conflict', async () => {
    // 1. Two configured sessions on one cohort and day stay distinct.
    const am = await open.open(
      TEACHER,
      TENANT,
      [],
      openDto(OPEN_AM, 'morning'),
    );
    const pm = await open.open(
      TEACHER,
      TENANT,
      [],
      openDto(OPEN_PM, 'afternoon'),
    );
    expect(am.id).not.toBe(pm.id);

    // 2. Every learner starts UNMARKED in both sessions.
    expect(marks).toHaveLength(4);
    expect(marks.every((m) => m.status === 'UNMARKED')).toBe(true);

    // 3. The teacher marks each learner deliberately and commits.
    const dto = plainToInstance(CommitConfiguredSessionDto, {
      intent_id: COMMIT_INTENT,
      base_roster_version: am.roster_version,
      policy_version_id: am.policy_version_id,
      marks: [
        { learner_id: LEARNER_A, status: 'PRESENT' },
        { learner_id: LEARNER_B, status: 'ABSENT' },
      ],
    });
    const first = await commit.commit(TEACHER, TENANT, [], am.id, dto);

    // 4. The response is lost; the client retries under a new request id with
    //    the same intent. One aggregate, one effect id.
    const retry = await commit.commit(TEACHER, TENANT, [], am.id, dto);
    expect(retry.effect_id).toBe(first.effect_id);
    expect(retry.commit_id).toBe(first.commit_id);
    expect(commits).toHaveLength(1);

    // The afternoon session is untouched: still open and UNMARKED.
    const pmMarks = marks.filter((m) => m.session_id === pm.id);
    expect(pmMarks.every((m) => m.status === 'UNMARKED')).toBe(true);
    expect(sessions.find((s) => s.id === pm.id)?.status).toBe('open');

    // 5. The roster of the afternoon session moves; marks taken against the old
    //    roster version become a typed conflict and nothing is written.
    const pmRow = sessions.find((s) => s.id === pm.id)!;
    pmRow.roster_version = 2;
    await expect(
      commit.commit(
        TEACHER,
        TENANT,
        [],
        pm.id,
        plainToInstance(CommitConfiguredSessionDto, {
          intent_id: '66666666-6666-4666-8666-000000000004',
          base_roster_version: 1,
          policy_version_id: POLICY,
          marks: [
            { learner_id: LEARNER_A, status: 'PRESENT' },
            { learner_id: LEARNER_B, status: 'PRESENT' },
          ],
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT,
      details: { base_roster_version: 1, current_roster_version: 2 },
    });
    expect(commits).toHaveLength(1);
    expect(pmMarks.every((m) => m.status === 'UNMARKED')).toBe(true);
  });
});
