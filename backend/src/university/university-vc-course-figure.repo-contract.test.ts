import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogueManifestKind } from './dto/tertiary-catalogue-publication.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import { UniversityCataloguePublicationService } from './university-catalogue-publication.service';
import { UniversityCourseDraftService } from './university-course-draft.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityDepartmentsMutationsService } from './university-departments-mutations.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityFacultyCreateService } from './university-faculty-create.service';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityRegistrarDashboardService } from './university-registrar-dashboard.service';
import { UniversityController } from './university.controller';
import { UniversityService } from './university.service';

/*
 * FR-024 on real PostgreSQL semantics: PGlite holding the whole committed
 * migration chain, served over the wire protocol, so the real PrismaService,
 * the real course-draft and catalogue-publication writers and the real
 * vice-chancellor read run unmodified. The server is the existing whole-chain
 * profile of release-authority-pglite.server.mjs. This file reads supabase/,
 * so it is a repo-contract test (gate [84]).
 *
 * The drafting setup doubles the capability source (production reads stored
 * school grants, which this file does not seed) and seeds the load policy row
 * directly. Neither is on the path of the vice-chancellor read or its route.
 */
const REPO = resolve(__dirname, '../../..');
const SERVER = join(
  __dirname,
  '../release-authority/testing/release-authority-pglite.server.mjs',
);

jest.setTimeout(300_000);

class CurriculumEditorGrant extends TertiaryCapabilityGrants {
  has(
    _context: UniversityAuthorizationContext,
    capability: string,
  ): Promise<boolean> {
    return Promise.resolve(capability === 'CURRICULUM_EDIT');
  }
}

let server: ChildProcess;
let prisma: PrismaService;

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
});

afterAll(async () => {
  await prisma?.$disconnect();
  server.removeAllListeners('exit');
  const closed = new Promise<void>((done) => server.once('exit', () => done()));
  server.stdin!.end();
  await closed;
});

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

async function newSchool(tenantId: string): Promise<string> {
  // A school leaf and its one profile must appear in the same transaction.
  const id = randomUUID();
  await prisma.$transaction(async (tx) => {
    await tx.organizations.create({
      data: { id, tenant_id: tenantId, name: 'School', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id: tenantId, organization_id: id, name: 'School' },
    });
  });
  await prisma.tertiary_registration_policies.create({
    data: {
      tenant_id: tenantId,
      organization_id: id,
      version: 1,
      load_limits: { credit: 30 },
      effective_from: new Date('2026-01-01T00:00:00.000Z'),
    },
  });
  return id;
}

/** A real user row: the writers' audit rows reference it. */
async function actor(
  tenantId: string,
  role: string,
): Promise<UniversityAuthorizationContext> {
  const userId = randomUUID();
  await prisma.public_users.create({
    data: {
      id: userId,
      tenant_id: tenantId,
      email: `${userId}@example.test`,
      first_name: 'Test',
      last_name: 'Actor',
    },
  });
  return {
    tenantId,
    userId,
    roleRows: [{ role, organization_id: null }],
    organizationScope: { tenantWide: true, organizationIds: [] },
  };
}

async function draft(tenantId: string, schoolId: string, keys: string[]) {
  const service = new UniversityCourseDraftService(
    prisma,
    new CurriculumEditorGrant(),
  );
  const editor = await actor(tenantId, 'registrar');
  for (const key of keys) {
    await service.createVersion(editor, {
      intent_id: randomUUID(),
      organization_id: schoolId,
      course_key: key,
      base_version: 0,
      load_units: { credit: 3 },
    });
  }
}

async function publish(tenantId: string, schoolId: string, keys: string[]) {
  await new UniversityCataloguePublicationService(prisma).publish(
    await actor(tenantId, 'vice_chancellor'),
    {
      intent_id: randomUUID(),
      organization_id: schoolId,
      items: keys.map((id) => ({
        kind: CatalogueManifestKind.COURSE,
        id,
        reviewed: true,
        depends_on: [],
      })),
    },
  );
}

