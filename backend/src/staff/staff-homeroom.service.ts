import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorRoleRow,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';

const LEADERSHIP_ROLES = new Set([
  'admin',
  'school_admin',
  'principal',
  'hod',
  'registrar',
  'director_of_studies',
]);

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
    authorizedRoleRows: readonly ActorRoleRow[],
  ): Promise<HomeroomTeacherResult> {
    const not: HomeroomTeacherResult = { isHomeroomTeacher: false };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return not;

    const klass = await this.prisma.classes.findFirst({
      where: { id: classId, tenant_id: tenantId },
      select: { class_teacher_id: true, organization_id: true },
    });
    if (!klass?.class_teacher_id) return not;

    const effectiveRoles = rolesEffectiveInOrganization(
      authorizedRoleRows,
      klass.organization_id,
    );
    if (effectiveRoles.length === 0) return not;
    const leadership = effectiveRoles.some((role) =>
      LEADERSHIP_ROLES.has(role),
    );
    if (!leadership && targetId !== userId) return not;

    const staff = await this.prisma.staff.findFirst({
      where: {
        id: klass.class_teacher_id,
        tenant_id: tenantId,
        organization_id: klass.organization_id,
        deleted_at: null,
      },
      select: { id: true, user_id: true, profile_id: true },
    });
    if (!staff) return not;

    const isMatch = leadership
      ? staff.id === targetId ||
        staff.user_id === targetId ||
        staff.profile_id === targetId
      : staff.user_id === userId || staff.profile_id === userId;
    return { isHomeroomTeacher: isMatch };
  }
}
