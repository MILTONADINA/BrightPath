/**
 * INV-TENANCY-002, ledger BM-148, on the MIGRATED schema: every school
 * predicate these institution services add is run by the real Prisma client
 * against the replayed migration chain, for a caller of one school and for a
 * tenant-wide caller. A filter a model does not have fails here; a test double
 * accepts it.
 */
import { randomUUID } from 'node:crypto';
import type { ActiveReleaseProfile } from '../common/active-release-profile';
import {
  signUpSchool,
  startWholeChain,
} from '../common/testing/whole-chain-school.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { InstitutionJssPathwayService } from './services/institution-jss-pathway.service';
import { InstitutionPrimaryHomeworkService } from './services/institution-primary-homework.service';
import { InstitutionStatsService } from './services/institution-stats.service';
import { PortalCompatService } from './services/portal-compat.service';
import { PrePrimaryMilestonesService } from './services/pre-primary-milestones.service';
import { SecondaryPrefectService } from './services/secondary-prefect.service';
import { SecondarySubjectCombinationService } from './services/secondary-subject-combination.service';

jest.setTimeout(900_000);

const ALL_LEVELS: ActiveReleaseProfile = {
  profileId: 'TEST_ALL_LEVELS_FIXTURE',
  signed: true,
  rows: [],
  admittedLevels: ['PRE_PRIMARY', 'PRIMARY', 'JUNIOR_SECONDARY', 'SECONDARY'],
};
const DAY = '2026-12-01';

let chain: ReleaseAuthorityDb;
let prisma: PrismaService;
const world = {} as {
  tenant: string;
  ofA: string;
  tenantWide: string;
  a: string;
  b: string;
  learnerA: string;
  learnerB: string;
  classA: string;
  classB: string;
  subject: string;
  year: string;
  pathway: string;
  milestone: string;
  combination: Record<'a' | 'b' | 'shared', string>;
  homework: Record<'a' | 'b', string>;
  section: Record<'a' | 'b', string>;
};

async function person(
  tenant: string,
  school: string | null,
  role: 'principal' | 'admin' = 'principal',
) {
  const id = randomUUID();
  await prisma.$executeRaw`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${id}::uuid, ${`${id}@fixture.example`}, now())`;
  await prisma.profiles.upsert({
    where: { id },
    create: { id, tenant_id: tenant },
    update: { tenant_id: tenant },
  });
  // The directory row homework's `created_by` column references.
  await prisma.public_users.create({
    data: {
      id,
      tenant_id: tenant,
      email: `${id}@fixture.example`,
      first_name: 'Staff',
      last_name: 'Member',
    },
  });
  await prisma.user_roles.create({
    data: {
      user_id: id,
      tenant_id: tenant,
      organization_id: school,
      role,
    },
  });
  return id;
}

/** One record of each kind a scoped route reads, in one school. */
async function schoolRecords(school: string, key: 'a' | 'b', level: string) {
  const tenant_id = world.tenant;
  const learner = await prisma.students.create({
    data: {
      tenant_id,
      organization_id: school,
      admission_number: `S-${key}`,
      first_name: 'Learner',
      last_name: key,
    },
  });
  const room = await prisma.classes.create({
    data: {
      tenant_id,
      organization_id: school,
      academic_year_id: world.year,
      grade_level_id: level,
      name: `Class ${key}`,
    },
  });
  const homework = await prisma.lms_assignments.create({
    data: {
      tenant_id,
      class_id: room.id,
      title: `Homework ${key}`,
      description: '',
      created_by: world.tenantWide,
    },
    select: { id: true },
  });
  const section = await prisma.class_sections.create({
    data: { tenant_id, name: `Section ${key}`, class_id: room.id },
  });
  await prisma.student_clubs.create({
    data: { tenant_id, organization_id: school, name: `Club ${key}` },
  });
  const combination = await prisma.subject_combinations.create({
    data: {
      tenant_id,
      organization_id: school,
      combination_code: `C-${key}`,
      combination_name: `Combination ${key}`,
      subjects: [world.subject],
    },
  });
  await prisma.student_pathway_selections.create({
    data: {
      tenant_id,
      student_id: learner.id,
      pathway_id: world.pathway,
      academic_year_id: world.year,
      status: 'approved',
    },
  });
  await prisma.prefect_board.create({
    data: {
      tenant_id,
      student_id: learner.id,
      academic_year_id: world.year,
      position: 'Prefect',
      appointed_date: new Date(DAY),
    },
  });
  await prisma.university_applications.create({
    data: {
      tenant_id,
      student_id: learner.id,
      university_name: 'University',
      program_applied: 'Science',
      status: 'pending',
    },
  });
  return { learner, room, homework, section, combination };
}

