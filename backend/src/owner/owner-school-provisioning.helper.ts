import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { APP_ROLES } from '../auth/app-roles';
import { StaffService } from '../staff/staff.service';
import { DomainException, ErrorCode } from '../common/errors';
import { renameSchoolVersionedTx } from '../organization/organization-school-name.helper';

export interface OwnerSchoolInput {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  type?: string;
  level?: string;
  city?: string;
  country?: string;
}

export interface OwnerSchoolUpdateInput {
  name?: string;
  base_version?: number;
  intent_id?: string;
  address?: string;
  phone?: string;
  email?: string;
  type?: string;
  is_active?: boolean;
}

const SCHOOL_OPERATION_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{15,199}$/;

/** A high-entropy, bounded key is mandatory for a topology-changing create. */
export function requireSchoolOperationKey(value: unknown): string {
  if (typeof value !== 'string' || !SCHOOL_OPERATION_KEY.test(value.trim())) {
    throw new BadRequestException(
      'A valid Idempotency-Key of 16 to 200 safe characters is required',
    );
  }
  return value.trim();
}

function digestUuid(namespace: string, input: unknown): string {
  const hex = idempotencyFingerprint(namespace, input).slice(0, 32).split('');
  // RFC 4122 variant with a version-5-shaped deterministic identifier. The
  // namespace is BrightPath-specific; this is identity derivation, not UUIDv5.
  hex[12] = '5';
  hex[16] = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const joined = hex.join('');
  return `${joined.slice(0, 8)}-${joined.slice(8, 12)}-${joined.slice(12, 16)}-${joined.slice(16, 20)}-${joined.slice(20)}`;
}

export function schoolProvisioningIds(
  tenantId: string,
  parentOrganizationId: string,
  operationKey: string,
): { organizationId: string; schoolId: string } {
  const identity = { tenantId, parentOrganizationId, operationKey };
  return {
    organizationId: digestUuid('brightpath-school-leaf-v1', identity),
    schoolId: digestUuid('brightpath-school-profile-v1', identity),
  };
}

function isUniqueConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

function sameOptional(left: unknown, right: string | undefined): boolean {
  return (left ?? null) === (right ?? null);
}

function matchesSchoolProvisioningRequest(
  existing: {
    name: string;
    address: string | null;
    phone: string | null;
    email: string | null;
    type: string | null;
    level: string | null;
    city: string | null;
    country: string | null;
  },
  data: OwnerSchoolInput,
): boolean {
  return (
    existing.name === data.name &&
    sameOptional(existing.address, data.address) &&
    sameOptional(existing.phone, data.phone) &&
    sameOptional(existing.email, data.email) &&
    existing.type === (data.type ?? 'k12') &&
    sameOptional(existing.level, data.level) &&
    sameOptional(existing.city, data.city) &&
    sameOptional(existing.country, data.country)
  );
}

async function loadExactProvisionedSchool(
  prisma: PrismaService,
  tenantId: string,
  parentOrganizationId: string,
  ids: { organizationId: string; schoolId: string },
) {
  return prisma.schools.findFirst({
    where: {
      id: ids.schoolId,
      tenant_id: tenantId,
      organization_id: ids.organizationId,
      organizations: {
        is: {
          id: ids.organizationId,
          tenant_id: tenantId,
          parent_organization_id: parentOrganizationId,
          type: 'school',
        },
      },
    },
  });
}

export async function createOwnerSchool(
  prisma: PrismaService,
  organizationId: string,
  tenantId: string,
  data: OwnerSchoolInput,
  actorUserId: string,
  rawOperationKey: string,
) {
  const operationKey = requireSchoolOperationKey(rawOperationKey);
  await assertOrganizationInTenant(
    prisma,
    tenantId,
    organizationId,
    actorUserId,
    ['owner'],
  );
  if (data.country) {
    const country = await prisma.country_presets.findUnique({
      where: { id: data.country },
      select: { id: true },
    });
    if (!country) throw new NotFoundException('Country preset not found');
  }
  const ids = schoolProvisioningIds(tenantId, organizationId, operationKey);
  try {
    return await prisma.$transaction(async (tx) => {
      const parent = await tx.organizations.findFirst({
        where: {
          id: organizationId,
          tenant_id: tenantId,
          type: 'group',
          parent_organization_id: null,
          is_active: true,
        },
        select: { id: true, type: true, parent_organization_id: true },
      });
      if (!parent) {
        throw new BadRequestException(
          'Schools can only be created beneath an active group root organization',
        );
      }

      const leaf = await tx.organizations.create({
        data: {
          id: ids.organizationId,
          tenant_id: tenantId,
          parent_organization_id: parent.id,
          name: data.name,
          type: 'school',
          is_active: true,
        },
        select: { id: true },
      });
      return tx.schools.create({
        data: {
          id: ids.schoolId,
          name: data.name,
          address: data.address,
          phone: data.phone,
          email: data.email,
          type: data.type ?? 'k12',
          level: data.level,
          city: data.city,
          country: data.country,
          organization_id: leaf.id,
          tenant_id: tenantId,
          is_active: true,
        },
      });
    });
  } catch (error: unknown) {
    if (!isUniqueConflict(error)) throw error;
    const existing = await loadExactProvisionedSchool(
      prisma,
      tenantId,
      organizationId,
      ids,
    );
    if (existing && matchesSchoolProvisioningRequest(existing, data)) {
      return existing;
    }
    throw new ConflictException(
      'This school operation identity is already bound to different data',
    );
  }
}

