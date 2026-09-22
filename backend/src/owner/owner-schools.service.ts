import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StaffService } from '../staff/staff.service';
import { assignSchoolPrincipal } from './owner-principal-assign.helper';
import { getAvailablePrincipals as getAvailablePrincipalsInScope } from './owner-school-directory.helper';
import {
  archiveOwnerSchool,
  createOwnerSchool,
  findOwnerSchoolProvisioning,
  inviteOwnerSchoolPrincipal,
  type OwnerSchoolInput,
  type OwnerSchoolUpdateInput,
  updateOwnerSchool,
} from './owner-school-provisioning.helper';
import { ownerSchoolScopeWhere } from './owner-school-scope.helper';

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
      where: { tenant_id: tenantId, parent_organization_id: null },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async findOrganizationSchools(organizationId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const where = await ownerSchoolScopeWhere(
      this.prisma,
      organizationId,
      tenantId,
    );
    return this.prisma.schools.findMany({
      where,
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
    data: OwnerSchoolInput,
    actorUserId: string,
    operationKey: string,
  ) {
    return createOwnerSchool(
      this.prisma,
      organizationId,
      tenantId,
      data,
      actorUserId,
      operationKey,
    );
  }

  findSchoolProvisioning(
    organizationId: string,
    tenantId: string,
    actorUserId: string,
    operationKey: string,
    data: OwnerSchoolInput,
  ) {
    return findOwnerSchoolProvisioning(
      this.prisma,
      organizationId,
      tenantId,
      actorUserId,
      operationKey,
      data,
    );
  }

  async updateSchool(
    schoolId: string,
    data: OwnerSchoolUpdateInput,
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    return updateOwnerSchool(this.prisma, schoolId, tenantId, data);
  }

  async deleteSchool(schoolId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    return archiveOwnerSchool(this.prisma, schoolId, tenantId);
  }

  async getAvailablePrincipals(organizationId: string, tenantId: string) {
    return getAvailablePrincipalsInScope(this.prisma, organizationId, tenantId);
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
    return inviteOwnerSchoolPrincipal(
      this.prisma,
      this.staffService,
      schoolId,
      email,
      name,
      userId,
      tenantId,
    );
  }
}
