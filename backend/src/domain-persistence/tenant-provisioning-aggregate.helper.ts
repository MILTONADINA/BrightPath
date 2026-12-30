import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { INSTITUTION_LEAF_TYPE } from '../organization/organization-institutions-taxonomy.constants';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';

export interface ProvisioningAggregateInput {
  intentRowId: string;
  intentId: string;
  dto: DomainPersistenceProvisionTenantDto;
  preset: { id: string; currency: string; timezone: string };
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
 * BP-TENANT-PROVISION-001: create the standalone aggregate in the caller's
 * transaction - one tenant, one root organization that is itself the leaf and
 * its school profile - and mark the intent COMMITTED. Any failure rolls back
 * every write, so a retry of the same intent re-runs one coherent bootstrap
 * with no orphan.
 *
 * No principal and no grant is written here (CTO decision 2026-11-28 under
 * OWNER-INVITE-001): the caller writes one pending bootstrap-owner invitation
 * in the same transaction, and the owner's subject, tenant membership and
 * school-administrator grant come into existence only when that invitation
 * is accepted. Nothing here selects a curriculum, a trial or a subscription
 * tier: the paid entitlement stays PENDING on the intent until feature 36
 * activates it. The caller's transaction then starts the free trial (ledger
 * BM-262), which moves the tenant to active / trialing.
 */
export async function writeProvisioningAggregate(
  tx: Prisma.TransactionClient,
  input: ProvisioningAggregateInput,
): Promise<ProvisioningAggregate> {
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