export async function findOwnerSchoolProvisioning(
  prisma: PrismaService,
  organizationId: string,
  tenantId: string,
  actorUserId: string,
  rawOperationKey: string,
  data: OwnerSchoolInput,
) {
  const operationKey = requireSchoolOperationKey(rawOperationKey);
  await assertOrganizationInTenant(
    prisma,
    tenantId,
    organizationId,
    actorUserId,
    ['owner'],
  );
  const ids = schoolProvisioningIds(tenantId, organizationId, operationKey);
  const school = await loadExactProvisionedSchool(
    prisma,
    tenantId,
    organizationId,
    ids,
  );
  if (!school) return { status: 'not_found' as const };
  if (!matchesSchoolProvisioningRequest(school, data)) {
    throw new ConflictException(
      'This school operation identity is bound to different request content',
    );
  }
  return { status: 'completed' as const, school_id: school.id };
}

async function loadSchoolLeaf(
  tx: Prisma.TransactionClient,
  schoolId: string,
  tenantId: string,
): Promise<{ id: string; organization_id: string }> {
  const school = await tx.schools.findFirst({
    where: { id: schoolId, tenant_id: tenantId },
    select: { id: true, organization_id: true },
  });
  if (!school) throw new NotFoundException('School not found');
  if (!school.organization_id) {
    throw new BadRequestException('School has no authorization scope');
  }
  const leaf = await tx.organizations.findFirst({
    where: {
      id: school.organization_id,
      tenant_id: tenantId,
      type: { not: 'group' },
    },
    select: { id: true },
  });
  if (!leaf) throw new BadRequestException('School scope is not a valid leaf');
  return { id: school.id, organization_id: leaf.id };
}

export function updateOwnerSchool(
  prisma: PrismaService,
  schoolId: string,
  tenantId: string,
  data: OwnerSchoolUpdateInput,
) {
  const { name, base_version, intent_id, ...columns } = data;
  return prisma.$transaction(async (tx) => {
    const school = await loadSchoolLeaf(tx, schoolId, tenantId);
    if (name !== undefined) {
      // FR-016: a name is never overwritten in place. It appends a versioned
      // display-name row in this same transaction (compare-and-set on base).
      if (
        typeof base_version !== 'number' ||
        !Number.isInteger(base_version) ||
        typeof intent_id !== 'string'
      ) {
        throw new DomainException(
          ErrorCode.SCHOOL_NAME_BASE_VERSION_REQUIRED,
          'Renaming a school requires base_version and intent_id',
        );
      }
      const renamed = await renameSchoolVersionedTx(tx, {
        tenantId,
        organizationId: school.organization_id,
        baseVersion: base_version,
        displayName: name,
        intentId: intent_id,
        actorId: null,
      });
      if (!renamed) throw new NotFoundException('School not found');
    }
    const organizationData: Prisma.organizationsUpdateManyMutationInput = {};
    if (columns.is_active !== undefined)
      organizationData.is_active = columns.is_active;
    if (Object.keys(organizationData).length > 0) {
      const scopeUpdate = await tx.organizations.updateMany({
        where: { id: school.organization_id, tenant_id: tenantId },
        data: organizationData,
      });
      if (scopeUpdate.count !== 1) {
        throw new InternalServerErrorException(
          'School scope changed during update',
        );
      }
    }
    return tx.schools.update({
      where: { id: school.id, tenant_id: tenantId },
      data: {
        ...columns,
        ...(columns.is_active === true ? { archived_at: null } : {}),
      },
    });
  });
}

export function archiveOwnerSchool(
  prisma: PrismaService,
  schoolId: string,
  tenantId: string,
) {
  return prisma.$transaction(async (tx) => {
    const school = await loadSchoolLeaf(tx, schoolId, tenantId);
    const archivedAt = new Date();
    const profile = await tx.schools.updateMany({
      where: { id: school.id, tenant_id: tenantId },
      data: { is_active: false, archived_at: archivedAt },
    });
    const scope = await tx.organizations.updateMany({
      where: { id: school.organization_id, tenant_id: tenantId },
      data: { is_active: false },
    });
    if (profile.count !== 1 || scope.count !== 1) {
      throw new InternalServerErrorException(
        'School archive did not update its complete scope pair',
      );
    }
    return { count: 1 };
  });
}

export async function inviteOwnerSchoolPrincipal(
  prisma: PrismaService,
  staffService: StaffService,
  schoolId: string,
  email: string,
  name: string,
  userId: string,
  tenantId: string,
) {
  const school = await prisma.schools.findFirst({
    where: { id: schoolId, tenant_id: tenantId },
    select: { id: true, organization_id: true },
  });
  if (!school) throw new NotFoundException('School not found');
  if (!school.organization_id) {
    throw new NotFoundException('School has no organization defined');
  }

  // Staff provisioning owns the durable reservation, Auth invitation, tenant
  // role, profile and staff transaction. Its default operation identity is
  // stable for this owner + normalized email, so a retry cannot send twice.
  const staff = await staffService.create(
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
  if (!staff.user_id) {
    throw new InternalServerErrorException(
      'Principal provisioning returned no user identity',
    );
  }

  const assignment = await prisma.schools.updateMany({
    where: {
      id: school.id,
      tenant_id: tenantId,
      organization_id: school.organization_id,
    },
    data: { principal_id: staff.user_id },
  });
  if (assignment.count !== 1) {
    throw new InternalServerErrorException(
      'Principal was provisioned but the school assignment needs recovery',
    );
  }

  const provisioningStatus =
    'provisioning_status' in staff &&
    staff.provisioning_status === 'pending_reconciliation'
      ? 'pending_reconciliation'
      : 'completed';
  return {
    success: provisioningStatus === 'completed',
    schoolId: school.id,
    principalId: staff.user_id,
    staffId: staff.id,
    invitationStatus: provisioningStatus,
    ...('reconciliation_id' in staff && staff.reconciliation_id
      ? { reconciliationId: staff.reconciliation_id }
      : {}),
  };
}
