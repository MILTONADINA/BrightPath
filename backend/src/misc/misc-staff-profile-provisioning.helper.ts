import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { rollbackProvisionedAuthUser } from '../common/auth-user-rollback.helper';
import { PrismaService } from '../prisma/prisma.service';
import { StaffImportProfileDto } from './dto/misc-staff-import.dto';
import { resolveStaffImportTenant } from './misc-staff-import-tenant.helper';

export async function provisionImportedStaffProfile(
  prisma: PrismaService,
  supabase: SupabaseClient,
  userId: string,
  dto: StaffImportProfileDto,
) {
  const { tenantId, schoolId } = await resolveStaffImportTenant(prisma, userId);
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

  const authResult = await supabase.auth.admin.inviteUserByEmail(dto.email, {
    data: { full_name: dto.full_name, tenant_id: tenantId, role: 'staff' },
  });
  if (!authResult || authResult.error !== null || !authResult.data?.user) {
    throw new BadRequestException(
      `Failed to provision auth user: ${authResult?.error?.message ?? 'unknown error'}`,
    );
  }

  const newId = authResult.data.user.id;
  try {
    const profile = await prisma.profiles.upsert({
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
    return {
      id: profile.id,
      tenant_id: profile.tenant_id ?? tenantId,
      full_name: profile.full_name ?? dto.full_name,
      email: profile.email ?? dto.email,
      role: 'staff',
      created_at: new Date().toISOString(),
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
