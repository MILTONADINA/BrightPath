import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  attendanceRecordOrganizationWhere,
  resolveAttendanceScope,
} from './attendance-organization-scope.helper';
import {
  attendanceRecordReadWhere,
  requireAttendanceClassReadableOrganization,
  requireAttendanceStudentReadableOrganization,
} from './attendance-read-scope.helper';
import { computeAttendanceTeacherStats } from './attendance-teacher-stats.helper';
import { resolveAttendanceTeacherSchools } from './attendance-teacher-scope.helper';
import {
  labelledEntryProjection,
  studentOrganizationId,
} from './attendance-stats-labelled.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const NO_TENANT = 'User not found or no tenant associated';

@Injectable()
export class AttendanceStatsService {
  constructor(private prisma: PrismaService) {}
  private async resolveTenant(userId: string): Promise<string> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new ForbiddenException(NO_TENANT);
    return user.tenant_id;
  }

  async getStudentStats(
    userId: string,
    studentId: string,
    startDate?: Date,
    endDate?: Date,
    roles: string[] = [],
  ) {
    const tenantId = await this.resolveTenant(userId);

    const endUserOnly =
      roles.length > 0 &&
      roles.every((role) => role === 'parent' || role === 'student');
    const recordScope = endUserOnly
      ? { tenant_id: tenantId }
      : await attendanceRecordReadWhere(this.prisma, tenantId, userId, roles);
    const whereClause: Prisma.attendance_entriesWhereInput = {
      student_id: studentId,
      attendance_records: recordScope,
    };
    if (startDate || endDate) {
      whereClause.attendance_records = {
        ...(whereClause.attendance_records as Prisma.attendance_recordsWhereInput),
        date: {
          ...(startDate ? { gte: startDate } : {}),
          ...(endDate ? { lte: endDate } : {}),
        },
      };
    }

    // FR-013/FR-014: labelled with period, timezone and the learner's school
    // policy. INV-TENANCY-013: a staff caller's learner resolves only inside
    // its schools (one 404 otherwise); ParentChildGuard decided a learner role.
    const organizationId = endUserOnly
      ? await studentOrganizationId(this.prisma, tenantId, studentId)
      : await requireAttendanceStudentReadableOrganization(
          this.prisma,
          tenantId,
          userId,
          studentId,
          roles,
        );
    return labelledEntryProjection(this.prisma, {
      tenantId,
      organizationId,
      where: whereClause,
      from: startDate,
      to: endDate,
    });
  }

  async getClassStats(
    userId: string,
    classId: string,
    date?: Date,
    roles: string[] = [],
  ) {
    const tenantId = await this.resolveTenant(userId);
    // INV-TENANCY-013: the class resolves only inside the caller's read scope.
    const organizationId = await requireAttendanceClassReadableOrganization(
      this.prisma,
      tenantId,
      userId,
      classId,
      roles,
    );

    const where: Prisma.attendance_entriesWhereInput = {
      attendance_records: {
        ...(await attendanceRecordReadWhere(
          this.prisma,
          tenantId,
          userId,
          roles,
        )),
        class_id: classId,
        ...(date ? { date } : {}),
      },
    };

    return labelledEntryProjection(this.prisma, {
      tenantId,
      organizationId,
      where,
      from: date,
      to: date,
    });
  }

  // INV-TENANCY-003: "school-wide" follows class.organization_id.
  async getSchoolStats(
    userId: string,
    date?: Date,
    scope?: ActorOrganizationScope,
  ) {
    const { tenantId, organizationId } = await resolveAttendanceScope(
      this.prisma,
      userId,
      NO_TENANT,
      scope,
    );
    const where: Prisma.attendance_entriesWhereInput = {
      attendance_records: {
        tenant_id: tenantId,
        ...attendanceRecordOrganizationWhere(organizationId),
        ...(date ? { date } : {}),
      },
    };

    const projection = await labelledEntryProjection(this.prisma, {
      tenantId,
      organizationId,
      where,
      from: date,
      to: date,
    });
    // INV-TENANCY-020: no marked entries is no data, never a 0% school rate.
    return {
      ...projection,
      attendanceRate:
        projection.denominator > 0 ? projection.attendanceRate : null,
    };
  }

  async getTeacherStats(
    userId: string,
    teacherId: string,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await this.resolveTenant(userId);
    const organizationIds = await resolveAttendanceTeacherSchools(
      this.prisma,
      tenantId,
      userId,
      teacherId,
      scope,
    );
    return computeAttendanceTeacherStats(
      this.prisma,
      tenantId,
      teacherId,
      organizationIds,
    );
  }
}
