/**
 * TEST support: the real PrismaService over `pg` against an in-process PostgreSQL
 * (PGlite) holding the WHOLE committed migration chain, plus the seeds. Used only
 * by the repo-contract tests of this folder (they read supabase/ and scripts/,
 * outside the canonical backend mount).
 */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const REPO = join(__dirname, '../../..');

export async function startChainDb() {
  const child = spawn(
    process.execPath,
    [join(__dirname, 'testing/chain-pglite.server.mjs')],
    {
      stdio: ['pipe', 'pipe', 'inherit'],
      env: {
        ...process.env,
        MIGRATIONS_DIR: join(REPO, 'supabase/migrations'),
        PGLITE_REPLAY_MODULE: join(
          REPO,
          'scripts/lib/pglite-whole-chain-replay.mjs',
        ),
      },
    },
  );
  const port = await new Promise<number>((resolve, reject) => {
    let buffer = '';
    child.once('error', reject);
    child.once('exit', () => reject(new Error('PGlite server exited early')));
    child.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      // The server's one line is {"port": n}.
      const line = /"port":(\d+)\}\n/.exec(buffer);
      if (line) resolve(Number(line[1]));
    });
  });
  const connectionString = `postgresql://postgres@127.0.0.1:${port}/postgres`;
  process.env.DATABASE_URL = connectionString;
  process.env.PG_POOL_MAX = '1';
  const prisma = new PrismaService();
  await prisma.$connect();
  return {
    prisma,
    /** For a test that needs its own `pg` client (multi-statement SQL). */
    connectionString,
    stop: async () => {
      await prisma.$disconnect();
      child.removeAllListeners('exit');
      child.stdin.end();
      await new Promise<void>((resolve) => {
        if (child.exitCode !== null) resolve();
        else child.once('exit', () => resolve());
      });
    },
  };
}

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

export interface SeededSchool {
  tenantId: string;
  schoolId: string;
  yearId: string;
  gradeLevelId: string;
  classId: string;
  sectionId: string;
  termId: string;
  calendarId: string;
}

export async function seedTenant(prisma: PrismaService): Promise<string> {
  const slug = `t-${randomUUID()}`;
  const tenant = await prisma.tenants.create({
    data: { name: slug, type: 'school', slug, country_code: 'KE' },
    select: { id: true },
  });
  return tenant.id;
}

/** One school with a year, a term, a class, a section and a published calendar. */
export async function seedSchool(
  prisma: PrismaService,
  tenantId: string,
): Promise<SeededSchool> {
  // An organization leaf and its school profile must commit together (ADR-006).
  const schoolId = randomUUID();
  const schoolName = `School ${schoolId}`;
  await prisma.$executeRaw(Prisma.sql`
    WITH org AS (
      INSERT INTO public.organizations (id, tenant_id, name, type)
      VALUES (${schoolId}::uuid, ${tenantId}::uuid, ${schoolName}, 'school')
      RETURNING id)
    INSERT INTO public.schools (tenant_id, organization_id, name)
    SELECT ${tenantId}::uuid, id, ${schoolName} FROM org`);
  const school = { tenant_id: tenantId, organization_id: schoolId };
  const select = { id: true } as const;
  const year = await prisma.academic_years.create({
    data: {
      tenant_id: tenantId,
      name: `2026 ${schoolId}`,
      start_date: day('2026-01-01'),
      end_date: day('2026-12-31'),
      status: 'active',
    },
    select,
  });
  const term = await prisma.terms.create({
    data: {
      tenant_id: tenantId,
      academic_year_id: year.id,
      name: 'Term 1',
      number: 1,
      start_date: day('2026-01-01'),
      end_date: day('2026-04-30'),
    },
    select,
  });
  const grade = await prisma.grade_levels.create({
    data: {
      ...school,
      name: `Grade ${schoolId}`,
      code: schoolId.slice(0, 18),
      level: 4,
      education_level: 'primary',
    },
    select,
  });
  const klass = await prisma.classes.create({
    data: {
      ...school,
      academic_year_id: year.id,
      grade_level_id: grade.id,
      name: `Grade 4 ${schoolId}`,
    },
    select,
  });
  const section = await prisma.class_sections.create({
    data: { tenant_id: tenantId, class_id: klass.id, name: 'East' },
    select,
  });
  const calendar = await prisma.academic_calendar_versions.create({
    data: {
      ...school,
      academic_year_id: year.id,
      version_no: 1,
      status: 'draft',
      created_by: randomUUID(),
    },
    select,
  });
  await prisma.academic_calendar_terms.create({
    data: {
      ...school,
      version_id: calendar.id,
      term_no: 1,
      label: 'Term 1',
      starts_on: day('2026-01-05'),
      ends_on: day('2026-04-03'),
    },
  });
  await prisma.$executeRaw(Prisma.sql`
    SELECT public.academic_calendar_publish(
      ${tenantId}::uuid, ${schoolId}::uuid, ${calendar.id}::uuid, ${randomUUID()}::uuid)`);
  return {
    tenantId,
    schoolId,
    yearId: year.id,
    gradeLevelId: grade.id,
    classId: klass.id,
    sectionId: section.id,
    termId: term.id,
    calendarId: calendar.id,
  };
}