beforeAll(async () => {
  chain = await startWholeChain();
  prisma = chain.prisma;
  const signed = await signUpSchool(prisma);
  world.tenant = signed.tenant;
  world.a = signed.school;
  const tenant_id = signed.tenant;
  // One transaction: a school leaf must have its one school profile at commit.
  world.b = await prisma.$transaction(async (tx) => {
    const leaf = await tx.organizations.create({
      data: { tenant_id, name: 'School B', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id, organization_id: leaf.id, name: 'School B' },
    });
    return leaf.id;
  });
  world.ofA = await person(tenant_id, world.a);
  world.tenantWide = await person(tenant_id, null);
  world.year = (
    await prisma.academic_years.create({
      data: {
        tenant_id,
        name: '2027',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2027-12-31'),
        status: 'active',
        is_current: true,
      },
    })
  ).id;
  const level = await prisma.grade_levels.create({
    data: {
      tenant_id,
      name: 'Grade 1',
      code: 'G1',
      level: 1,
      education_level: 'primary',
    },
  });
  world.subject = (
    await prisma.subjects.create({
      data: { tenant_id, name: 'Mathematics', code: 'MATH' },
    })
  ).id;
  world.pathway = randomUUID();
  await prisma.$executeRaw`
    INSERT INTO public.subject_pathways (id, tenant_id, pathway_name)
    VALUES (${world.pathway}::uuid, ${tenant_id}::uuid, 'STEM')`;
  const a = await schoolRecords(world.a, 'a', level.id);
  const b = await schoolRecords(world.b, 'b', level.id);
  const shared = await prisma.subject_combinations.create({
    data: {
      tenant_id,
      combination_code: 'C-shared',
      combination_name: 'Shared',
      subjects: [world.subject],
    },
  });
  world.learnerA = a.learner.id;
  world.learnerB = b.learner.id;
  world.classA = a.room.id;
  world.classB = b.room.id;
  world.homework = { a: a.homework.id, b: b.homework.id };
  world.section = { a: a.section.id, b: b.section.id };
  world.combination = {
    a: a.combination.id,
    b: b.combination.id,
    shared: shared.id,
  };
  world.milestone = (
    await prisma.developmental_milestones.create({
      data: {
        tenant_id,
        domain: 'motor',
        milestone_name: 'Walks',
        age_range_months_min: 12,
        age_range_months_max: 18,
      },
    })
  ).id;
});

afterAll(async () => {
  await chain?.stop();
});

const stats = () => new InstitutionStatsService(prisma, ALL_LEVELS);

