import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { STAFF_CREATE_AUTHORIZING_ROLES } from '../onboarding/inviter-authorizing-roles';
import { resolveGrantStaffProvisioning } from './staff-grant-provisioning.helper';

interface StaffProvisioningContext {
  tenantId: string;
  organizationId: string;
}

/**
 * Resolve the tenant + organization used by staff provisioning without ever
 * choosing an unordered "first organization" from a multi-org tenant.
 *
 * An explicit organization must belong to the authenticated tenant. When it is
 * omitted, bind to the creator's canonical profile organization (legacy
 * school_id fallback only during the expand/contract window) and fail closed
 * if the creator cannot supply that context.
 */
export async function resolveStaffProvisioningContext(
  prisma: PrismaService,
  creatorId: string,
  tenantId: string | undefined,
  requestedOrganizationId: string | undefined,
  authorizingRoles: readonly string[] = STAFF_CREATE_AUTHORIZING_ROLES,
): Promise<StaffProvisioningContext> {
  let resolvedTenantId = tenantId;
  let profile: {
    tenant_id: string | null;
    organization_id: string | null;
    school_id: string | null;
  } | null = null;

  if (!resolvedTenantId || !requestedOrganizationId) {
    if (!creatorId) {
      throw new ForbiddenException(
        'Cannot resolve the creator organization context',
      );
    }
    profile = await prisma.profiles.findUnique({
      where: { id: creatorId },
      select: {
        tenant_id: true,
        organization_id: true,
        school_id: true,
      },
    });
    if (!profile) {
      if (!resolvedTenantId) {
        throw new BadRequestException('Tenant ID is required to create staff');
      }
      throw new NotFoundException('Creator profile not found');
    }
    if (resolvedTenantId && profile.tenant_id !== resolvedTenantId) {
      throw new NotFoundException('Creator profile not found in tenant');
    }
    resolvedTenantId = resolvedTenantId ?? profile.tenant_id ?? undefined;
  }

  if (!resolvedTenantId) {
    throw new BadRequestException('Tenant ID is required to create staff');
  }

  const organizationId =
    requestedOrganizationId ??
    profile?.organization_id ??
    profile?.school_id ??
    undefined;
  if (!organizationId) {
    throw new NotFoundException('Creator has no organization defined');
  }

  // D17-HIRE-001: staff are recorded at an active school of the tenant only.
  const organization = await prisma.organizations.findFirst({
    where: {
      id: organizationId,
      tenant_id: resolvedTenantId,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
    select: { id: true },
  });
  if (!organization) {
    throw new NotFoundException('Organization not found in tenant');
  }

  // INV-TENANCY-002: belonging to the tenant is NOT enough. The creator's
  // capability to provision staff (and to grant that staff member's role) comes
  // from a `user_roles` row that names ONE school; a school-A admin must not
  // create a school-B staff member — the write would mint a school-B role row
  // in a school the caller holds no row for. A tenant-wide creator
  // (organization_id IS NULL) is unaffected.
  assertScopeCoversOrganization(
    await resolveActorCapabilityOrganizationScope(
      prisma,
      resolvedTenantId,
      creatorId,
      authorizingRoles,
    ),
    organization.id,
    'that school',
  );

  return { tenantId: resolvedTenantId, organizationId: organization.id };
}

/**
 * SEC-F5: the staff-role ceiling, evaluated over only the rows that can admit
 * a staff-creation route (ADMIN, or OWNER on invite-principal). An unrelated
 * TEACHER/PARENT row in the target school never donates grant authority.
 */
export function assertStaffCreatorCanGrant(
  prisma: PrismaService,
  tenantId: string,
  creatorId: string,
  role: string,
  organizationId: string,
  authorizingRoles: readonly string[] = STAFF_CREATE_AUTHORIZING_ROLES,
): Promise<void> {
  return assertInviterCanGrant(
    prisma,
    tenantId,
    creatorId,
    role,
    organizationId,
    authorizingRoles,
  );
}

/**
 * SEC-F5-REV: context + ceiling for one staff-creation route. `authorizingRoles`
 * is that route's exact @Roles set (POST /staff and bulk import: ADMIN;
 * invite-principal: OWNER); an ADMIN row never authorizes the OWNER route's
 * grant and vice versa.
 */
export async function resolveAuthorizedStaffProvisioning(
  prisma: PrismaService,
  input: {
    creatorId: string;
    tenantId: string | undefined;
    dto: { organizationId?: string; role: string };
    authorizingRoles?: readonly string[];
    grantedSchool?: string;
  },
): Promise<StaffProvisioningContext> {
  if (input.grantedSchool !== undefined) {
    return resolveGrantStaffProvisioning(prisma, {
      tenantId: input.tenantId,
      grantedSchool: input.grantedSchool,
      dto: input.dto,
    });
  }
  const roles = input.authorizingRoles ?? STAFF_CREATE_AUTHORIZING_ROLES;
  const context = await resolveStaffProvisioningContext(
    prisma,
    input.creatorId,
    input.tenantId,
    input.dto.organizationId,
    roles,
  );
  await assertStaffCreatorCanGrant(
    prisma,
    context.tenantId,
    input.creatorId,
    input.dto.role,
    context.organizationId,
    roles,
  );
  return context;
}
