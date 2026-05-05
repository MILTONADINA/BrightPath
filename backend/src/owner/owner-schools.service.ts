import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OwnerSchoolsService {
  constructor(private readonly prisma: PrismaService) {}

  async findOrganization(organizationId: string, tenantId?: string) {
    if (tenantId) {
      return this.prisma.organizations.findFirst({
        where: { id: organizationId, tenant_id: tenantId },
      });
    }
    return this.prisma.organizations.findUnique({
      where: { id: organizationId },
    });
  }

  async findOrganizations(tenantId: string) {
    return this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async findOrganizationSchools(organizationId: string) {
    return this.prisma.schools.findMany({
      where: { organization_id: organizationId },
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
  ) {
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
    return this.prisma.schools.update({ where: { id: schoolId }, data });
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

  async getAvailablePrincipals(organizationId: string) {
    return this.prisma.staff.findMany({
      where: {
        organization_id: organizationId,
        designation: { contains: 'principal', mode: 'insensitive' },
        deleted_at: null,
      },
      include: { profiles: { select: { full_name: true, email: true } } },
      take: 100,
    });
  }

  async assignPrincipal(schoolId: string, userId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId },
    });
    if (!staff) throw new NotFoundException('Staff member not found');
    await this.prisma.schools.update({
      where: { id: schoolId, tenant_id: tenantId },
      data: { principal_id: staff.profile_id },
    });
    return { success: true, staffId: staff.id };
  }

  async invitePrincipal(_schoolId: string, email: string, _name: string) {
    return Promise.resolve({ success: true, invited: email });
  }

  async getNetworkStats(tenantId: string) {
    const [schools, students, staff] = await Promise.all([
      this.prisma.schools.count({ where: { tenant_id: tenantId } }),
      this.prisma.students.count({
        where: { tenant_id: tenantId, current_status: 'active' },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, employment_status: 'permanent' },
      }),
    ]);
    return {
      totalSchools: schools,
      totalStudents: students,
      totalStaff: staff,
    };
  }

  async getNetworkSubscription(tenantId: string) {
    return this.prisma.tenant_subscription.findFirst({
      where: { tenant_id: tenantId, status: 'active' },
      include: { plan_catalog: { select: { name: true, display_name: true } } },
    });
  }

  async getInstitutions(tenantId: string) {
    const orgs = await this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      select: { id: true },
      take: 100,
    });
    const orgIds = orgs.map((o) => o.id);
    return this.prisma.tenants.findMany({
      where: {
        id: { not: tenantId },
        organizations: { some: { id: { in: orgIds } } },
      },
      include: { schools: true },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createInstitution(
    data: {
      name: string;
      slug?: string;
      admin_email: string;
      admin_name: string;
      plan_id?: string;
    },
    _parentTenantId: string,
  ) {
    return this.prisma.tenants.create({
      data: {
        name: data.name,
        slug: data.slug ?? data.name.toLowerCase().replace(/\s+/g, '-'),
        type: 'k12',
        country_code: 'KE',
        status: 'active',
      },
    });
  }

  async getOwnerContext(userId: string) {
    const orgUser = await this.prisma.org_users.findFirst({
      where: { user_id: userId },
    });
    if (!orgUser)
      throw new NotFoundException('No organization found for this user');

    const organization = await this.prisma.organizations.findUnique({
      where: { id: orgUser.organization_id },
      select: { id: true, name: true, tenant_id: true },
    });
    if (!organization) throw new NotFoundException('Organization not found');

    const school = await this.prisma.schools.findFirst({
      where: { organization_id: organization.id },
      select: { id: true },
    });

    return {
      organization_id: organization.id,
      organization_name: organization.name,
      tenant_id: organization.tenant_id,
      school_id: school?.id ?? null,
    };
  }
}
