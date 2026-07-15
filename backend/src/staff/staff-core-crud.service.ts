import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { buildStaffUpdateData } from './staff-update.helper';

/**
 * Secret-stripped projection of the related `users` (public_users) row. GET
 * /staff[/:id] is ADMIN-facing, but the raw `users` relation carries
 * password_hash, two_factor_secret and the settings JSON — an `include: {users:
 * true}` would serialise every staff member's credentials to the response. The
 * SELECT (not the role) is the guarantee; mirrors staff-by-user.service.ts.
 */
const STAFF_USER_SAFE_SELECT = {
  id: true,
  tenant_id: true,
  email: true,
  phone: true,
  first_name: true,
  last_name: true,
  preferred_name: true,
  avatar_url: true,
  status: true,
  email_verified_at: true,
  phone_verified_at: true,
  last_login_at: true,
  two_factor_enabled: true,
  preferred_language: true,
  timezone: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.public_usersSelect;

/**
 * StaffCoreCrudService — findAll/findOne/update/remove/getStats split from StaffCoreService.
 */
@Injectable()
export class StaffCoreCrudService {
  constructor(private prisma: PrismaService) {}

  async getStats(tenantId: string) {
    const where: Prisma.staffWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };

    // "Teaching" = has a subject_assignments row (what the writer populates),
    // matched by teacher_user_id → staff.user_id. The old relation filter read
    // staff_subject_assignments (never written) so teaching was always 0.
    const assigned = await this.prisma.subject_assignments.findMany({
      where: { tenant_id: tenantId },
      select: { teacher_user_id: true },
      distinct: ['teacher_user_id'],
      take: 1000,
    });
    const teacherUserIds = assigned.map((a) => a.teacher_user_id);

    const [total, active, onLeave, teaching, fullTime, partTime, contract] =
      await Promise.all([
        this.prisma.staff.count({ where }),
        this.prisma.staff.count({
          where: { ...where, employment_status: 'active' },
        }),
        this.prisma.staff.count({
          where: { ...where, employment_status: 'on_leave' },
        }),
        this.prisma.staff.count({
          where: { ...where, user_id: { in: teacherUserIds } },
        }),
        this.prisma.staff.count({
          where: { ...where, employee_type: 'full_time' },
        }),
        this.prisma.staff.count({
          where: { ...where, employee_type: 'part_time' },
        }),
        this.prisma.staff.count({
          where: { ...where, employee_type: 'contract' },
        }),
      ]);

    return {
      total,
      active,
      onLeave,
      teaching,
      nonTeaching: total - teaching,
      fullTime,
      partTime,
      contract,
    };
  }

  async findAll(params: {
    tenantId: string;
    organizationId?: string;
    employmentType?: string;
    employmentStatus?: string;
    department?: string;
    isTeachingStaff?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const {
      tenantId,
      organizationId,
      employmentType,
      employmentStatus,
      department,
      isTeachingStaff,
      search,
      page = 1,
      limit = 50,
    } = params;
    const where: Prisma.staffWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };

    if (organizationId) where.organization_id = organizationId;
    if (employmentType) where.employee_type = employmentType;
    if (employmentStatus) where.employment_status = employmentStatus;
    if (department) where.department = department;
    // "Teaching" = has a subject_assignments row (teacher_user_id → staff.user_id), mirroring getStats.
    if (isTeachingStaff !== undefined) {
      const assigned = await this.prisma.subject_assignments.findMany({
        where: { tenant_id: tenantId },
        select: { teacher_user_id: true },
        distinct: ['teacher_user_id'],
        take: 1000,
      });
      const teacherUserIds = assigned.map((a) => a.teacher_user_id);
      where.user_id = isTeachingStaff
        ? { in: teacherUserIds }
        : { notIn: teacherUserIds };
    }
    if (search) {
      where.OR = [
        { staff_number: { contains: search, mode: 'insensitive' } },
        { designation: { contains: search, mode: 'insensitive' } },
        { profiles: { full_name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.staff.findMany({
        where,
        take: limit,
        skip,
        include: { users: { select: STAFF_USER_SAFE_SELECT }, profiles: true },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.staff.count({ where }),
    ]);

    return { data, meta: { total, page, limit } };
  }

  async findOne(id: string, tenantId: string) {
    return this.prisma.staff.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      include: { users: { select: STAFF_USER_SAFE_SELECT }, profiles: true },
    });
  }

  async update(id: string, tenantId: string, dto: UpdateStaffDto) {
    const existing = await this.prisma.staff.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });
    if (!existing) throw new BadRequestException('Staff member not found');
    // Explicit allowlist mapped to REAL `staff` columns — never spread the DTO
    // raw into prisma.staff.update (mirrors ClinicVisitsService.update).
    const data = buildStaffUpdateData(dto);
    return this.prisma.staff.update({ where: { id }, data });
  }

  /**
   * Soft-delete a staff member by tombstoning the row (set deleted_at).
   *
   * The staff model carries onDelete: Cascade FKs to subject assignments, leave
   * records, and other HR/payroll history — a hard delete would irreversibly
   * wipe that dependent data. We tombstone instead so employment/audit records
   * are preserved; all reads filter deleted_at: null so the row disappears from
   * lists/stats/detail. The tenant-scoped findFirst (deleted_at: null) both
   * enforces tenant isolation and makes the operation idempotent (a 404 on an
   * already-deleted row, no existence leak).
   */
  async remove(id: string, tenantId: string) {
    const existing = await this.prisma.staff.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });
    if (!existing) throw new BadRequestException('Staff member not found');
    return this.prisma.staff.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
  }
}
