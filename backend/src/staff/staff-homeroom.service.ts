import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Whether a given staff member is the homeroom (class) teacher of a class. */
export interface HomeroomTeacherResult {
  isHomeroomTeacher: boolean;
}

/**
 * Homeroom-teacher check (tenant-scoped). A class's homeroom teacher is the
 * `classes.class_teacher_id`, which FKs `staff.id`. The portal passes the
 * target as a user id, but historically the same param has been a staff id,
 * so we match the resolved teacher's `id`, `user_id`, or `profile_id`.
 */
@Injectable()
export class StaffHomeroomService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async isHomeroomTeacher(
    userId: string,
    targetId: string,
    classId: string,
  ): Promise<HomeroomTeacherResult> {
    const not: HomeroomTeacherResult = { isHomeroomTeacher: false };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return not;

    const klass = await this.prisma.classes.findFirst({
      where: { id: classId, tenant_id: tenantId },
      select: { class_teacher_id: true },
    });
    if (!klass?.class_teacher_id) return not;

    const staff = await this.prisma.staff.findFirst({
      where: {
        id: klass.class_teacher_id,
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true, user_id: true, profile_id: true },
    });
    if (!staff) return not;

    const isMatch =
      staff.id === targetId ||
      staff.user_id === targetId ||
      staff.profile_id === targetId;
    return { isHomeroomTeacher: isMatch };
  }
}
