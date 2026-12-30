import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  requiredOrganizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { classSectionOrganizationWhere } from '../timetable/timetable-organization-scope.helper';
import { organizationOrLegacySchoolWhere } from './misc-staff-import-scope.helper';
import { resolveStaffImportTenant } from './misc-staff-import-tenant.helper';

export interface StaffImportContext {
  user: { id: string; email: string };
  profile: { tenant_id: string; school_id: string | null };
}

/**
 * Read-side of the staff-import flow: user context + reference data (departments,
 * classes) + duplicate checks. Tenant is always resolved from req.user.sub.
 */
@Injectable()
export class MiscStaffImportReadService {
  constructor(private readonly prisma: PrismaService) {}

  async getContext(userId: string, email: string): Promise<StaffImportContext> {
    const { tenantId, schoolId } = await resolveStaffImportTenant(
      this.prisma,
      userId,
    );
    return {
      user: { id: userId, email },
      profile: { tenant_id: tenantId, school_id: schoolId },
    };
  }

  async getDepartments(
    userId: string,
    scope: ActorOrganizationScope,
  ): Promise<{ name: string }[]> {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);
    return this.prisma.departments.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        AND: [organizationOrLegacySchoolWhere(scope)],
      },
      select: { name: true },
      orderBy: { name: 'asc' },
      take: 500,
    });
  }

  async getClasses(
    userId: string,
    scope: ActorOrganizationScope,
  ): Promise<{ name: string; program: { name: string } | null }[]> {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);
    const rows = await this.prisma.class_sections.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...classSectionOrganizationWhere(scope),
      },
      select: { name: true, programs: { select: { program_name: true } } },
      orderBy: { name: 'asc' },
      take: 500,
    });
    return rows.map((r) => ({
      name: r.name,
      program: r.programs ? { name: r.programs.program_name } : null,
    }));
  }

  async checkEmail(
    userId: string,
    scope: ActorOrganizationScope,
    email: string,
  ): Promise<{ id: string } | null> {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);
    const row = await this.prisma.profiles.findFirst({
      where: {
        tenant_id: tenantId,
        email,
        AND: [organizationOrLegacySchoolWhere(scope)],
      },
      select: { id: true },
    });
    return row ? { id: row.id } : null;
  }

  async checkEmployeeNumber(
    userId: string,
    scope: ActorOrganizationScope,
    employeeNumber: string,
  ): Promise<{ id: string } | null> {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);
    const row = await this.prisma.staff.findFirst({
      where: {
        tenant_id: tenantId,
        staff_number: employeeNumber,
        deleted_at: null,
        AND: [requiredOrganizationRecordScopeWhere(scope)],
      },
      select: { id: true },
    });
    return row ? { id: row.id } : null;
  }

  /**
   * Imported staff who have a profile but have not yet activated their auth
   * account (invited, never signed in / confirmed). These are the candidates
   * for the bulk re-invite flow on the onboarding Roles & Invites step. Tenant
   * is resolved from the caller's JWT — no tenant id is ever read from the
   * client.
   */
  async getImportedStaffWithoutAuth(
    userId: string,
    scope: ActorOrganizationScope,
  ): Promise<
    {
      id: string;
      full_name: string;
      email: string;
      phone: string | null;
      role: string;
      created_at: string;
    }[]
  > {
    const { tenantId } = await resolveStaffImportTenant(this.prisma, userId);
    const rows = await this.prisma.profiles.findMany({
      where: {
        tenant_id: tenantId,
        email: { not: null },
        AND: [organizationOrLegacySchoolWhere(scope)],
        staff: {
          some: {
            tenant_id: tenantId,
            deleted_at: null,
            AND: [requiredOrganizationRecordScopeWhere(scope)],
          },
        },
        users: { confirmed_at: null, last_sign_in_at: null },
      },
      select: {
        id: true,
        full_name: true,
        email: true,
        phone: true,
        created_at: true,
      },
      orderBy: { created_at: 'desc' },
      take: 200,
    });
    return rows.map((r) => ({
      id: r.id,
      full_name: r.full_name ?? '',
      email: r.email ?? '',
      phone: r.phone ?? null,
      role: 'staff',
      created_at: (r.created_at ?? new Date()).toISOString(),
    }));
  }
}
