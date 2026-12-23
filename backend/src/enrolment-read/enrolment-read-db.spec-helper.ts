/**
 * TEST support: the real PrismaService over `pg` against an in-process PostgreSQL
 * (PGlite) holding the WHOLE committed migration chain, plus a two-tenant,
 * three-school seed. Used only by the repo-contract tests of this folder (they
 * read supabase/ and scripts/, outside the canonical backend mount).
 */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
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
      const end = buffer.indexOf('\n');
      if (end >= 0)
        resolve((JSON.parse(buffer.slice(0, end)) as { port: number }).port);
    });
  });
  process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${port}/postgres`;
  process.env.PG_POOL_MAX = '1';
  const prisma = new PrismaService();
  await prisma.$connect();
  return {
    prisma,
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

async function insert(
  prisma: PrismaService,
  table: string,
  row: Record<string, string | number | boolean | null>,
): Promise<string> {
  const id = (row.id as string | undefined) ?? randomUUID();
  const full = { id, ...row };
  const columns = Object.keys(full);
  const values = columns.map((_, i) => `$${i + 1}`);
  const casts = await prisma.$queryRawUnsafe<
    { column_name: string; udt_name: string }[]
  >(
    `SELECT column_name, udt_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1`,
    table,
  );
  const types = new Map(casts.map((c) => [c.column_name, c.udt_name]));
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.${table} (${columns.join(', ')})
     VALUES (${values.map((v, i) => `${v}::text::${types.get(columns[i])}`).join(', ')})`,
    ...Object.values(full).map((v) => (v === null ? null : String(v))),
  );
  return id;
}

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
  return insert(prisma, 'tenants', {
    name: slug,
    type: 'school',
    slug,
    country_code: 'KE',
  });
}

/** One school with a year, a term, a class, a section and a published calendar. */
export async function seedSchool(
  prisma: PrismaService,
  tenantId: string,
): Promise<SeededSchool> {
  const scope = { tenant_id: tenantId };
  // An organization leaf and its school profile must commit together (ADR-006).
  const schoolId = randomUUID();
  await prisma.$executeRawUnsafe(
    `WITH org AS (
       INSERT INTO public.organizations (id, tenant_id, name, type)
       VALUES ($1::text::uuid, $2::text::uuid, $3, 'school') RETURNING id)
     INSERT INTO public.schools (tenant_id, organization_id, name)
     SELECT $2::text::uuid, id, $3 FROM org`,
    schoolId,
    tenantId,
    `School ${schoolId}`,
  );
  const school = { ...scope, organization_id: schoolId };
  const yearId = await insert(prisma, 'academic_years', {
    ...scope,
    name: `2026 ${schoolId}`,
    start_date: '2026-01-01',
    end_date: '2026-12-31',
    status: 'active',
  });
  const termId = await insert(prisma, 'terms', {
    ...scope,
    academic_year_id: yearId,
    name: 'Term 1',
    number: 1,
    start_date: '2026-01-01',
    end_date: '2026-04-30',
  });
  const gradeLevelId = await insert(prisma, 'grade_levels', {
    ...school,
    name: `Grade ${schoolId}`,
    code: schoolId.slice(0, 18),
    level: 4,
    education_level: 'primary',
  });
  const classId = await insert(prisma, 'classes', {
    ...school,
    academic_year_id: yearId,
    grade_level_id: gradeLevelId,
    name: `Grade 4 ${schoolId}`,
  });
  const sectionId = await insert(prisma, 'class_sections', {
    ...scope,
    class_id: classId,
    name: 'East',
  });
  const calendarId = await insert(prisma, 'academic_calendar_versions', {
    ...school,
    academic_year_id: yearId,
    version_no: 1,
    status: 'draft',
    created_by: randomUUID(),
  });
  await insert(prisma, 'academic_calendar_terms', {
    ...school,
    version_id: calendarId,
    term_no: 1,
    label: 'Term 1',
    starts_on: '2026-01-05',
    ends_on: '2026-04-03',
  });
  await prisma.$executeRawUnsafe(
    `SELECT public.academic_calendar_publish($1::text::uuid, $2::text::uuid, $3::text::uuid, $4::text::uuid)::text`,
    tenantId,
    schoolId,
    calendarId,
    randomUUID(),
  );
  return {
    tenantId,
    schoolId,
    yearId,
    gradeLevelId,
    classId,
    sectionId,
    termId,
    calendarId,
  };
}

export function seedCohort(prisma: PrismaService, s: SeededSchool) {
  return insert(prisma, 'academic_cohort_versions', {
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
  });
}

export function seedStudent(prisma: PrismaService, s: SeededSchool) {
  const tag = randomUUID().slice(0, 12);
  return insert(prisma, 'students', {
    tenant_id: s.tenantId,
    organization_id: s.schoolId,
    admission_number: `ADM-${tag}`,
    first_name: 'Learner',
    last_name: tag,
    enrollment_date: '2026-01-05',
    date_of_birth: '2016-01-01',
    gender: 'female',
  });
}

export async function seedMembership(
  prisma: PrismaService,
  s: SeededSchool,
  learnerId: string,
  cohortId: string,
  effectiveFrom = '2026-01-05',
): Promise<string> {
  const scope = { tenant_id: s.tenantId, organization_id: s.schoolId };
  const prerequisiteId = await insert(
    prisma,
    'enrolment_prerequisite_records',
    {
      ...scope,
      learner_id: learnerId,
      prerequisite_kind: 'EXISTING_LEARNER',
      authorized_by: randomUUID(),
    },
  );
  return insert(prisma, 'enrolment_memberships', {
    ...scope,
    learner_id: learnerId,
    cohort_version_id: cohortId,
    calendar_version_id: s.calendarId,
    effective_from: effectiveFrom,
    prerequisite_record_id: prerequisiteId,
    intent_id: randomUUID(),
    request_digest: 'a'.repeat(64),
    created_by: randomUUID(),
  });
}

/** A staff account of the tenant, for writers whose audit row names a user. */
export async function seedUser(prisma: PrismaService, tenantId: string) {
  const id = randomUUID();
  await prisma.$executeRawUnsafe(
    `INSERT INTO auth.users (id) VALUES ($1::text::uuid)`,
    id,
  );
  return insert(prisma, 'users', {
    id,
    tenant_id: tenantId,
    email: `${id}@example.test`,
    first_name: 'Finance',
    last_name: 'Officer',
  });
}

/** A published fee-policy version of 1500.00 for the school's grade. */
export function seedFeeVersion(prisma: PrismaService, s: SeededSchool) {
  const actor = randomUUID();
  return insert(prisma, 'fee_policy_versions', {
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
    discount_precedence: '{none}',
    fee_structure_ids: `{${randomUUID()}}`,
    lines: JSON.stringify([{ name: 'Tuition', amount: '1500.00' }]),
    created_by: actor,
    updated_by: actor,
    published_by: actor,
    published_at: '2026-01-01T00:00:00Z',
  });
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

export function seedLegacy(
  prisma: PrismaService,
  s: SeededSchool,
  learnerId: string,
) {
  return insert(prisma, 'student_enrollments', {
    tenant_id: s.tenantId,
    student_id: learnerId,
    academic_year_id: s.yearId,
    term_id: s.termId,
    grade_level_id: s.gradeLevelId,
    class_section_id: s.sectionId,
    status: 'enrolled',
    enrollment_date: '2026-01-05',
  });
}
