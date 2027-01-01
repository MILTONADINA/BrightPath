/**
 * TEST support: the replayed migration chain behind a real PrismaService, a
 * school signed up through the product's own service, and one admitted
 * curriculum variant.
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  InitializeOrgDto,
  SetupType,
} from '../../organization/dto/initialize-org.dto';
import { OrganizationInitService } from '../../organization/organization-init.service';
import { OrganizationOnboardingService } from '../../organization/organization-onboarding.service';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';

export function startWholeChain(): Promise<ReleaseAuthorityDb> {
  const repository = resolve(__dirname, '../../../..');
  process.env.MIGRATIONS_DIR = resolve(repository, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    repository,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  return startReleaseAuthorityDb('boot-sign-in');
}

/** A confirmed provider subject who signs one standalone school up. */
export async function signUpSchool(prisma: PrismaService) {
  const person = randomUUID();
  const email = `${person}@fixture.example`;
  await prisma.$executeRaw`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${person}::uuid, ${email}, now())`;
  const name = `Fixture ${person.slice(0, 8)}`;
  const dto: InitializeOrgDto = {
    setupType: SetupType.STANDALONE,
    orgName: name,
    slug: `fixture-${person}`,
    countryPresetId: 'KE',
    currency: 'KES',
    timezone: 'Africa/Nairobi',
    locale: 'en',
  };
  const made = await new OrganizationInitService(
    prisma,
    new OrganizationOnboardingService(prisma),
  ).initializeOrganization(dto, person, email, name);
  // The directory row of the founder. Sign-up writes it (feature 30 FR-075);
  // the fixture only gives it the name the school tests read.
  await prisma.public_users.update({
    where: { id: person },
    data: { first_name: 'Fixture', last_name: 'Administrator' },
  });
  return { person, tenant: made.tenant_id, school: made.organization_id };
}

/** Another person of one tenant, in one of its schools. */
export async function tenantPerson(
  prisma: PrismaService,
  tenantId: string,
  schoolId: string,
) {
  const id = randomUUID();
  const email = `${id}@fixture.example`;
  await prisma.$executeRaw`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${id}::uuid, ${email}, now())`;
  await prisma.profiles.create({
    data: {
      id,
      tenant_id: tenantId,
      organization_id: schoolId,
      full_name: 'Fixture Person',
      email,
    },
  });
  await prisma.public_users.create({
    data: {
      id,
      tenant_id: tenantId,
      email,
      first_name: 'Fixture',
      last_name: 'Person',
    },
  });
  return id;
}

/** A second school leaf of one tenant, written with its school profile. */
export function siblingSchool(prisma: PrismaService, tenantId: string) {
  return prisma.$transaction(async (tx) => {
    const leaf = await tx.organizations.create({
      data: { tenant_id: tenantId, name: 'Sibling', type: 'school' },
    });
    await tx.schools.create({
      data: {
        tenant_id: tenantId,
        organization_id: leaf.id,
        name: 'Sibling',
        level: 'secondary',
      },
    });
    return leaf.id;
  });
}

/** One current grant-store grant: a school administrator, and no label role. */
export async function grantSchoolAdministrator(
  prisma: PrismaService,
  grant: {
    tenantId: string;
    schoolId: string;
    personId: string;
    capability: string;
  },
) {
  await prisma.schools.updateMany({
    where: { tenant_id: grant.tenantId, organization_id: grant.schoolId },
    data: { level: 'secondary' },
  });
  await prisma.access_grants.create({
    data: {
      tenant_id: grant.tenantId,
      scope_kind: 'SCHOOL',
      organization_id: grant.schoolId,
      principal_id: grant.personId,
      operations: [grant.capability],
      effective_from: new Date('2020-01-01T00:00:00.000Z'),
      status: 'ACTIVE',
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      role: 'school_administrator',
    },
  });
}

/** The next version of the school's classification; sign-up writes the first. */
export async function classifySchool(
  prisma: PrismaService,
  tenantId: string,
  schoolId: string,
) {
  const earlier = await prisma.institution_taxonomy_versions.count({
    where: { tenant_id: tenantId, organization_id: schoolId },
  });
  return prisma.institution_taxonomy_versions.create({
    data: {
      tenant_id: tenantId,
      organization_id: schoolId,
      version_no: earlier + 1,
      institution_type: 'PRIMARY',
      operation_id: 'fixture',
      intent_id: randomUUID(),
      intent_digest: 'x',
      idempotency_key: randomUUID(),
      created_by: randomUUID(),
    },
  });
}

export function admittedCurriculumVariant(prisma: PrismaService) {
  return prisma.institution_schema_variants.create({
    data: {
      kind: 'curriculum',
      code: 'FIXTURE',
      name: 'Fixture variant',
      version: '1',
      // PRIMARY: level writes (taxonomy). school: subject writes (organizations.type).
      institution_types: ['PRIMARY', 'school'],
      status: 'admitted',
      admitted_by_decision: 'FIXTURE-DECISION',
    },
  });
}
