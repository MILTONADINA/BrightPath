import type { Prisma } from '@prisma/client';
import { APP_ROLES } from '../auth/app-roles';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { INSTITUTION_LEAF_TYPE } from '../organization/organization-institutions-taxonomy.constants';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';

export interface ProvisioningAggregateInput {
  intentRowId: string;
  intentId: string;
  subject: string;
  dto: DomainPersistenceProvisionTenantDto;
  preset: { id: string; currency: string; timezone: string };
  operatorId: string;
}

export interface ProvisioningAggregate {
  tenantId: string;
  organizationIds: string[];
}

/** Platform catalogue lookup: an unknown country never yields a guessed profile. */
export async function requireCountryPreset(
  db: Pick<Prisma.TransactionClient, 'country_presets'>,
  countryCode: string,
): Promise<{ id: string; currency: string; timezone: string }> {
  const preset = await db.country_presets.findUnique({
    where: { id: countryCode },
    select: { id: true, currency: true, timezone: true },
  });
  if (!preset) {
    throw new DomainException(
      ErrorCode.TENANT_PROVISION_PROFILE_INVALID,
      'Country is not in the platform catalogue',
    );
  }
  return preset;
}

/**
 * BP-TENANT-PROVISION-001: create the whole standalone aggregate in the
 * caller's transaction - one tenant, one root organization that is itself the
 * leaf, its school profile, the principal binding, one bootstrap-owner grant -
 * and mark the intent COMMITTED. Any failure rolls back every write, so a
 * retry of the same intent re-runs one coherent bootstrap with no orphan.
 *
 * Nothing here selects a curriculum, a trial or a subscription tier: the
 * entitlement stays PENDING on the intent until feature 36 activates it.
 */
export async function writeProvisioningAggregate(
  tx: Prisma.TransactionClient,
  input: ProvisioningAggregateInput,
): Promise<ProvisioningAggregate> {
  const existingProfile = await tx.profiles.findUnique({
    where: { id: input.subject },
    select: { tenant_id: true },
  });
  if (existingProfile?.tenant_id) {
    // The verified subject already belongs to a tenant: never a second owner.
    throw new DomainException(
      ErrorCode.TENANT_PROVISION_SUBJECT_CONFLICT,
      'Provider subject is already bound to a tenant',
    );
  }
  const name = input.dto.institution_name;
  const tenant = await tx.tenants.create({
    data: {
      name,
      type: 'school',
      slug: `t-${input.intentId.replace(/-/g, '')}`,
      status: 'pending',
      subscription_status: 'pending',
      subscription_tier: null,
      country_code: input.preset.id,
      country_preset_id: input.preset.id,
      currency: input.preset.currency,
      timezone: input.preset.timezone,
    },
    select: { id: true },
  });
  const organization = await tx.organizations.create({
    data: {
      tenant_id: tenant.id,
      name,
      // ADR-006 / feature 62 SC-003: authorization type is the leaf marker;
      // the institution level is kept on the schools profile.
      type: INSTITUTION_LEAF_TYPE,
      parent_organization_id: null,
      is_active: true,
    },
    select: { id: true },
  });
  await tx.schools.create({
    data: {
      tenant_id: tenant.id,
      organization_id: organization.id,
      name,
      type: input.dto.institution_type,
      // Feature 14's ProvisionTenantDto carries no institution level and
      // institution_type is not that vocabulary: never guess one (fail closed).
      level: null,
    },
  });
  const principal = {
    tenant_id: tenant.id,
    organization_id: organization.id,
    school_id: organization.id,
  };
  if (existingProfile) {
    await tx.profiles.update({ where: { id: input.subject }, data: principal });
  } else {
    await tx.profiles.create({ data: { id: input.subject, ...principal } });
  }
  // Bootstrap-owner grant: created only by this aggregate, tenant-wide.
  await tx.user_roles.create({
    data: {
      user_id: input.subject,
      tenant_id: tenant.id,
      organization_id: null,
      role: APP_ROLES.OWNER,
    },
  });
  await tx.tenant_provisioning_intents.update({
    where: { id: input.intentRowId },
    data: {
      state: 'COMMITTED',
      tenant_id: tenant.id,
      organization_ids: [organization.id],
      failure_code: null,
      updated_at: new Date(),
    },
  });
  return { tenantId: tenant.id, organizationIds: [organization.id] };
}
