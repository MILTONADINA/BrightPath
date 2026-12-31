/**
 * TEST support for the tenant owner record (feature 30 FR-074 / FR-075): the
 * replayed migration chain and the real sign-up service over it. Excluded from
 * the production build (tsconfig.build.json: src/** /testing/**).
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  InitializeOrgDto,
  SetupType,
} from '../../../organization/dto/initialize-org.dto';
import { OrganizationInitService } from '../../../organization/organization-init.service';
import { OrganizationOnboardingService } from '../../../organization/organization-onboarding.service';
import type { PrismaService } from '../../../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../../release-authority/testing/release-authority-pglite.fixtures';

export function startWholeChain(): Promise<ReleaseAuthorityDb> {
  const root = resolve(__dirname, '../../../../..');
  process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    root,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  return startReleaseAuthorityDb('boot-sign-in');
}

/** A confirmed provider subject: what sign-up and acceptance start from. */
export async function providerSubject(
  prisma: PrismaService,
  email = `${randomUUID()}@fixture.example`,
): Promise<{ id: string; email: string }> {
  const id = randomUUID();
  await prisma.$executeRaw`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${id}::uuid, ${email}, now())`;
  return { id, email };
}

export interface SignedUp {
  founder: string;
  tenantId: string;
  organizationId: string;
}

/** One self sign-up through the product's service, as the controller calls it. */
export async function signUp(
  prisma: PrismaService,
  options: {
    setupType?: SetupType;
    institutionLevel?: InitializeOrgDto['institutionLevel'];
  } = {},
): Promise<SignedUp> {
  const person = await providerSubject(prisma);
  const name = `Fixture ${person.id.slice(0, 8)}`;
  const service = new OrganizationInitService(
    prisma,
    new OrganizationOnboardingService(prisma),
  );
  const dto: InitializeOrgDto = {
    setupType: options.setupType ?? SetupType.STANDALONE,
    orgName: name,
    slug: `fixture-${person.id}`,
    countryPresetId: 'KE',
    currency: 'KES',
    timezone: 'Africa/Nairobi',
    locale: 'en',
    institutionLevel: options.institutionLevel,
  };
  const made = await service.initializeOrganization(
    dto,
    person.id,
    person.email,
    name,
  );
  return {
    founder: person.id,
    tenantId: made.tenant_id,
    organizationId: made.organization_id,
  };
}

/** Stored role labels of a tenant member, one row each. */
export async function seedRoleLabels(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  labels: readonly string[],
): Promise<void> {
  for (const role of labels)
    await prisma.user_roles.create({
      data: { user_id: userId, tenant_id: tenantId, role },
    });
}

export interface OwnerRow {
  owner_person_id: string;
  source: string;
  ended_at: Date | null;
  /** The record and the tenant carry one transaction's clock. */
  with_tenant: boolean;
}

export function ownerRows(
  prisma: PrismaService,
  tenantId: string,
): Promise<OwnerRow[]> {
  return prisma.$queryRaw<OwnerRow[]>`
    SELECT r.owner_person_id::text AS owner_person_id, r.source, r.ended_at,
           r.recorded_at = t.created_at AS with_tenant
      FROM public.tenant_owner_records r
      JOIN public.tenants t ON t.id = r.tenant_id
     WHERE r.tenant_id = ${tenantId}::uuid`;
}
