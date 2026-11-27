import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import type { StudentRecordPageQueryDto } from './dto/student-record-page-query.dto';
import { studentRecordPageArgs } from './students-record-page.helper';

/**
 * INV-TRUTH-004 / INV-TRUTH-022: each record list returns one bounded page in
 * the `{ data, meta }` envelope; `meta.hasMore` / `meta.nextCursor` say whether
 * more rows exist. Ordered newest first with `id` as the unique tie-break.
 */
export async function getStudentCertificates(
  prisma: PrismaService,
  studentId: string,
  tenantId: string,
  page: StudentRecordPageQueryDto = {},
) {
  const { limit, take, cursorArgs } = studentRecordPageArgs(page);
  const where: Prisma.student_certificatesWhereInput = {
    student_id: studentId,
    tenant_id: tenantId,
    students: { is: { tenant_id: tenantId, deleted_at: null } },
  };
  const [rows, total] = await Promise.all([
    prisma.student_certificates.findMany({
      where,
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
      orderBy: [{ issued_date: 'desc' }, { id: 'desc' }],
      take,
      ...cursorArgs,
    }),
    prisma.student_certificates.count({ where }),
  ]);
  return toIdCursorPage(rows, limit, total);
}

export async function getStudentAchievements(
  prisma: PrismaService,
  studentId: string,
  tenantId: string,
  page: StudentRecordPageQueryDto = {},
) {
  const { limit, take, cursorArgs } = studentRecordPageArgs(page);
  const where: Prisma.student_achievementsWhereInput = {
    student_id: studentId,
    tenant_id: tenantId,
    students: { is: { tenant_id: tenantId, deleted_at: null } },
  };
  const [rows, total] = await Promise.all([
    prisma.student_achievements.findMany({
      where,
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
      orderBy: [{ achievement_date: 'desc' }, { id: 'desc' }],
      take,
      ...cursorArgs,
    }),
    prisma.student_achievements.count({ where }),
  ]);
  return toIdCursorPage(rows, limit, total);
}
