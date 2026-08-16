import { Injectable, BadRequestException, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { buildStaffUpdateData } from './staff-update.helper';
import { offboardStaffWithRoleCeiling } from './staff-offboarding-authorization.helper';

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
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
  ) {}

  async getStats(tenantId: string) {
    const where: Prisma.staffWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };

    // "Teaching" = the linked user has a subject_assignments row (what the
    // writer populates; teacher_user_id → staff.user_id). Counted DB-side over
    // the FULL set via the users→subject_assignments relation filter — a capped
    // distinct-id materialization undercounts teaching for tenants with >N
    // distinct teachers (university / multi-school). nonTeaching stays total - teaching.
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
          where: {
            ...where,
            users: { subject_assignments: { some: { tenant_id: tenantId } } },
          },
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
    // "Teaching" = the linked user has a subject_assignments row (teacher_user_id
    // → staff.user_id), mirroring getStats. Filtered DB-side via the
    // users→subject_assignments relation so BOTH the returned page and the
    // reported total reflect the full population — a capped distinct-id list
    // truncated tenants with >N teachers.
    if (isTeachingStaff !== undefined) {
      where.users = isTeachingStaff
        ? { subject_assignments: { some: { tenant_id: tenantId } } }
        : { subject_assignments: { none: { tenant_id: tenantId } } };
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
    if (dto.employment_status === 'terminated') {
      throw new BadRequestException(
        'Terminate staff through DELETE /staff/:id so identity access is revoked',
      );
    }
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
   * Offboard a staff member: tombstone the HR row AND revoke their identity.
   *
   * We never hard-delete — the staff model carries onDelete: Cascade FKs to
   * leave records and other HR/payroll history. The tenant-scoped findFirst
   * (deleted_at: null) enforces tenant isolation and makes the operation
   * idempotent (a 400 on an already-deleted row, no existence leak). The
   * revocation cascade — roles, profile status, sessions, homeroom, teaching
   * assignments, Supabase ban — lives in staff-offboarding.helper.ts.
   */
  async remove(id: string, tenantId: string, actorUserId: string) {
    const existing = await this.prisma.staff.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });
    if (!existing) throw new BadRequestException('Staff member not found');
    return offboardStaffWithRoleCeiling(
      this.prisma,
      this.supabase,
      existing,
      tenantId,
      actorUserId,
    );
  }
}
