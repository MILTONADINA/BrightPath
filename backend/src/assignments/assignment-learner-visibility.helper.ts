import { PrismaService } from '../prisma/prisma.service';
import { learnerOnlyReadWhere } from './assignment-organization-scope.helper';

/**
 * Ids of the assignments a learner may read: published, and the learner is
 * actively enrolled in a class section of the assignment's class. This is the
 * same predicate the by-id read and the list apply (learnerOnlyReadWhere), so
 * learner paths that reach an assignment through their own submission cannot
 * read past it (INV-VERIFY-013).
 */
export async function learnerReadableAssignmentIds(
  prisma: PrismaService,
  params: {
    tenantId: string;
    userId: string;
    assignmentIds: readonly string[];
  },
): Promise<Set<string>> {
  const ids = [...new Set(params.assignmentIds)];
  if (!ids.length) return new Set();
  const rows = await prisma.lms_assignments.findMany({
    where: {
      tenant_id: params.tenantId,
      id: { in: ids },
      ...learnerOnlyReadWhere(params.tenantId, params.userId, ['student']),
    },
    select: { id: true },
    take: ids.length,
  });
  return new Set(rows.map((row) => row.id));
}
