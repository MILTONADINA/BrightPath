import { Prisma } from '@prisma/client';
import { createOpenAggregate } from './attendance-configured-session-open.helper';

describe('createOpenAggregate unique race', () => {
  it('rethrows the unique error when neither intent nor natural key won', async () => {
    const dup = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const prisma = {
      attendance_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'policy-1',
          configuration: { sessions: [{ id: 'morning' }] },
        }),
      },
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      attendance_sessions: {
        create: jest.fn().mockRejectedValue(dup),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) =>
        fn(prisma),
      ),
    };
    const req = {
      tenantId: 'tenant-1',
      organizationId: 'org-1',
      cohortId: 'cohort-1',
      sessionDate: new Date('2026-11-10T00:00:00Z'),
      configuredSessionId: 'morning',
    };
    await expect(
      createOpenAggregate(prisma as never, 'user-1', 'idem-test-1', req),
    ).rejects.toBe(dup);
  });
});
