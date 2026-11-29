import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertSyncClassDeletable,
  assertSyncStudentDeletable,
} from './sync-record-delete-scope.helper';

/**
 * INV-TENANCY-012: a missing actor is refused, never coerced to ''. Before
 * this proof the two sync delete-scope checks passed `userId ?? ''` on, so a
 * request without an actor ran grant reads as the user ''.
 */
describe('sync delete scope: a request without an actor', () => {
  function untouchedPrisma(): { prisma: PrismaService; reads: jest.Mock } {
    const reads = jest.fn();
    const prisma = new Proxy(
      {},
      {
        get: (_target, model) => {
          reads(String(model));
          throw new Error(
            `no query may run without an actor (${String(model)})`,
          );
        },
      },
    );
    return { prisma: prisma as never, reads };
  }

  it.each([undefined, ''])(
    'refuses a student delete with 401 and reads nothing (actor %p)',
    async (actor) => {
      const { prisma, reads } = untouchedPrisma();
      await expect(
        assertSyncStudentDeletable(prisma, 'student-1', 'tenant-1', actor, [
          'school_administrator',
        ]),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(reads).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, ''])(
    'refuses a class delete with 401 and reads nothing (actor %p)',
    async (actor) => {
      const { prisma, reads } = untouchedPrisma();
      await expect(
        assertSyncClassDeletable(prisma, 'class-1', 'tenant-1', actor, [
          'school_administrator',
        ]),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(reads).not.toHaveBeenCalled();
    },
  );
});
