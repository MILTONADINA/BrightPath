import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { materialAccessWhereForCaller } from '../lms/lms-material-access.helper';
import { findAssignmentById, listAssignments } from './assignment-read.helper';
import { verifyAssignmentOwnership } from './assignment-write.helper';

// INV-TENANCY-012: scope resolution must never run with an actor of ''.
describe('assignment and LMS helpers require an actor', () => {
  const prisma: PrismaService = Object.create(PrismaService.prototype);

  it('listAssignments refuses a missing actor', async () => {
    await expect(
      listAssignments(
        prisma,
        't-1',
        undefined,
        undefined,
        undefined,
        undefined,
        ['admin'],
        undefined,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('findAssignmentById refuses a missing actor', async () => {
    await expect(
      findAssignmentById(
        prisma,
        async () => undefined,
        'a-1',
        't-1',
        undefined,
        ['admin'],
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('verifyAssignmentOwnership refuses a missing actor', async () => {
    await expect(
      verifyAssignmentOwnership(prisma, 'a-1', 't-1', undefined, ['admin']),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('materialAccessWhereForCaller refuses a missing actor for staff roles', async () => {
    await expect(
      materialAccessWhereForCaller(prisma, undefined, 't-1', ['admin']),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
