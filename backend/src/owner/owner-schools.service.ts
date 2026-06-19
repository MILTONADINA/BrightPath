import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OnboardingService } from '../onboarding/onboarding.service';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';

@Injectable()
export class OwnerSchoolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly onboarding: OnboardingService,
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
  ) {
    // organization_id comes from a path param; verify it belongs to the caller's
    // tenant before the BYPASSRLS write so a tenant-A owner cannot anchor a school
    // under a tenant-B organization. No-op when null/undefined.
    await assertOrganizationInTenant(this.prisma, tenantId, organizationId);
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
    // PII clamp: project only the identity fields the principal picker renders,
    // mirroring StaffByUserService. The bare `include` previously returned every
    // staff scalar (salary / bank_account_number / national_id / tax_pin / nssf
    // / nhif / date_of_birth) to the owner client.
    return this.prisma.staff.findMany({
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
        profiles: { select: { full_name: true, email: true } },
      },
      take: 100,
    });
  }

  async assignPrincipal(schoolId: string, userId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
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
    name: string,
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

    // Delegate to the canonical invite path: writes to user_invitations_v2
    // (the table the /accept-invitation flow consumes) AND actually sends the
    // invitation email via the (fail-closed) EmailService. The former write to
    // the orphaned user_invitations table was never emailed or acceptable.
    const result = await this.onboarding.createInvitation(tenantId, userId, {
      email,
      role: 'principal',
      display_name: name || undefined,
      channel: 'email',
    });

    return {
      success: true,
      invited: email,
      invitationId: result.invitation_id,
      invitationUrl: result.invitation_url,
      notificationSent: result.notification_sent,
      notificationError: result.notification_error,
    };
  }
}
