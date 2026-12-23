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
  // The directory row the invitation and import paths write for an
  // administrator. Organization sign-up writes none, and the audit log's actor
  // column references it.
  await prisma.public_users.create({
    data: {
      id: person,
      tenant_id: made.tenant_id,
      email,
      first_name: 'Fixture',
      last_name: 'Administrator',
    },
  });
  return { person, tenant: made.tenant_id, school: made.organization_id };
}

export function admittedCurriculumVariant(prisma: PrismaService) {
  return prisma.institution_schema_variants.create({
    data: {
      kind: 'curriculum',
      code: 'FIXTURE',
      name: 'Fixture variant',
      version: '1',
      institution_types: ['school'],
      status: 'admitted',
      admitted_by_decision: 'FIXTURE-DECISION',
    },
  });
}