export async function seedCohort(prisma: PrismaService, s: SeededSchool) {
  const cohort = await prisma.academic_cohort_versions.create({
    data: {
      tenant_id: s.tenantId,
      organization_id: s.schoolId,
      cohort_key: randomUUID(),
      version_no: 1,
      calendar_version_id: s.calendarId,
      name: 'Cohort',
      level_code: 'G4',
      capacity: 100,
      status: 'published',
      published_by: randomUUID(),
    },
    select: { id: true },
  });
  return cohort.id;
}

export async function seedStudent(prisma: PrismaService, s: SeededSchool) {
  const tag = randomUUID().slice(0, 12);
  const student = await prisma.students.create({
    data: {
      tenant_id: s.tenantId,
      organization_id: s.schoolId,
      admission_number: `ADM-${tag}`,
      first_name: 'Learner',
      last_name: tag,
      enrollment_date: day('2026-01-05'),
      date_of_birth: day('2016-01-01'),
      gender: 'female',
    },
    select: { id: true },
  });
  return student.id;
}

export async function seedMembership(
  prisma: PrismaService,
  s: SeededSchool,
  learnerId: string,
  cohortId: string,
  effectiveFrom = '2026-01-05',
): Promise<string> {
  const scope = { tenant_id: s.tenantId, organization_id: s.schoolId };
  const prerequisite = await prisma.enrolment_prerequisite_records.create({
    data: {
      ...scope,
      learner_id: learnerId,
      prerequisite_kind: 'EXISTING_LEARNER',
      authorized_by: randomUUID(),
    },
    select: { id: true },
  });
  const membership = await prisma.enrolment_memberships.create({
    data: {
      ...scope,
      learner_id: learnerId,
      cohort_version_id: cohortId,
      calendar_version_id: s.calendarId,
      effective_from: day(effectiveFrom),
      prerequisite_record_id: prerequisite.id,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      created_by: randomUUID(),
    },
    select: { id: true },
  });
  return membership.id;
}

/** A staff account of the tenant, for writers whose audit row names a user. */
export async function seedUser(prisma: PrismaService, tenantId: string) {
  const id = randomUUID();
  await prisma.$executeRaw(
    Prisma.sql`INSERT INTO auth.users (id) VALUES (${id}::uuid)`,
  );
  await prisma.public_users.create({
    data: {
      id,
      tenant_id: tenantId,
      email: `${id}@example.test`,
      first_name: 'Finance',
      last_name: 'Officer',
    },
    select: { id: true },
  });
  return id;
}

/** A published fee-policy version of 1500.00 for the school's grade. */
export async function seedFeeVersion(prisma: PrismaService, s: SeededSchool) {
  const actor = randomUUID();
  const version = await prisma.fee_policy_versions.create({
    data: {
      tenant_id: s.tenantId,
      organization_id: s.schoolId,
      policy_id: randomUUID(),
      status: 'published',
      revision: 1,
      version_no: 1,
      academic_year_id: s.yearId,
      name: 'Tuition',
      cohort_grade_level_id: s.gradeLevelId,
      currency: 'KES',
      due_rule: 'days_after_issue',
      due_offset: 30,
      discount_precedence: ['none'],
      fee_structure_ids: [randomUUID()],
      lines: [{ name: 'Tuition', amount: '1500.00' }],
      created_by: actor,
      updated_by: actor,
      published_by: actor,
      published_at: new Date('2026-01-01T00:00:00Z'),
    },
    select: { id: true },
  });
  return version.id;
}

/** Draft and publish through the database rules (two different people). */
export async function publishLink(
  prisma: PrismaService,
  s: SeededSchool,
  cohortId: string,
  sectionId = s.sectionId,
) {
  const link = await prisma.cohort_section_link_versions.create({
    data: {
      tenant_id: s.tenantId,
      organization_id: s.schoolId,
      cohort_version_id: cohortId,
      class_section_id: sectionId,
      version_no: 1,
      status: 'draft',
      drafted_by: randomUUID(),
    },
  });
  await prisma.cohort_section_link_versions.update({
    where: { id: link.id },
    data: {
      status: 'published',
      published_by: randomUUID(),
      published_at: new Date(),
    },
  });
}

export async function seedLegacy(
  prisma: PrismaService,
  s: SeededSchool,
  learnerId: string,
) {
  const row = await prisma.student_enrollments.create({
    data: {
      tenant_id: s.tenantId,
      student_id: learnerId,
      academic_year_id: s.yearId,
      term_id: s.termId,
      grade_level_id: s.gradeLevelId,
      class_section_id: s.sectionId,
      status: 'enrolled',
      enrollment_date: day('2026-01-05'),
    },
    select: { id: true },
  });
  return row.id;
}
