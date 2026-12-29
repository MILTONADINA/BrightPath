import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityDashboardService } from './university-dashboard.service';

/*
 * INV-TENANCY-013 on real PostgreSQL semantics: PGlite holding the whole
 * committed migration chain, served over the wire protocol, so the real
 * PrismaService and the real vice-chancellor statistics read run unmodified.
 * The server is the existing whole-chain profile of
 * release-authority-pglite.server.mjs. This file reads supabase/, so it is a
 * repo-contract test (gate [84]).
 */
const REPO = resolve(__dirname, '../../..');
const SERVER = join(
  __dirname,
  '../release-authority/testing/release-authority-pglite.server.mjs',
);

jest.setTimeout(300_000);

let server: ChildProcess;
let prisma: PrismaService;

/** How many rows of each counted kind one school holds. */
interface Holding {
  students: number;
  staff: number;
  faculties: number;
  departments: number;
  programs: number;
  courses: number;
}

// Every figure differs between the two schools, so a count that ignores the
// school cannot pass by coincidence.
const FIRST: Holding = {
  students: 2,
  staff: 1,
  faculties: 1,
  departments: 2,
  programs: 3,
  courses: 4,
};
const SECOND: Holding = {
  students: 5,
  staff: 3,
  faculties: 2,
  departments: 3,
  programs: 5,
  courses: 7,
};
const BOTH: Holding = {
  students: 7,
  staff: 4,
  faculties: 3,
  departments: 5,
  programs: 8,
  courses: 11,
};
const NOTHING: Holding = {
  students: 0,
  staff: 0,
  faculties: 0,
  departments: 0,
  programs: 0,
  courses: 0,
};

let tenant: string;
let first: string;
let second: string;
let foreignSchool: string;

async function newTenant(): Promise<string> {
  const id = randomUUID();
  await prisma.tenants.create({
    data: {
      id,
      name: `Institution ${id}`,
      type: 'university',
      slug: id,
      country_code: 'KE',
    },
  });
  return id;
}

/** A school leaf and its one profile must appear in the same transaction. */
async function newSchool(tenantId: string): Promise<string> {
  const id = randomUUID();
  await prisma.$transaction(async (tx) => {
    await tx.organizations.create({
      data: { id, tenant_id: tenantId, name: 'School', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id: tenantId, organization_id: id, name: 'School' },
    });
  });
  return id;
}

async function newStaff(tenantId: string, schoolId: string): Promise<void> {
  const userId = randomUUID();
  await prisma.public_users.create({
    data: {
      id: userId,
      tenant_id: tenantId,
      email: `${userId}@example.test`,
      first_name: 'Test',
      last_name: 'Staff',
    },
  });
  await prisma.staff.create({
    data: {
      tenant_id: tenantId,
      organization_id: schoolId,
      user_id: userId,
      staff_number: userId,
      employee_type: 'teacher',
      designation: 'Lecturer',
      gender: 'female',
      phone: '0700000000',
      hire_date: new Date('2026-01-01T00:00:00.000Z'),
      employment_status: 'active',
    },
  });
}

