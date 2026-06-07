import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OwnerSchoolsService {
  constructor(private readonly prisma: PrismaService) {}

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

  async getAvailablePrincipals(organizationId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    return this.prisma.staff.findMany({
      where: {
        organization_id: organizationId,
        tenant_id: tenantId,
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

  async invitePrincipal(
    schoolId: string,
    email: string,
    _name: string,
    userId: string,
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // The school must belong to the caller's tenant.
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!school) throw new NotFoundException('School not found');
    // Persist a real pending principal invitation (token + 7-day expiry) instead
    // of the former no-op stub. Email dispatch is handled by the invitations
    // worker when SMTP is configured.
    const invitation = await this.prisma.user_invitations.create({
      data: {
        tenant_id: tenantId,
        email,
        role: 'principal',
        invited_by: userId || null,
        token: randomUUID(),
        status: 'pending',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    return { success: true, invited: email, invitationId: invitation.id };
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
