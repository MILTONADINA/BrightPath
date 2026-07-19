import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { createStaffRecordRow } from './misc-staff-record.helper';
import { resolveStaffImportTenant } from './misc-staff-import-tenant.helper';
import {
  StaffImportAssignClassTeacherDto,
  StaffImportAssignHodDto,
  StaffImportProfileDto,
  StaffImportStaffRecordDto,
} from './dto/misc-staff-import.dto';

/**
 * Write-side of the staff-import flow: profile/auth-user provisioning and
 * class-teacher / HOD assignment. The new user id is provisioned server-side
 * (profiles.id FKs to auth.users.id) so the client-supplied id is never
 * honoured, and tenant is always resolved from req.user.sub (IDOR guard).
 */
@Injectable()
export class MiscStaffImportWriteService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
  ) {}

  async createProfile(userId: string, dto: StaffImportProfileDto) {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);
    if (!dto.email) {
      throw new BadRequestException('Email is required to create a profile');
    }
    const { data, error } = await this.supabase.auth.admin.inviteUserByEmail(
      dto.email,
      {
        data: { full_name: dto.full_name, tenant_id: tenantId, role: 'staff' },
      },
    );
    if (error || !data.user) {
      throw new BadRequestException(
        `Failed to provision auth user: ${error?.message ?? 'unknown error'}`,
      );
    }
    const newId = data.user.id;
    try {
      const profile = await this.prisma.profiles.upsert({
        where: { id: newId },
        create: {
          id: newId,
          tenant_id: tenantId,
          school_id: dto.school_id ?? null,
          full_name: dto.full_name,
          email: dto.email,
          phone: dto.phone ?? null,
          gender: dto.gender ?? null,
          status: 'active',
        },
        update: { tenant_id: tenantId, full_name: dto.full_name },
        select: { id: true, tenant_id: true, full_name: true, email: true },
      });
      return {
        id: profile.id,
        tenant_id: profile.tenant_id ?? tenantId,
        full_name: profile.full_name ?? dto.full_name,
        email: profile.email ?? dto.email,
        role: 'staff',
        created_at: new Date().toISOString(),
      };
    } catch (err: unknown) {
      await this.supabase.auth.admin.deleteUser(newId);
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Failed to create profile',
      );
    }
  }

  /**
   * Create the staff (HR) record for an already-provisioned import profile.
   * The staff row's user_id/profile_id are stamped from the pre-created
   * profileId (the imported person), NOT the importing admin. The profile is
   * asserted to belong to the caller's tenant before the staff row is written.
   */
  async createStaffRecord(userId: string, dto: StaffImportStaffRecordDto) {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);

    const profile = await this.prisma.profiles.findFirst({
      where: { id: dto.profileId, tenant_id: tenantId },
      select: { tenant_id: true },
    });
    if (!profile) {
      throw new NotFoundException('Profile not found in tenant');
    }

    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
    });
    if (!org) {
      throw new BadRequestException('Tenant has no organization defined');
    }

    // staff_number is minted (high-entropy fallback) + P2002-retried inside
    // the helper when dto.employeeNumber is absent — see misc-staff-record.helper.
    return createStaffRecordRow(
      this.prisma,
      {
        user_id: dto.profileId,
        profile_id: dto.profileId,
        tenant_id: tenantId,
        organization_id: org.id,
        employee_type: 'full_time',
        designation: dto.specialization || 'Staff',
        department: dto.department ?? null,
        date_of_birth: new Date('1990-01-01'),
        gender: 'not_specified',
        phone: '',
        hire_date: dto.hireDate ? new Date(dto.hireDate) : new Date(),
        employment_status: 'active',
        qualifications: dto.qualification ? [dto.qualification] : undefined,
      },
      dto.employeeNumber,
    );
  }

  async assignClassTeacher(
    userId: string,
    dto: StaffImportAssignClassTeacherDto,
  ): Promise<{ id: string } | null> {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);
    const teacher = await this.prisma.staff.findFirst({
      where: { tenant_id: tenantId, user_id: dto.teacherId, deleted_at: null },
      select: { id: true },
    });
    if (!teacher) throw new NotFoundException('Teacher not found in tenant');
    const section = await this.prisma.class_sections.findFirst({
      where: { tenant_id: tenantId, name: dto.className },
      select: { id: true },
    });
    if (!section) return null;
    await this.prisma.class_sections.update({
      where: { id: section.id },
      data: { class_teacher_id: teacher.id },
    });
    return { id: section.id };
  }

  async assignHod(
    userId: string,
    dto: StaffImportAssignHodDto,
  ): Promise<{ id: string } | null> {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);
    const staffRow = await this.prisma.staff.findFirst({
      where: { tenant_id: tenantId, user_id: dto.hodId, deleted_at: null },
      select: { id: true },
    });
    if (!staffRow) throw new NotFoundException('Staff member not found');
    const department = await this.prisma.departments.findFirst({
      where: { tenant_id: tenantId, name: dto.departmentName },
      select: { id: true },
    });
    if (!department) return null;
    // start_date is @db.Date and part of the upsert @@unique key — tenant-LOCAL
    // day, not server-UTC (off-by-one near tenant midnight drifts the dedup key).
    const startDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    // Atomic: a failed assignment upsert must roll back the department HOD
    // pointer, or the prior HOD is displaced with no assignment row.
    const [, assignment] = await this.prisma.$transaction([
      this.prisma.departments.update({
        where: { id: department.id },
        data: { head_of_department_id: staffRow.id },
      }),
      this.prisma.hod_assignments.upsert({
        where: {
          department_id_user_id_start_date: {
            department_id: department.id,
            user_id: dto.hodId,
            start_date: startDate,
          },
        },
        create: {
          tenant_id: tenantId,
          department_id: department.id,
          user_id: dto.hodId,
          start_date: startDate,
        },
        update: {},
        select: { id: true },
      }),
    ]);
    return { id: assignment.id };
  }
}
