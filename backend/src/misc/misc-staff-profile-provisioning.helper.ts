import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import type { AccountSetupService } from '../auth/account-setup.service';
import { authProvisioningFailure } from '../common/auth-provisioning-error.helper';
import { rollbackProvisionedAuthUser } from '../common/auth-user-rollback.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import { StaffImportProfileDto } from './dto/misc-staff-import.dto';
import { resolveStaffImportTenant } from './misc-staff-import-tenant.helper';
import { APP_ROLES } from '../auth/app-roles';
import { generateStaffNumber } from '../staff/staff-number.util';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';

export async function provisionImportedStaffProfile(
  prisma: PrismaService,
  supabase: SupabaseClient,
  userId: string,
  dto: StaffImportProfileDto,
  setup: Pick<AccountSetupService, 'issueAndSend'>,
) {
  const { tenantId, schoolId } = await resolveStaffImportTenant(prisma, userId);
  const role = dto.role ?? APP_ROLES.TEACHER;
  if (!dto.email) {
    throw new BadRequestException('Email is required to create a profile');
  }

  // A requested school is allowed only when it resolves inside the caller's
  // tenant. Otherwise use the caller's own school. Never pick an unordered
  // tenant organization: multi-school imports must carry an explicit context.
  const requestedOrganizationId = dto.school_id ?? schoolId;
  if (!requestedOrganizationId) {
    throw new BadRequestException('Organization context is required');
  }
  const organization = await prisma.organizations.findFirst({
    where: {
      tenant_id: tenantId,
      id: requestedOrganizationId,
    },
    select: { id: true },
  });
  if (!organization) {
    throw new BadRequestException('Tenant has no organization defined');
  }
  await assertInviterCanGrant(prisma, tenantId, userId, role, organization.id);

  // INV-SEC-030/031: the provider identity is created WITHOUT provider mail
  // (no inviteUserByEmail); the setup link is issued and delivered through the
  // single transactional-mail operation once the profile rows are committed.
  const authResult = await supabase.auth.admin.createUser({
    email: dto.email,
    email_confirm: false,
    user_metadata: { full_name: dto.full_name, tenant_id: tenantId, role },
  });
  if (!authResult || authResult.error !== null || !authResult.data?.user) {
    // INV-SEC-005: the provider's raw error prose must not reach the response
    // body; it is mapped to a stable message and logged (status/code only).
    throw authProvisioningFailure(
      authResult?.error ?? null,
      'imported staff profile',
    );
  }

  const newId = authResult.data.user.id;
  // INV-TIME-001/002: staff.hire_date is @db.Date on the CORRECT model
  // (schema.prisma `model staff`; baseline DDL `"hire_date" DATE NOT NULL`).
  // Writing the server instant (Vercel runs UTC) makes Postgres truncate to the
  // UTC calendar day, so a 01:00 EAT import stamped the PREVIOUS day — and a
  // 23:30 Praia (UTC-1) import the NEXT one — into the row that then drives
  // probation, seniority and leave-accrual windows. Resolve the tenant's own
  // calendar day. The DTO carries no hire-date field, so this is the only
  // value every provisioned staff row can get.
  const hireDay = await resolveTenantLocalDate(prisma, tenantId);
  try {
    const { profile, staff } = await prisma.$transaction(async (tx) => {
      const profile = await tx.profiles.upsert({
        where: { id: newId },
        create: {
          id: newId,
          tenant_id: tenantId,
          school_id: organization.id,
          organization_id: organization.id,
          full_name: dto.full_name,
          email: dto.email,
          phone: dto.phone ?? null,
          gender: dto.gender ?? null,
          status: 'active',
        },
        update: {
          tenant_id: tenantId,
          school_id: organization.id,
          organization_id: organization.id,
          full_name: dto.full_name,
          email: dto.email,
          phone: dto.phone ?? null,
          gender: dto.gender ?? null,
        },
        select: { id: true, tenant_id: true, full_name: true, email: true },
      });
      const [firstName, ...lastName] = dto.full_name.trim().split(/\s+/);
      await tx.public_users.upsert({
        where: { id: newId },
        create: {
          id: newId,
          tenant_id: tenantId,
          email: dto.email!,
          phone: dto.phone ?? null,
          first_name: firstName || 'Staff',
          last_name: lastName.join(' '),
          status: 'active',
        },
        update: {
          tenant_id: tenantId,
          email: dto.email!,
          phone: dto.phone ?? null,
          first_name: firstName || 'Staff',
          last_name: lastName.join(' '),
          status: 'active',
          deleted_at: null,
        },
      });
      const staff = await tx.staff.create({
        data: {
          user_id: newId,
          profile_id: newId,
          tenant_id: tenantId,
          organization_id: organization.id,
          staff_number: generateStaffNumber(),
          employee_type: 'full_time',
          designation: 'Staff',
          date_of_birth: dto.date_of_birth
            ? new Date(dto.date_of_birth)
            : new Date('1990-01-01'),
          gender: dto.gender ?? 'not_specified',
          phone: dto.phone ?? '',
          hire_date: new Date(hireDay),
          employment_status: 'active',
        },
        select: { id: true },
      });
      await tx.user_roles.create({
        data: {
          user_id: newId,
          tenant_id: tenantId,
          organization_id: organization.id,
          role,
        },
      });
      return { profile, staff };
    });
    const delivered = await setup.issueAndSend({
      userId: newId,
      email: dto.email.trim().toLowerCase(),
      role,
      recipientName: dto.full_name,
    });
    return {
      id: profile.id,
      staff_id: staff.id,
      tenant_id: profile.tenant_id ?? tenantId,
      full_name: profile.full_name ?? dto.full_name,
      email: profile.email ?? dto.email,
      role,
      created_at: new Date().toISOString(),
      // Honest delivery state: false while no setup link could be delivered.
      setup_email_sent: delivered === 'SENT',
    };
  } catch {
    try {
      await rollbackProvisionedAuthUser(supabase, newId);
    } catch {
      throw new InternalServerErrorException(
        'Failed to create profile and auth rollback could not be confirmed',
      );
    }
    throw new InternalServerErrorException(
      'Failed to create imported staff profile',
    );
  }
}
