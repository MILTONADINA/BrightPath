import { ErrorCode } from '../common/errors/error-codes';
import {
  attendanceProjection,
  recordAttendanceDecision,
} from './alumni-event-attendance.helper';

describe('attendanceProjection', () => {
  const base = {
    id: 'dec-1',
    event_id: 'evt-1',
    event_version: 3,
    check_in_id: 'chk-1',
    outcome: 'PRESENT',
    reason: 'checked',
  };

  it('names the superseded version only after the first decision', () => {
    expect(
      attendanceProjection({ ...base, version: 1 } as never).supersedes_version,
    ).toBeNull();
    expect(
      attendanceProjection({ ...base, version: 4 } as never),
    ).toMatchObject({
      id: 'dec-1',
      version: 4,
      supersedes_version: 3,
      outcome: 'PRESENT',
    });
  });
});

describe('recordAttendanceDecision races', () => {
  const actor = {
    tenantId: 'tenant-test-1',
    organizationId: 'org-test-1',
    userId: 'user-test-1',
    capabilities: new Set(['alumni.event.attendance']),
  };
  const body = {
    intent_id: 'idem-test-1',
    event_version: 2,
    participant_id: 'part-1',
    check_in_id: 'chk-1',
    outcome: 'PRESENT' as const,
    reason: 'present at the door',
    expected_version: 0,
  };
  const ports = {
    eventVersion: jest.fn().mockResolvedValue({ version: 2 }),
  };

  function harness(txDecisions: { findFirst: jest.Mock; create?: jest.Mock }) {
    const decisions = {
      findFirst: jest.fn(
        async ({ where }: { where: { intent_id?: string } }) =>
          where.intent_id ? null : { version: 0 },
      ),
      create: jest.fn(),
    };
    const checkIns = {
      findFirst: jest.fn(
        async ({ where }: { where: { corrects_id?: string; id?: string } }) => {
          if (where.corrects_id) return null;
          if (where.id) return { id: 'chk-1' };
          return null;
        },
      ),
    };
    const prisma = {
      alumni_event_ops_attendance_decisions: decisions,
      alumni_event_ops_check_ins: checkIns,
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
        fn({
          alumni_event_ops_attendance_decisions: txDecisions,
          alumni_event_ops_check_ins: checkIns,
        }),
      ),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    return { prisma, audit, deps: { prisma, audit } };
  }

  it('refuses when the decision version moves inside the transaction', async () => {
    const { deps } = harness({
      findFirst: jest.fn().mockResolvedValue({ version: 3 }),
    });
    await expect(
      recordAttendanceDecision(
        deps as never,
        ports as never,
        actor as never,
        'evt-1',
        body,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_VERSION_STALE },
    });
  });

  it('returns the concurrent winner of the same intent', async () => {
    const winner = {
      id: 'dec-9',
      event_id: 'evt-1',
      event_version: 2,
      participant_id: 'part-1',
      check_in_id: 'chk-1',
      outcome: 'PRESENT',
      reason: 'present at the door',
      version: 1,
      decided_by: 'user-test-1',
    };
    const tx = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async () => {
        prisma.alumni_event_ops_attendance_decisions.findFirst.mockImplementation(
          async ({ where }: { where: { intent_id?: string } }) =>
            where.intent_id ? winner : { version: 0 },
        );
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      }),
    };
    const { deps, prisma } = harness(tx);
    const projected = await recordAttendanceDecision(
      deps as never,
      ports as never,
      actor as never,
      'evt-1',
      body,
    );
    expect(projected).toMatchObject({
      id: 'dec-9',
      version: 1,
      supersedes_version: null,
    });
  });

  it('treats a unique clash with different content as a stale version', async () => {
    const tx = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockRejectedValue(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        ),
    };
    const { deps } = harness(tx);
    await expect(
      recordAttendanceDecision(
        deps as never,
        ports as never,
        actor as never,
        'evt-1',
        body,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_VERSION_STALE },
    });
  });
});
