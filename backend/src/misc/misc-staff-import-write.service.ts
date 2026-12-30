import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { resolveStaffRecordTarget } from './misc-staff-import-scope.helper';
import { createStaffRecordRow } from './misc-staff-record.helper';
import { resolveStaffImportTenant } from './misc-staff-import-tenant.helper';
import { provisionImportedStaffProfile } from './misc-staff-profile-provisioning.helper';
import {
  StaffImportAssignClassTeacherDto,
  StaffImportAssignHodDto,
  StaffImportProfileDto,
  StaffImportStaffRecordDto,
} from './dto/misc-staff-import.dto';
import {
  assignExactClassTeacher,
  replaceDepartmentHod,
} from './misc-staff-assignment-write.helper';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';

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
    return provisionImportedStaffProfile(
      this.prisma,
      this.supabase,
      userId,
      dto,
    );
  }

  /**
   * Create the staff (HR) record for an already-provisioned import profile.
   * The staff row's user_id/profile_id are stamped from the pre-created
   * profileId (the imported person), NOT the importing admin. The profile is
   * asserted to belong to the caller's tenant and school scope, and to hold an
   * active staff membership there, before the staff row is written.
   */
  async createStaffRecord(
    userId: string,
    scope: ActorOrganizationScope,
    dto: StaffImportStaffRecordDto,
  ) {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);
    const hireDate = dto.hireDate
      ? await resolveTenantCalendarDateInput(
          this.prisma,
          tenantId,
          dto.hireDate,
        )
      : new Date(
          `${await resolveTenantLocalDate(this.prisma, tenantId)}T00:00:00.000Z`,
        );

    // SEC-010: tenant + school scope + an active staff membership in that school.
    const target = await resolveStaffRecordTarget(
      this.prisma,
      tenantId,
      scope,
      dto.profileId,
    );
    if (!target.organizationId) {
      throw new BadRequestException(
        'Staff profile has no organization defined',
      );
    }
    const org = await this.prisma.organizations.findFirst({
      where: {
        tenant_id: tenantId,
        id: target.organizationId,
      },
      select: { id: true },
    });
    if (!org) {
      throw new BadRequestException('Tenant has no organization defined');
    }

    if (target.staffId) {
      return this.prisma.staff.update({
        where: {
          id: target.staffId,
          tenant_id: tenantId,
          organization_id: org.id,
        },
        data: {
          ...(dto.employeeNumber ? { staff_number: dto.employeeNumber } : {}),
          ...(dto.specialization ? { designation: dto.specialization } : {}),
          ...(dto.department !== undefined
            ? { department: dto.department }
            : {}),
          ...(dto.hireDate ? { hire_date: hireDate } : {}),
          ...(dto.qualification ? { qualifications: [dto.qualification] } : {}),
          updated_at: new Date(),
        },
        select: { id: true, user_id: true, profile_id: true },
      });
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
        // StaffImportStaffRecordDto carries no date of birth; the profile step
        // (createProfile) takes it. Unknown is stored as null (INV-TRUTH-040).
        date_of_birth: null,
        gender: 'not_specified',
        phone: '',
        hire_date: hireDate,
        employment_status: 'active',
        qualifications: dto.qualification ? [dto.qualification] : undefined,
      },
      dto.employeeNumber,
    );
  }

  async assignClassTeacher(
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: StaffImportAssignClassTeacherDto,
    actorId: string,
  ): Promise<{ id: string }> {
    return assignExactClassTeacher(this.prisma, tenantId, scope, dto, actorId);
  }

  async assignHod(
    userId: string,
    scope: ActorOrganizationScope,
    dto: StaffImportAssignHodDto,
  ): Promise<{ id: string } | null> {
    return replaceDepartmentHod(this.prisma, userId, scope, dto);
  }
}
