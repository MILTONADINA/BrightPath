import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { TeacherCaller } from './teacher-caller';
import { filterClassIdsToCallerOwned } from './teacher-class-ownership';

@Injectable()
export class TeacherClassCountsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Batch ACTIVE (non-deleted, enrolled) student counts keyed by class id.
   * SECURITY: a plain teacher only gets counts for classes they teach —
   * unowned / cross-tenant ids are omitted from the result (no IDOR oracle).
   * Owned classes with zero enrollments are zero-filled so the portal can
   * distinguish "0 students" from "not my class".
   */
  async getStudentCountForClasses(
    classIds: string[],
    tenantId: string,
    caller?: TeacherCaller,
  ): Promise<Record<string, number>> {
    const allowed = await filterClassIdsToCallerOwned(
      this.prisma,
      classIds,
      tenantId,
      caller,
    );
    if (allowed.length === 0) return {};
    const grouped = await this.prisma.student_enrollments.groupBy({
      by: ['class_section_id'],
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        class_section_id: { in: allowed },
        status: { in: ENROLLED_STATUSES },
      },
      _count: { _all: true },
    });
    const counts: Record<string, number> = {};
    for (const id of allowed) counts[id] = 0;
    for (const g of grouped) counts[g.class_section_id] = g._count._all;
    return counts;
  }
}