/** Seeds exactly `holding` rows of every counted kind into one school. */
async function fill(tenantId: string, schoolId: string, holding: Holding) {
  for (let i = 0; i < holding.students; i += 1) {
    await prisma.students.create({
      data: {
        tenant_id: tenantId,
        organization_id: schoolId,
        admission_number: randomUUID(),
        first_name: 'Test',
        last_name: 'Student',
        current_status: 'active',
      },
    });
  }
  for (let i = 0; i < holding.staff; i += 1) {
    await newStaff(tenantId, schoolId);
  }
  const faculties: string[] = [];
  for (let i = 0; i < holding.faculties; i += 1) {
    const faculty = await prisma.faculties.create({
      data: {
        tenant_id: tenantId,
        organization_id: schoolId,
        faculty_name: `Faculty ${i}`,
        faculty_code: randomUUID(),
      },
    });
    faculties.push(faculty.id);
  }
  const departments: string[] = [];
  for (let i = 0; i < holding.departments; i += 1) {
    const department = await prisma.academic_departments.create({
      data: {
        tenant_id: tenantId,
        faculty_id: faculties[i % faculties.length],
        name: `Department ${i}`,
        code: randomUUID(),
      },
    });
    departments.push(department.id);
  }
  for (let i = 0; i < holding.programs; i += 1) {
    await prisma.academic_programs.create({
      data: {
        tenant_id: tenantId,
        department_id: departments[i % departments.length],
        name: `Programme ${i}`,
        code: randomUUID(),
        program_type: 'bachelor',
        duration_years: 4,
        total_credits: 120,
      },
    });
  }
  // FR-024: the course figure counts the school's current publication.
  await prisma.tertiary_catalogue_publications.create({
    data: {
      tenant_id: tenantId,
      organization_id: schoolId,
      publication_version: 1,
      item_count: holding.courses,
      manifest: Array.from({ length: holding.courses }, (_, i) => ({
        kind: 'course',
        id: `C${i}`,
        reviewed: true,
        depends_on: [],
      })),
      intent_id: randomUUID(),
      actor_id: randomUUID(),
    },
  });
}

/** `schools` null = an institution-wide caller. */
function stats(tenantId: string, schools: readonly string[] | null) {
  return new UniversityDashboardService(prisma).getVCStats(tenantId, schools);
}

beforeAll(async () => {
  server = spawn(process.execPath, [SERVER], {
    stdio: ['pipe', 'pipe', 'inherit'],
    env: {
      ...process.env,
      RELEASE_AUTHORITY_PGLITE_PROFILE: 'boot-sign-in',
      MIGRATIONS_DIR: join(REPO, 'supabase/migrations'),
      PGLITE_REPLAY_MODULE: join(
        REPO,
        'scripts/lib/pglite-whole-chain-replay.mjs',
      ),
    },
  });
  const port = await new Promise<number>((done, fail) => {
    server.once('exit', () => fail(new Error('PGlite server exited early')));
    createInterface({ input: server.stdout! }).once('line', (line) =>
      done((JSON.parse(line) as { port: number }).port),
    );
  });
  process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${port}/postgres`;
  process.env.PG_POOL_MAX = '1';
  prisma = new PrismaService();
  await prisma.$connect();

  tenant = await newTenant();
  first = await newSchool(tenant);
  second = await newSchool(tenant);
  await fill(tenant, first, FIRST);
  await fill(tenant, second, SECOND);
  const other = await newTenant();
  foreignSchool = await newSchool(other);
  await fill(other, foreignSchool, FIRST);
});

afterAll(async () => {
  await prisma?.$disconnect();
  server.removeAllListeners('exit');
  const closed = new Promise<void>((done) => server.once('exit', () => done()));
  server.stdin!.end();
  await closed;
});

describe('vice-chancellor statistics on the migration chain (INV-TENANCY-013)', () => {
  it.each(Object.keys(FIRST) as Array<keyof Holding>)(
    'INV-TENANCY-013 a school-bound caller counts only its school: %s',
    async (figure) => {
      await expect(stats(tenant, [first])).resolves.toHaveProperty(
        figure,
        FIRST[figure],
      );
      await expect(stats(tenant, [second])).resolves.toHaveProperty(
        figure,
        SECOND[figure],
      );
    },
  );

  it('INV-TENANCY-013 an institution-wide caller counts every school of its own institution only', async () => {
    await expect(stats(tenant, null)).resolves.toEqual(BOTH);
    await expect(stats(tenant, [first, second])).resolves.toEqual(BOTH);
  });

  it("INV-TENANCY-013 an empty scope and another institution's school count nothing", async () => {
    await expect(stats(tenant, [])).resolves.toEqual(NOTHING);
    await expect(stats(tenant, [foreignSchool])).resolves.toEqual(NOTHING);
  });
});
