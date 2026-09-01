import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { APP_ROLES } from '../auth/app-roles';
import { StaffService } from '../staff/staff.service';
import { assignSchoolPrincipal } from './owner-principal-assign.helper';

@Injectable()
export class OwnerSchoolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly staffService: StaffService,
  ) {}

  async findOrganization(organizationId: string, tenantId: string) {
    // Tenant scope is mandatory: the service-role/BYPASSRLS Prisma path has no
    // RLS backstop, so an unscoped lookup would leak any tenant's organization.
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const org = await this.prisma.organizations.findFirst({
      where: { id: organizationId, tenant_id: tenantId },
    });
    if (!org) throw new NotFoundException('Organization not found');
    return org;
  }

  async findOrganizations(tenantId: string) {
    return this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async findOrganizationSchools(organizationId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    return this.prisma.schools.findMany({
      where: { organization_id: organizationId, tenant_id: tenantId },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async findSchoolsDirectory(tenantId: string, search?: string) {
    return this.prisma.schools.findMany({
      where: {
        tenant_id: tenantId,
        name: search ? { contains: search, mode: 'insensitive' } : undefined,
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
  async findSchoolById(schoolId: string, tenantId: string) {
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
    });
    if (!school) throw new NotFoundException('School not found');
    return school;
  }
  async createSchool(
    organizationId: string,
    tenantId: string,
    data: {
      name: string;
      address?: string;
      phone?: string;
      email?: string;
      type?: string;
    },
    actorUserId: string,
  ) {
    // Verify the path-param organization against actor scope before this
    // BYPASSRLS write can anchor a school beneath it.
    await assertOrganizationInTenant(
      this.prisma,
      tenantId,
      organizationId,
      actorUserId,
      ['owner'],
    );
    return this.prisma.schools.create({
      data: {
        name: data.name,
        address: data.address,
        phone: data.phone,
        email: data.email,
        type: data.type ?? 'k12',
        organization_id: organizationId,
        tenant_id: tenantId,
        is_active: true,
      },
    });
  }

  async updateSchool(
    schoolId: string,
    data: {
      name?: string;
      address?: string;
      phone?: string;
      email?: string;
      type?: string;
      is_active?: boolean;
    },
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
    });
    if (!school) throw new NotFoundException('School not found');
    return this.prisma.schools.update({
      where: { id: schoolId, tenant_id: tenantId },
      data,
    });
  }

  async deleteSchool(schoolId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
    });
    if (!school) throw new NotFoundException('School not found');
    return this.prisma.schools.deleteMany({
      where: { id: schoolId, tenant_id: tenantId },
    });
  }

  async getAvailablePrincipals(organizationId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // PII clamp: project only the identity fields the principal picker renders,
    // mirroring StaffByUserService. The bare `include` previously returned every
    // staff scalar (salary / bank_account_number / national_id / tax_pin / nssf
    // / nhif / date_of_birth) to the owner client.
    const rows = await this.prisma.staff.findMany({
      where: {
        organization_id: organizationId,
        tenant_id: tenantId,
        designation: { contains: 'principal', mode: 'insensitive' },
        deleted_at: null,
      },
      select: {
        id: true,
        user_id: true,
        staff_number: true,
        designation: true,
        profiles: { select: { full_name: true, email: true, tenant_id: true } },
      },
      take: 100,
    });
    // Prisma runs as service_role and relation joins do not inherit the
    // staff tenant predicate. Keep a malformed cross-tenant profile from
    // crossing the owner boundary, while preserving the public picker shape.
    return rows.map((row) => ({
      ...row,
      profiles:
        row.profiles?.tenant_id === tenantId
          ? (({ tenant_id: _tenantId, ...profile }) => profile)(row.profiles)
          : null,
    }));
  }

  // Eligibility (active employment + the school's own organization + a principal
  // designation) and the role grant run with the assignment in ONE transaction —
  // see owner-principal-assign.helper.ts. Without them this recorded arbitrary
  // same-tenant staff as principal, with no principal role: an inert principal.
  async assignPrincipal(schoolId: string, userId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    return assignSchoolPrincipal(this.prisma, schoolId, userId, tenantId);
  }

  async invitePrincipal(
    schoolId: string,
    email: string,
    name: string,
    userId: string,
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    });
    if (!school) throw new NotFoundException('School not found');
    if (!school.organization_id) {
      throw new NotFoundException('School has no organization defined');
    }

    // Canonical provisioning sends the invite and atomically creates staff + role.
    const staff = await this.staffService.create(
      {
        fullName: name,
        email,
        hireDate: new Date().toISOString(),
        designation: 'Principal',
        role: APP_ROLES.PRINCIPAL,
        organizationId: school.organization_id,
      },
      userId,
      tenantId,
    );

    return {
      success: true,
      invited: email,
      staffId: staff.id,
    };
  }
}
