import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  appendLeaveDecisionVersion,
  freshDecisionIntent,
} from './boarding-leave-decision-version.helper';

describe('leave decision version edges', () => {
  const input = {
    tenantId: 'tenant-1',
    leaveId: 'leave-1',
    kind: 'DECISION' as const,
    outcome: 'REJECTED' as const,
    reason: 'notice',
    decidedBy: 'reviewer-1',
    baseVersion: null,
    priorDecidedBy: null,
    intentId: 'idem-test-1',
  };

  it('maps a unique-key loss to STALE_VERSION and rethrows other errors', async () => {
    const tx = {
      boarding_leave_decisions: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async () => {
          throw new Prisma.PrismaClientKnownRequestError('dup', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }),
      },
    };
    const stale = await appendLeaveDecisionVersion(tx as never, input).catch(
      (e: unknown) => e,
    );
    expect(stale).toBeInstanceOf(ConflictException);
    expect((stale as ConflictException).getResponse()).toMatchObject({
      code: 'STALE_VERSION',
    });

    const other = new Error('db down');
    tx.boarding_leave_decisions.create.mockRejectedValueOnce(other);
    await expect(appendLeaveDecisionVersion(tx as never, input)).rejects.toBe(
      other,
    );
  });

  it('issues a fresh intent id', () => {
    expect(freshDecisionIntent()).toEqual(expect.any(String));
    expect(freshDecisionIntent()).not.toBe(freshDecisionIntent());
  });
});
