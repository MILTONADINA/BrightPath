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
  params: { tenantId: string; userId: string; assignmentIds: readonly string[] },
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

/**
 * For a learner caller, withhold the embedded assignment on each submission
 * row whose assignment the learner cannot read now. The submission row itself
 * (the learner's own work, score and feedback) is kept; only the assignment
 * metadata is blanked. Staff callers (no callerStudentId) are returned as-is.
 */
export async function maskUnreadableLearnerAssignments<
  T extends { lms_assignments: { id: string } | null },
>(
  prisma: PrismaService,
  params: { tenantId: string; userId: string; callerStudentId: string | null },
  rows: T[],
): Promise<T[]> {
  if (!params.callerStudentId) return rows;
  const readable = await learnerReadableAssignmentIds(prisma, {
    tenantId: params.tenantId,
    userId: params.userId,
    assignmentIds: rows.flatMap((row) =>
      row.lms_assignments ? [row.lms_assignments.id] : [],
    ),
  });
  return rows.map((row) =>
    row.lms_assignments && !readable.has(row.lms_assignments.id)
      ? { ...row, lms_assignments: null }
      : row,
  );
}
