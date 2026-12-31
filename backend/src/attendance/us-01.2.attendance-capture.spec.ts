// Row US-01.2 (BP-ATTENDANCE-CAPTURE-001): mark each learner deliberately from
// an explicit UNMARKED state. Scenario-level checks: a stale roster submitted
// over another teacher's commit is a typed conflict and the server keeps the
// committed version untouched; missing learners are never defaulted present; a
// lost acknowledgement replays to the same commit; the weekly summary names its
// denominator as marked entries only.
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { computeWeeklySummary } from './attendance-weekly-summary.helper';
import {
  ACTOR,
  LEARNER_A,
  LEARNER_B,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  INTENT,
  commitDto,
  configuredPrismaMock,
  configuredServices,
  expectNoConfiguredWrite,
  sessionRow,
} from './attendance-capture.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  ...jest.requireActual('../common/tenant-timezone.util'),
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2026-11-10'),
}));

describe('US-01.2 deliberate attendance capture', () => {
  let prisma: ReturnType<typeof configuredPrismaMock>;
  beforeEach(() => {
    jest.clearAllMocks();
    prisma = configuredPrismaMock();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
  });

  it('a stale roster cannot overwrite another teacher commit: typed conflict, no write', async () => {
    // Another teacher already committed: the session is closed at roster 5.
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ status: 'committed', roster_version: 5 }),
    );
    const { commits } = configuredServices(prisma);
    await expect(
      commits.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto({ intent_id: '12121212-1212-4121-8121-121212121212' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_SESSION_COMMITTED });
    expectNoConfiguredWrite(prisma);
  });

  it('a roster changed elsewhere since the marks were taken is ATTENDANCE_ROSTER_CONFLICT', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ roster_version: 4 }),
    );
    const { commits } = configuredServices(prisma);
    await expect(
      commits.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_ROSTER_CONFLICT });
    expectNoConfiguredWrite(prisma);
  });

  it('never defaults a missing learner to present: the partial aggregate is refused', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValue(sessionRow());
    const { commits } = configuredServices(prisma);
    await expect(
      commits.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto({ marks: [{ learner_id: LEARNER_B, status: 'ABSENT' }] }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE });
    expectNoConfiguredWrite(prisma);
  });

  it('a lost acknowledgement replays the same intent to the one commit with no second write', async () => {
    prisma.attendance_sessions.findFirst.mockResolvedValue(
      sessionRow({ status: 'committed' }),
    );
    prisma.attendance_commits.findFirst.mockResolvedValue({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      session_id: SESSION,
      intent_id: INTENT,
      effect_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      base_roster_version: 3,
      policy_version_id: POLICY,
      entry_count: 2,
      committed_at: new Date('2026-11-10T09:00:00Z'),
    });
    prisma.attendance_commit_marks.findMany.mockResolvedValue([
      { learner_id: LEARNER_A, status: 'PRESENT' },
      { learner_id: LEARNER_B, status: 'ABSENT' },
    ]);
    const { commits } = configuredServices(prisma);
    const view = await commits.commit(ACTOR, TENANT, [], SESSION, commitDto());
    expect(view).toMatchObject({
      effect_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    });
    expectNoConfiguredWrite(prisma);
  });

  it('the weekly summary denominator is marked entries only; UNMARKED is excluded, not absent', async () => {
    const groupBy = jest.fn().mockResolvedValue([
      { status: 'present', _count: { status: 4 } },
      { status: 'unmarked', _count: { status: 6 } },
    ]);
    const summary = await computeWeeklySummary(
      {
        attendance_entries: {
          findMany: jest.fn().mockResolvedValue([]),
          groupBy,
        },
      } as unknown as PrismaService,
      TENANT,
    );
    expect(summary).toMatchObject({
      totalRecords: 4,
      totalPresent: 4,
      totalAbsent: 0,
      attendanceRate: 100,
    });
  });
});
