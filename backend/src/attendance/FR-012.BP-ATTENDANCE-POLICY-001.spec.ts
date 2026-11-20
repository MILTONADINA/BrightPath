import 'reflect-metadata';
import { validationFields } from './validation-fields.spec-helper';
import { createOpenAggregate } from './attendance-configured-session-open.helper';
import { enabledStatusesOf } from './attendance-status-enablement.helper';
import { policyConfigurationJson } from './attendance-policy.helper';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTOR,
  COHORT,
  INTENT,
  LEARNER_A,
  LEARNER_B,
  LEARNER_C,
  MARKS,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  sessionRow,
} from './attendance-commit-fixture.spec-helper';
import { Prisma } from '@prisma/client';

const OPEN = {
  tenantId: TENANT,
  organizationId: ORG,
  cohortId: COHORT,
  sessionDate: new Date('2026-11-10T00:00:00Z'),
  configuredSessionId: 'morning',
};

describe('BP-ATTENDANCE-POLICY-001 FR-012 no mark-all-present and no default-present', () => {
  const tx = {
    attendance_sessions: { create: jest.fn(), findFirstOrThrow: jest.fn() },
    attendance_session_marks: { createMany: jest.fn() },
  };
  const prisma = {
    attendance_policy_versions: { findFirst: jest.fn() },
    student_enrollments: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (fn: (client: typeof tx) => unknown) => fn(tx),
    );
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
      configuration: {
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT', 'ABSENT'],
      },
    });
    prisma.student_enrollments.findMany.mockResolvedValue(
      [LEARNER_C, LEARNER_A, LEARNER_B].map((student_id) => ({ student_id })),
    );
    tx.attendance_sessions.create.mockResolvedValue({ id: SESSION });
    tx.attendance_sessions.findFirstOrThrow.mockResolvedValue(sessionRow());
  });

  it('BP-ATTENDANCE-POLICY-001 FR-012: opening a session starts every roster learner UNMARKED, whatever statuses the policy enables', async () => {
    await createOpenAggregate(prisma as never, ACTOR, INTENT, OPEN);
    const rows = tx.attendance_session_marks.createMany.mock.calls[0][0].data;
    expect(rows.map((r: { learner_id: string }) => r.learner_id)).toEqual([
      LEARNER_A,
      LEARNER_B,
      LEARNER_C,
    ]);
    expect(rows).toHaveLength(3);
    for (const mark of rows) {
      expect(mark).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        session_id: SESSION,
        status: 'UNMARKED',
      });
    }
    expect(rows.some((m: { status: string }) => m.status === 'PRESENT')).toBe(
      false,
    );
  });

  it('BP-ATTENDANCE-POLICY-001 FR-012: without a published policy no session opens, so no learner can be given a default mark', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValue(null);
    await expect(
      createOpenAggregate(prisma as never, ACTOR, INTENT, OPEN),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
    });
    expect(tx.attendance_session_marks.createMany).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-POLICY-001 FR-012: a policy draft with no configuration stores none, so nothing marks a learner present by default', () => {
    expect(policyConfigurationJson(undefined)).toBe(Prisma.DbNull);
    expect(enabledStatusesOf(null)).toEqual([]);
  });

  it('BP-ATTENDANCE-POLICY-001 FR-012: a commit that tries a mark-all or default status, or an UNMARKED mark, is refused before the service', async () => {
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
    for (const [forged, expected] of [
      [{ ...base, mark_all: 'PRESENT' }, ['mark_all:whitelistValidation']],
      [
        { ...base, default_present: true },
        ['default_present:whitelistValidation'],
      ],
      [
        {
          ...base,
          marks: [{ learner_id: LEARNER_A, status: 'UNMARKED' }, MARKS[1]],
        },
        ['marks.0.status:isIn'],
      ],
      [
        { ...base, marks: [{ learner_id: LEARNER_A }, MARKS[1]] },
        ['marks.0.status:isIn'],
      ],
    ] as const) {
      expect(await validationFields(pipe.transform(forged, meta))).toEqual(
        expected,
      );
    }
  });
});
