import { findCurrentTerm } from '../common/current-term.helper';
import { PrismaService } from '../prisma/prisma.service';

/** The teacher facade's current term: the one definition (feature 31 FR-003). */
export function findTeacherCurrentTerm(
  prisma: PrismaService,
  tenantId: string,
) {
  return findCurrentTerm(prisma, tenantId);
}
