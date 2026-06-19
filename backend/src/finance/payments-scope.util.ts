import { PrismaService } from '../prisma/prisma.service';
import { ROLE_HIERARCHY } from '../auth/app-roles';

/**
 * IDOR scope resolver for by-invoice payment reads. Extracted verbatim from
 * PaymentsQueryService to honour the god-files limit; behaviour is unchanged.
 *
 * Staff (any role with hierarchy level < 80) may read tenant-wide; for them
 * this returns `null` (no student restriction). Parent/student-ONLY callers
 * get back the set of student_ids they may legitimately see — their OWN
 * student row (students.profile_id == userId) plus any children linked via
 * guardians -> student_guardians. This stops a parent/student from reading
 * another family's payments by guessing invoice ids within the same tenant.
 */
export async function resolveAccessibleStudentIds(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  userRoles: string[],
): Promise<string[] | null> {
  const isEndUserOnly =
    userRoles.length > 0 &&
    userRoles.every((r) => {
      const level = ROLE_HIERARCHY[r];
      return level !== undefined && level >= 80; // parent=80, student=100
    });
  if (!isEndUserOnly) return null; // staff: no student restriction

  const [selfRows, guardianRows] = await Promise.all([
    prisma.students.findMany({
      where: { profile_id: userId, tenant_id: tenantId }, // prisma-scan-allow-unbounded: own student rows are inherently bounded (~1)
      select: { id: true },
    }),
    prisma.guardians.findMany({
      where: { user_id: userId, tenant_id: tenantId }, // prisma-scan-allow-unbounded: one user's guardian links bounded by child count
      select: { student_guardians: { select: { student_id: true } } },
    }),
  ]);

  const ids = new Set<string>();
  for (const s of selfRows) ids.add(s.id);
  for (const g of guardianRows) {
    for (const sg of g.student_guardians) {
      if (sg.student_id) ids.add(sg.student_id);
    }
  }
  return [...ids];
}
