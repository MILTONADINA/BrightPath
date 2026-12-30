import { pageOf } from '../attendance/attendance-page.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type AssignmentSchool,
  staffRowNames,
} from './assignment-names.helper';
import type { DutyAssignmentListQueryDto } from './dto/assignment-decision.dto';

/** Live staff of one school, for a picker. Account id, name and designation
 * only; the caller has already been checked as the school-named approver.
 */
export async function staffOptionsPage(
  prisma: PrismaService,
  school: AssignmentSchool,
  query: DutyAssignmentListQueryDto,
) {
  const rows = await prisma.staff.findMany({
    where: {
      tenant_id: school.tenantId,
      organization_id: school.schoolId,
      deleted_at: null,
      ...(query.after ? { id: { gt: query.after } } : {}),
    },
    orderBy: { id: 'asc' },
    take: query.limit + 1,
    select: { id: true, user_id: true, staff_number: true, designation: true },
  });
  const names = await staffRowNames(prisma, school, rows);
  const items = rows.map((row) => ({
    id: row.id,
    staff_user_id: row.user_id,
    name: names.get(row.id)!,
    designation: row.designation,
  }));
  return pageOf(items, query.limit, (item) => item.id);
}
