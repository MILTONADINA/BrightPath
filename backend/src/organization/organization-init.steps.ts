import { Prisma } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';
import { InitializeOrgDto, SetupType } from './dto/initialize-org.dto';
import { mergeJsonbColumn } from '../common/jsonb-merge.util';
import { declareProfileTenantBinding } from '../common/profile-tenant-binding.helper';
import { recordFoundingClassification } from './organization-institution-founding.helper';
import { ensureAcceptedInviteeMirror } from '../identity/identity-invitation-accept-user-mirror.helper';

export interface PostRpcParams {
  userId: string;
  tenantId: string;
  organizationId: string;
  countryCode: string;
  currencyCode: string;
  timezone: string;
  fullName: string;
  userEmail: string;
  dto: InitializeOrgDto;
  /** True only in the transaction that made the school. */
  createdNow?: boolean;
}

/**
 * The post-RPC organization-configuration writes, run inside ONE transaction by
 * OrganizationInitService.initializeOrganization (audit F-005). Every step is
 * idempotent (update / upsert / findFirst-then-create) so a resumed signup
 * repairs half-configured state instead of duplicating it. Extracted to keep
 * the service under the backend god-file limit.
 */
export async function applyPostRpcConfiguration(
  tx: Prisma.TransactionClient,
  {
    userId,
    tenantId,
    organizationId,
    countryCode,
    currencyCode,
    timezone,
    fullName,
    userEmail,
    dto,
    createdNow,
  }: PostRpcParams,
): Promise<void> {
  await tx.tenants.update({
    where: { id: tenantId },
    // The signup RPC allocates the globally-unique final slug in the same
    // transaction that creates the tenant. Never replace it post-commit with
    // the caller's deterministic preview slug: a collision here would strand
    // an otherwise-created tenant and make every retry fail.
    data: {
      name: dto.orgName,
      country_code: countryCode,
      country_preset_id: countryCode,
      currency: currencyCode,
      timezone,
    },
  });

  const organization = await tx.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
  });

  if (!organization) {
    throw new NotFoundException('Root organization not found in tenant');
  }

  // Feature 30 FR-075: the founder is the actor of every later write, and
  // audit_logs.user_id references public.users. Idempotent on a resume.
  await ensureAcceptedInviteeMirror(tx, userId, tenantId);

  await tx.organizations.update({
    where: { id: organization.id },
    data: {
      name: dto.orgName,
      address: dto.address,
      city: dto.city,
      postal_code: dto.postalCode,
      phone: dto.phone,
      email: dto.email,
      website: dto.website,
      principal_name: dto.principalName,
      established_year: dto.establishedYear,
    },
  });

  // R75: merge the four onboarding keys atomically instead of the previous
  // read-modify-write (read settings -> spread in JS -> write the whole
  // column). This step is deliberately resumable, so a re-run could race a
  // concurrent setSchoolActive/updateSchoolBasic — both of which merge
  // logo_url/motto/preferences/suspension into this SAME column — and the
  // stale spread silently reverted their keys. Same tx, so it commits or
  // rolls back with the scalar update above.
  await mergeJsonbColumn(tx, {
    table: 'organizations',
    column: 'settings',
    id: organization.id,
    tenantId,
    patch: {
      curriculum: dto.curriculum,
      boarding_type: dto.boardingType,
      gender: dto.gender,
      capacity: dto.capacity,
    },
  });

  await declareProfileTenantBinding(tx, 'tenant_onboarding');
  await tx.profiles.upsert({
    where: { id: userId },
    create: {
      id: userId,
      tenant_id: tenantId,
      // Dual-write Q-3 transition. school_id is the legacy column name;
      // organization_id is the canonical going-forward column.
      school_id: organizationId,
      organization_id: organizationId,
      full_name: fullName,
      email: userEmail,
    },
    update: {
      tenant_id: tenantId,
      school_id: organizationId,
      organization_id: organizationId,
      full_name: fullName,
      email: userEmail,
    },
  });

  const role = dto.setupType === SetupType.GROUP ? 'owner' : 'school_admin';
  const userRole = await tx.user_roles.findFirst({
    where: { user_id: userId, tenant_id: tenantId, role },
  });
  if (!userRole) {
    await tx.user_roles.create({
      data: { user_id: userId, tenant_id: tenantId, role },
    });
  }

  // Feature 62 IS-AC8: a standalone school made now gets classification 1.
  if (createdNow && dto.setupType !== SetupType.GROUP) {
    await recordFoundingClassification(tx, {
      tenantId,
      organizationId,
      userId,
      schoolType: dto.schoolType ?? 'secondary',
    });
  }
}