/** `schools` null = an institution-wide caller. */
async function courses(
  tenantId: string,
  schools: readonly string[] | null = null,
): Promise<number> {
  const stats = await new UniversityDashboardService(prisma).getVCStats(
    tenantId,
    schools,
  );
  return stats.courses;
}

describe('vice-chancellor course figure on the migration chain (FR-024)', () => {
  it('counts the courses a school published, not the drafts it did not', async () => {
    const tenant = await newTenant();
    const school = await newSchool(tenant);
    await draft(tenant, school, ['CS101', 'CS102', 'CS103']);
    await expect(courses(tenant)).resolves.toBe(0);

    await publish(tenant, school, ['CS101', 'CS102']);

    await expect(courses(tenant)).resolves.toBe(2);
  });

  it('counts only the current publication of each school and sums the schools', async () => {
    const tenant = await newTenant();
    const first = await newSchool(tenant);
    const second = await newSchool(tenant);
    await draft(tenant, first, ['BIO101', 'BIO102', 'BIO103']);
    await draft(tenant, second, ['BIO101']);
    await publish(tenant, first, ['BIO101', 'BIO102', 'BIO103']);
    await publish(tenant, second, ['BIO101']);
    await expect(courses(tenant)).resolves.toBe(4);

    await publish(tenant, first, ['BIO102']);

    await expect(courses(tenant)).resolves.toBe(2);
  });

  it('counts only the schools a school-bound caller covers', async () => {
    const tenant = await newTenant();
    const first = await newSchool(tenant);
    const second = await newSchool(tenant);
    await draft(tenant, first, ['ENG101', 'ENG102']);
    await draft(tenant, second, ['ENG101']);
    await publish(tenant, first, ['ENG101', 'ENG102']);
    await publish(tenant, second, ['ENG101']);
    const foreignTenant = await newTenant();
    const foreign = await newSchool(foreignTenant);
    await draft(foreignTenant, foreign, ['ENG900']);
    await publish(foreignTenant, foreign, ['ENG900']);

    await expect(courses(tenant, [first])).resolves.toBe(2);
    await expect(courses(tenant, [second])).resolves.toBe(1);
    await expect(courses(tenant, [first, second])).resolves.toBe(3);
    await expect(courses(tenant, [])).resolves.toBe(0);
    await expect(courses(tenant, [foreign])).resolves.toBe(0);
    await expect(courses(tenant)).resolves.toBe(3);
  });

  it('counts manifest items of kind course only', async () => {
    const tenant = await newTenant();
    const school = await newSchool(tenant);
    await prisma.tertiary_catalogue_publications.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        publication_version: 1,
        item_count: 3,
        manifest: [
          { kind: 'programme', id: 'BSC', reviewed: true, depends_on: [] },
          { kind: 'department', id: 'MTH', reviewed: true, depends_on: [] },
          { kind: 'course', id: 'MTH101', reviewed: true, depends_on: [] },
        ],
        intent_id: randomUUID(),
        actor_id: randomUUID(),
      },
    });

    await expect(courses(tenant)).resolves.toBe(1);
  });

  it('neither counts nor changes an old university_courses row', async () => {
    const tenant = await newTenant();
    const school = await newSchool(tenant);
    const faculty = await prisma.faculties.create({
      data: {
        tenant_id: tenant,
        organization_id: school,
        faculty_name: 'Science',
        faculty_code: 'SCI',
      },
    });
    const department = await prisma.academic_departments.create({
      data: {
        tenant_id: tenant,
        faculty_id: faculty.id,
        name: 'Physics',
        code: 'PHY',
      },
    });
    const old = await prisma.university_courses.create({
      data: {
        tenant_id: tenant,
        department_id: department.id,
        code: 'PHY100',
        name: 'Old physics',
      },
    });

    await expect(courses(tenant)).resolves.toBe(0);
    await expect(
      prisma.university_courses.findMany({ where: { tenant_id: tenant } }),
    ).resolves.toEqual([old]);
  });

  it('never counts another institution and reads zero with no publication', async () => {
    const publisher = await newTenant();
    const school = await newSchool(publisher);
    await draft(publisher, school, ['LAW101']);
    await publish(publisher, school, ['LAW101']);
    const other = await newTenant();
    await newSchool(other);

    await expect(courses(publisher)).resolves.toBe(1);
    await expect(courses(other)).resolves.toBe(0);
  });
});

