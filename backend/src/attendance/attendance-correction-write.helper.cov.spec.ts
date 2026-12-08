import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  appendCorrection,
  assertCorrectionStatusEnabled,
} from './attendance-correction-write.helper';

const commit = {
  id: 'commit-1',
  organization_id: 'org-1',
  session_id: 'session-1',
  intent_id: 'idem-test-1',
  effect_id: 'effect-1',
  base_roster_version: 1,
  policy_version_id: 'policy-1',
  entry_count: 1,
  committed_at: new Date('2026-11-10T00:00:00Z'),
};
const dto = {
  learner_id: 'learner-1',
  intent_id: 'idem-test-2',
  base_version_no: 1,
  status: 'ABSENT',
  reason: 'clinic',
};

describe('correction write edges', () => {
  it('treats a missing policy configuration as enabling no status', async () => {
    const prisma = {
      attendance_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      assertCorrectionStatusEnabled(
        prisma as never,
        'tenant-1',
        'org-1',
        'policy-1',
        'ABSENT',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED });
  });

  it('conflicts when a unique race has no matching intent', async () => {
    const prisma = {
      $transaction: jest.fn(async (work: (tx: object) => Promise<unknown>) =>
        work(prisma),
      ),
      attendance_corrections: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 'test',
          }),
        ),
      },
    };
    await expect(
      appendCorrection(
        prisma as never,
        'user-1',
        'tenant-1',
        'org-1',
        commit,
        dto as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_CORRECTION_CONFLICT });
  });

  it('rethrows a correction write that is not a unique or status refusal', async () => {
    const prisma = {
      $transaction: jest.fn(async (work: (tx: object) => Promise<unknown>) =>
        work(prisma),
      ),
      attendance_corrections: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(new Error('db down')),
      },
    };
    await expect(
      appendCorrection(
        prisma as never,
        'user-1',
        'tenant-1',
        'org-1',
        commit,
        dto as never,
      ),
    ).rejects.toThrow('db down');
  });
});
