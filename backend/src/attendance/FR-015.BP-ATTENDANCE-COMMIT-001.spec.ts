import 'reflect-metadata';
import { ErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { isAttendanceBulkMarkingApproved } from './attendance-bulk-policy.helper';
import {
  ACTOR,
  LEARNER_A,
  LEARNER_B,
  ORG,
  SESSION,
  TENANT,
  commitDto,
  configuredPrismaMock,
  configuredServices,
  expectNoConfiguredWrite,
  sessionRow,
} from './attendance-capture.spec-helper';
import { validationFields } from './validation-fields.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

describe('BP-ATTENDANCE-COMMIT-001 FR-015 first-profile portal register is online, complete and never defaulted', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-015: a register commits only when every roster learner carries an explicit status, and then writes one commit with both marks', async () => {
    const prisma = configuredPrismaMock();
    prisma.attendance_sessions.findFirst.mockResolvedValue(sessionRow());
    prisma.attendance_commits.create.mockResolvedValue({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      session_id: SESSION,
      effect_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      intent_id: commitDto().intent_id,
      base_roster_version: 3,
      policy_version_id: commitDto().policy_version_id,
      entry_count: 2,
      committed_at: new Date('2026-11-10T07:00:00Z'),
      organization_id: ORG,
    });
    prisma.attendance_commit_marks.findMany.mockResolvedValue([
      { learner_id: LEARNER_A, status: 'PRESENT' },
      { learner_id: LEARNER_B, status: 'ABSENT' },
    ]);
    const { commits } = configuredServices(prisma);
    await commits.commit(ACTOR, TENANT, [], SESSION, commitDto());
    expect(prisma.attendance_commits.create).toHaveBeenCalledTimes(1);
    const rows = prisma.attendance_commit_marks.createMany.mock.calls[0][0]
      .data as { learner_id: string; status: string; tenant_id: string }[];
    expect(rows.map((r) => [r.learner_id, r.status])).toEqual([
      [LEARNER_A, 'PRESENT'],
      [LEARNER_B, 'ABSENT'],
    ]);
    expect(rows.every((r) => r.tenant_id === TENANT)).toBe(true);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-015: a register missing one learner is refused as incomplete and nothing defaults the missing learner to present', async () => {
    const prisma = configuredPrismaMock();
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

  it('BP-ATTENDANCE-COMMIT-001 FR-015: the commit body rejects mark-all-present, default-present and bulk fields and the bulk control stays unapproved', async () => {
    const pipe = new BrightPathValidationPipe();
    const meta = {
      type: 'body' as const,
      metatype: CommitConfiguredSessionDto,
    };
    const base = {
      intent_id: commitDto().intent_id,
      base_roster_version: 3,
      policy_version_id: commitDto().policy_version_id,
      marks: [
        { learner_id: LEARNER_A, status: 'PRESENT' },
        { learner_id: LEARNER_B, status: 'ABSENT' },
      ],
    };
    for (const [forged, expected] of [
      [
        { ...base, mark_all_present: true },
        ['mark_all_present:whitelistValidation'],
      ],
      [
        { ...base, default_status: 'PRESENT' },
        ['default_status:whitelistValidation'],
      ],
      [{ ...base, offline_queue: true }, ['offline_queue:whitelistValidation']],
    ] as const) {
      expect(await validationFields(pipe.transform(forged, meta))).toEqual(
        expected,
      );
    }
    expect(isAttendanceBulkMarkingApproved()).toBe(false);
  });
});
