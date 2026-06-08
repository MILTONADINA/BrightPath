import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Shared resolution helpers for teacher-scoped grade analytics.
 *
 * A `:teacherId` path param may arrive as a `staff.id`, `staff.user_id`
 * (auth/profile id — what the portal currently sends), or `staff.profile_id`.
 * All three resolve to the canonical `staff.id` used by
 * `timetable_entries.teacher_id`.
 */
@Injectable()
export class GradesTeacherResolverService {
  constructor(private prisma: PrismaService) {}

  async resolveStaffId(
    teacherId: string,
    tenantId: string,
  ): Promise<string | null> {
    const staff = await this.prisma.staff.findFirst({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        OR: [
          { id: teacherId },
          { user_id: teacherId },
          { profile_id: teacherId },
        ],
      },
      select: { id: true },
    });
    return staff?.id ?? null;
  }

  /** Distinct (class_section_id, subject_id) pairs the teacher is timetabled for. */
  async getTeacherClassSubjects(staffId: string, tenantId: string) {
    return this.prisma.timetable_entries.findMany({
      where: { teacher_id: staffId, tenant_id: tenantId },
      select: {
        class_section_id: true,
        subject_id: true,
        class_sections: { select: { id: true, name: true } },
        subjects: { select: { id: true, name: true } },
      },
      distinct: ['class_section_id', 'subject_id'],
      take: 200,
    });
  }
}
