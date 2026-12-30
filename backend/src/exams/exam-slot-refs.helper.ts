import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Tenant-level reference checks of the term-scoped exam slots, split out of
 * ExamTimetableSlotsService (service line cap). Terms and courses are
 * tenant-wide tables; the slot's own school is checked in
 * exam-slot-scope.helper.ts.
 */
export async function assertSlotTerm(
  prisma: PrismaService,
  tenantId: string,
  termId: string,
) {
  const term = await prisma.terms.findFirst({
    where: { id: termId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!term) throw new NotFoundException('Term not found for this tenant');
}

/** course_id carries a LIVE FK to `courses(id)` — never check `subjects`. */
export async function assertSlotCourse(
  prisma: PrismaService,
  tenantId: string,
  courseId: string,
) {
  const course = await prisma.courses.findFirst({
    where: { id: courseId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!course) throw new NotFoundException('Course not found for this tenant');
}