/*
 * GET /university/vc/stats over HTTP: real controller, real RolesGuard, real
 * PrismaService and stored rows. Only SupabaseGuard is replaced, to say who is
 * signed in. The route has no school-grant door, so its admitted callers hold a
 * user_roles row.
 */
describe('GET /university/vc/stats course figure (FR-024)', () => {
  let app: INestApplication;
  let signedIn: { sub: string; tenant_id: string };
  let tenant: string;
  let first: string;
  let second: string;

  /** A live principal of `tenant`, holding no role yet. */
  async function person(): Promise<string> {
    const { userId } = await actor(tenant, 'none');
    await prisma.$executeRaw`INSERT INTO auth.users(id) VALUES (${userId}::uuid)`;
    await prisma.profiles.create({
      data: { id: userId, tenant_id: tenant, full_name: 'Test Person' },
    });
    return userId;
  }

  async function viceChancellor(organizationId: string | null) {
    const userId = await person();
    await prisma.user_roles.create({
      data: {
        user_id: userId,
        tenant_id: tenant,
        organization_id: organizationId,
        role: 'vice_chancellor',
      },
    });
    return userId;
  }

  function get(userId: string) {
    signedIn = { sub: userId, tenant_id: tenant };
    return request(app.getHttpServer()).get('/university/vc/stats');
  }

  beforeAll(async () => {
    tenant = await newTenant();
    first = await newSchool(tenant);
    second = await newSchool(tenant);
    await draft(tenant, first, ['HIS101', 'HIS102']);
    await draft(tenant, second, ['HIS101']);
    await publish(tenant, first, ['HIS101', 'HIS102']);
    await publish(tenant, second, ['HIS101']);

    const moduleRef = await Test.createTestingModule({
      controllers: [UniversityController],
      providers: [
        UniversityService,
        UniversityDashboardService,
        // Not on this route's path.
        { provide: UniversityFacultyService, useValue: {} },
        { provide: UniversityFacultyCreateService, useValue: {} },
        { provide: UniversityDepartmentsService, useValue: {} },
        { provide: UniversityDepartmentsMutationsService, useValue: {} },
        { provide: UniversityRegistrarDashboardService, useValue: {} },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = signedIn;
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('counts every school for an institution-wide role', async () => {
    const response = await get(await viceChancellor(null)).expect(200);

    expect(response.body).toMatchObject({ courses: 3 });
  });

  it('counts its own school only for a school-bound role', async () => {
    const own = await get(await viceChancellor(first)).expect(200);
    const sibling = await get(await viceChancellor(second)).expect(200);

    expect(own.body).toMatchObject({ courses: 2 });
    expect(sibling.body).toMatchObject({ courses: 1 });
  });

  it('refuses a holder of a school grant who has no user_roles row', async () => {
    const userId = await person();
    await prisma.access_grants.create({
      data: {
        tenant_id: tenant,
        scope_kind: 'SCHOOL',
        organization_id: first,
        principal_id: userId,
        role: 'teacher',
        operations: ['CURRICULUM_EDIT'],
        granted_by: randomUUID(),
        effective_from: new Date('2026-01-01T00:00:00.000Z'),
        status: 'ACTIVE',
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID(),
      },
    });

    const response = await get(userId).expect(403);

    expect(response.body).toMatchObject({
      message: 'No roles assigned to this user',
    });
  });
});
