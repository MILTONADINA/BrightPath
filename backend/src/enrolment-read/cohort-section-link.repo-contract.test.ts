/**
 * Feature 96 FR-013 and FR-014 (AC1) on the whole migration chain: the link
 * lifecycle through the real service, and the database rules behind both new
 * tables.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  RefusingSectionLinkApprovers,
  SectionLinkApprovers,
} from './section-link-approvers.port';
import { CohortSectionLinkService } from './cohort-section-link.service';
import {
  seedCohort,
  seedMembership,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';

jest.mock('../auth/role-grants/school-capability-grants.helper', () => {
  const actual = jest.requireActual<object>(
    '../auth/role-grants/school-capability-grants.helper',
  );
  return {
    ...actual,
    schoolCapabilityGrants: jest.fn(
      async (_db: unknown, input: { principalId: string }) =>
        (holders.get(input.principalId) ?? []).map((organizationId) => ({
          organizationId,
          capability: 'BP-ENROLMENT-CREATE-001',
        })),
    ),
  };
});

const holders = new Map<string, string[]>();

class Named extends SectionLinkApprovers {
  constructor(private readonly names: Set<string>) {
    super();
  }
  isNamedApprover(schoolId: string, family: string, personId: string) {
    return Promise.resolve(this.names.has(`${schoolId}:${family}:${personId}`));
  }
}

describe('FR-013 cohort-to-section link lifecycle', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let other: SeededSchool;
  let cohortId: string;
  let drafter: string;
  let approver: string;
  let stranger: string;
  const names = new Set<string>();

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    other = await seedSchool(prisma, tenant);
    cohortId = await seedCohort(prisma, school);
    [drafter, approver, stranger] = [
      await seedUser(prisma, tenant),
      await seedUser(prisma, tenant),
      await seedUser(prisma, tenant),
    ];
    holders.set(drafter, [school.schoolId]);
    holders.set(approver, [school.schoolId]);
    names.add(`${school.schoolId}:cohort_section_link:${approver}`);
    names.add(`${school.schoolId}:cohort_section_link:${drafter}`);
    for (const person of [drafter, approver, stranger]) {
      await prisma.$executeRaw(Prisma.sql`
        SELECT public.auth_mfa_elevate(${person}::uuid, ${person}, 'factor-1')`);
    }
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const actorOf = (actorId: string) => ({
    tenantId: school.tenantId,
    actorId,
    sessionId: actorId,
  });
  const service = () => new CohortSectionLinkService(prisma, new Named(names));
  const draft = (sectionId = school.sectionId, cohort = cohortId) =>
    service().draft(actorOf(drafter), {
      organizationId: school.schoolId,
      cohortVersionId: cohort,
      classSectionId: sectionId,
      intentId: randomUUID(),
    });
  const publish = (actor: string, linkId: string, svc = service()) =>
    svc.publish(actorOf(actor), {
      organizationId: school.schoolId,
      linkId,
      intentId: randomUUID(),
    });

  it('AC1 refuses a drafter without the enrolment capability for the school', async () => {
    await expect(
      service().draft(actorOf(stranger), {
        organizationId: school.schoolId,
        cohortVersionId: cohortId,
        classSectionId: school.sectionId,
        intentId: randomUUID(),
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('AC1 refuses a section of another school, even in the same academic year', async () => {
    // Same tenant and year as the cohort: only the school differs.
    const klass = await prisma.classes.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: other.schoolId,
        academic_year_id: school.yearId,
        grade_level_id: other.gradeLevelId,
        name: 'Sibling class',
      },
    });
    const section = await prisma.class_sections.create({
      data: { tenant_id: school.tenantId, class_id: klass.id, name: 'West' },
    });
    await expect(draft(section.id)).rejects.toMatchObject({
      response: { code: 'ENROLMENT_SECTION_LINK_TARGET_INVALID' },
    });
  });

  it('AC1 the default port names nobody, so nothing is published', async () => {
    const link = await draft();
    await expect(
      publish(
        approver,
        link.id,
        new CohortSectionLinkService(
          prisma,
          new RefusingSectionLinkApprovers(),
        ),
      ),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED' },
    });
    await expect(publish(stranger, link.id)).rejects.toMatchObject({
      response: { code: 'ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED' },
    });
  });

  it('AC1 the drafter cannot publish, even when named', async () => {
    const link = await draft();
    await expect(publish(drafter, link.id)).rejects.toMatchObject({
      response: { code: 'ENROLMENT_SECTION_LINK_SECOND_PERSON_REQUIRED' },
    });
    await expect(
      prisma.cohort_section_link_versions.update({
        where: { id: link.id },
        data: {
          status: 'published',
          published_by: drafter,
          published_at: new Date(),
        },
      }),
    ).rejects.toThrow(/cohort_section_link_second_person/);
  });

  it('AC1 a second person publishes; a later publication supersedes; published rows are never edited or deleted', async () => {
    const first = await draft();
    await expect(publish(approver, first.id)).resolves.toMatchObject({
      status: 'published',
      published_by: approver,
    });
    const second = await draft();
    await publish(approver, second.id);
    const rows = await prisma.cohort_section_link_versions.findMany({
      where: { id: { in: [first.id, second.id] } },
      orderBy: { version_no: 'asc' },
    });
    expect(rows.map((r) => r.status)).toEqual(['superseded', 'published']);
    await expect(publish(approver, second.id)).rejects.toMatchObject({
      response: { code: 'ENROLMENT_SECTION_LINK_NOT_DRAFT' },
    });
    await expect(
      prisma.cohort_section_link_versions.update({
        where: { id: second.id },
        data: { class_section_id: other.sectionId },
      }),
    ).rejects.toThrow(/section_link_immutable/);
    await expect(
      prisma.cohort_section_link_versions.delete({ where: { id: second.id } }),
    ).rejects.toThrow(/section_link_immutable/);
  });

  it('AC1 a link is inserted only as a draft', async () => {
    await expect(
      prisma.cohort_section_link_versions.create({
        data: {
          tenant_id: school.tenantId,
          organization_id: school.schoolId,
          cohort_version_id: cohortId,
          class_section_id: school.sectionId,
          version_no: 99,
          status: 'published',
          drafted_by: drafter,
          published_by: approver,
          published_at: new Date(),
        },
      }),
    ).rejects.toThrow(/section_link_publish_required/);
  });

  it('AC1 an end-of-membership fact is append-only and ends a membership once', async () => {
    const learner = await seedStudent(prisma, school);
    const membershipId = await seedMembership(
      prisma,
      school,
      learner,
      cohortId,
    );
    const data = {
      tenant_id: school.tenantId,
      organization_id: school.schoolId,
      membership_id: membershipId,
      ended_on: new Date('2026-03-01T00:00:00Z'),
      effective_at: new Date('2026-03-01T06:00:00Z'),
      reason_code: 'VOLUNTARY',
      intent_id: randomUUID(),
      request_digest: 'b'.repeat(64),
      actor_id: drafter,
    };
    const row = await prisma.enrolment_membership_ends.create({ data });
    await expect(
      prisma.enrolment_membership_ends.create({
        data: { ...data, intent_id: randomUUID() },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
    await expect(
      prisma.enrolment_membership_ends.update({
        where: { id: row.id },
        data: { reason_text: 'edited' },
      }),
    ).rejects.toThrow(/append_only/);
    await expect(
      prisma.enrolment_membership_ends.delete({ where: { id: row.id } }),
    ).rejects.toThrow(/append_only/);
  });

  it('AC1 row security is on and client roles are granted nothing', async () => {
    const rows = await prisma.$queryRawUnsafe<
      { name: string; rls: boolean; anon: boolean; authenticated: boolean }[]
    >(
      `SELECT c.relname AS name, c.relrowsecurity AS rls,
         has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS anon,
         has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS authenticated
       FROM pg_class c WHERE c.relname IN
         ('cohort_section_link_versions', 'enrolment_membership_ends')
       ORDER BY 1`,
    );
    expect(rows).toEqual([
      {
        name: 'cohort_section_link_versions',
        rls: true,
        anon: false,
        authenticated: false,
      },
      {
        name: 'enrolment_membership_ends',
        rls: true,
        anon: false,
        authenticated: false,
      },
    ]);
  });
});