describe('the dashboard counts run on the migrated schema', () => {
  // Nothing is seeded for these two counts: the call proves their school
  // filter is one the two models really have.
  it('runs the pre-primary counts for both callers', async () => {
    const none = { totalMilestoneRecords: 0, todayReports: 0 };
    expect(await stats().prePrimaryStats(world.ofA)).toEqual(none);
    expect(await stats().prePrimaryStats(world.tenantWide)).toEqual(none);
  });

  it('counts one school for its staff', async () => {
    const service = stats();
    expect(await service.juniorSecondaryStats(world.ofA)).toEqual({
      activePathways: 1,
      clubCount: 1,
    });
    expect(await service.primaryStats(world.ofA)).toEqual({
      activeHomework: 1,
      activePrefects: 1,
    });
    expect(await service.secondaryStats(world.ofA)).toEqual({
      pendingApplications: 1,
      activeCombinations: 2,
    });
  });

  it('counts both schools for tenant-wide staff', async () => {
    const service = stats();
    expect(await service.juniorSecondaryStats(world.tenantWide)).toEqual({
      activePathways: 2,
      clubCount: 2,
    });
    expect(await service.primaryStats(world.tenantWide)).toEqual({
      activeHomework: 2,
      activePrefects: 2,
    });
    expect(await service.secondaryStats(world.tenantWide)).toEqual({
      pendingApplications: 2,
      activeCombinations: 3,
    });
  });
});

describe('every other scoped read and write runs on the migrated schema', () => {
  const ids = (rows: unknown) => (rows as { id: string }[]).map((r) => r.id);

  it('lists the own school only', async () => {
    const homework = new InstitutionPrimaryHomeworkService(prisma);
    const prefect = new SecondaryPrefectService(prisma);
    expect(ids(await homework.listHomework(world.ofA))).toEqual([
      world.homework.a,
    ]);
    expect(ids(await prefect.getFormStreams(world.ofA))).toEqual([
      world.section.a,
    ]);
    expect(ids(await prefect.getSubjectCombinations(world.ofA)).sort()).toEqual(
      [world.combination.a, world.combination.shared].sort(),
    );
    expect(
      ids(
        await new PrePrimaryMilestonesService(prisma).getMilestones(world.ofA),
      ),
    ).toEqual([world.milestone]);
  });

  it('writes for its own learner and refuses a sibling learner', async () => {
    const compat = new PortalCompatService(prisma);
    const pathways = new InstitutionJssPathwayService(prisma);
    const own = world.learnerA;
    await compat.saveDailyReport(world.ofA, own, { date: DAY });
    await compat.sendDailyReport(world.ofA, own, DAY);
    await compat.recordMilestoneProgress(world.ofA, own, {
      milestoneId: world.milestone,
      status: 'achieved',
    });
    await compat.recordReadingAssessment(world.ofA, own, {
      reading_level: 'B',
    });
    await pathways.selectPathway(world.ofA, {
      student_id: own,
      pathway_id: world.pathway,
      academic_year_id: world.year,
    });
    await pathways.studentPathway(world.ofA, own);
    await expect(
      compat.saveDailyReport(world.ofA, world.learnerB, { date: DAY }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      pathways.studentPathway(world.ofA, world.learnerB),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('creates homework and a combination in its own school only', async () => {
    const homework = new InstitutionPrimaryHomeworkService(prisma);
    const prefect = new SecondaryPrefectService(prisma);
    const dto = { subject_id: world.subject, title: 'Sums' };
    await homework.createHomework(world.ofA, {
      ...dto,
      class_id: world.classA,
    });
    await expect(
      homework.createHomework(world.ofA, { ...dto, class_id: world.classB }),
    ).rejects.toMatchObject({ status: 404 });
    const made = await prefect.createSubjectCombination(world.ofA, {
      combination_code: 'NEW',
      combination_name: 'New',
      subjects: [world.subject],
    });
    expect(made.organization_id).toBe(world.a);
  });

  it("registers a learner for their school's or a shared combination, never a sibling's", async () => {
    const service = new SecondarySubjectCombinationService(prisma);
    // Registration admits ADMIN and TEACHER rows as staff, not PRINCIPAL.
    const adminOfA = await person(world.tenant, world.a, 'admin');
    const register = (combination_id: string) =>
      service.registerSubjectCombination(adminOfA, {
        student_id: world.learnerA,
        combination_id,
      });
    await expect(register(world.combination.b)).rejects.toMatchObject({
      status: 404,
    });
    expect(
      await prisma.student_subject_combinations.count({
        where: { tenant_id: world.tenant },
      }),
    ).toBe(0);
    await register(world.combination.shared);
  });
});
