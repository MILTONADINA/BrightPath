import { Prisma } from '@prisma/client';
import { InitializeOrgDto, SetupType } from './dto/initialize-org.dto';
import { mergeJsonbColumn } from '../common/jsonb-merge.util';

export interface PostRpcParams {
  userId: string;
  tenantId: string;
  schoolId: string | null;
  countryCode: string;
  fullName: string;
  userEmail: string;
  dto: InitializeOrgDto;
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
    schoolId,
    countryCode,
    fullName,
    userEmail,
    dto,
  }: PostRpcParams,
): Promise<void> {
  await tx.tenants.update({
    where: { id: tenantId },
    // The signup RPC allocates the globally-unique final slug in the same
    // transaction that creates the tenant. Never replace it post-commit with
    // the caller's deterministic preview slug: a collision here would strand
    // an otherwise-created tenant and make every retry fail.
    data: { name: dto.orgName, country_code: countryCode },
  });

  const orgs = await tx.organizations.findMany({
    where: { tenant_id: tenantId },
    take: 1,
  });

  if (orgs.length > 0) {
    const orgId = orgs[0].id;

    await tx.organizations.update({
      where: { id: orgId },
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
      id: orgId,
      tenantId,
      patch: {
        curriculum: dto.curriculum,
        boarding_type: dto.boardingType,
        gender: dto.gender,
        capacity: dto.capacity,
      },
    });
  }

  await tx.profiles.upsert({
    where: { id: userId },
    create: {
      id: userId,
      tenant_id: tenantId,
      // Dual-write Q-3 transition. school_id is the legacy column name;
      // organization_id is the canonical going-forward column.
      school_id: schoolId,
      organization_id: schoolId,
      full_name: fullName,
      email: userEmail,
    },
    update: {
      tenant_id: tenantId,
      school_id: schoolId,
      organization_id: schoolId,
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

  if (dto.setupType === SetupType.GROUP) {
    const schoolCount = await tx.organizations.count({
      where: { tenant_id: tenantId, type: 'secondary' },
    });
    if (schoolCount === 0) {
      await tx.organizations.create({
        data: {
          tenant_id: tenantId,
          name: dto.orgName,
          type: 'secondary',
          is_active: true,
        },
      });
    }
  }
}
