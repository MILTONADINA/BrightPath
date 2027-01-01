import { deleteDepartmentLocked } from './university-department-delete.helper';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import request from 'supertest';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { carryRequest } from '../auth/role-grants/session-second-factor';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SupabaseService } from '../supabase/supabase.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityModule } from './university.module';

/*
 * Feature 88 FR-025 over HTTP: the real UniversityModule, its real guard, the
 * real PrismaService and PGlite holding the whole migration chain. Stubbed:
 * SupabaseGuard (who is signed in) and the provider's session-elevation read.
 * Grant rows are seeded directly (bar point 4 is not proven here).
 */
const REPO = resolve(__dirname, '../../..');
const BASE = '/university/course-catalogue';
const DRAFT = 'university.course.draft';
const PUBLISH = 'university.course.publish';

jest.setTimeout(300_000);

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let secondFactor = true;

beforeAll(async () => {
  process.env.MIGRATIONS_DIR = join(REPO, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = join(
    REPO,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  prisma = db.prisma;
  // The provider-owned elevation record; PGlite has no provider.
  // Every other raw read, the row locks among them, runs for real.
  const rawRead = prisma.$queryRaw as (...args: unknown[]) => unknown;
  jest.spyOn(prisma, '$queryRaw').mockImplementation(function (
    this: unknown,
    ...args: unknown[]
  ) {
    const query = args[0] as readonly string[] | { strings: string[] };
    const text = ('strings' in query ? query.strings : query).join('?');
    if (!text.includes('auth_mfa_elevations')) return rawRead.apply(this, args);
    return Promise.resolve([
      {
        factor_id: secondFactor ? 'f' : null,
        elevated_at: secondFactor ? new Date() : null,
        principal_epoch: secondFactor ? 0 : null,
        has_verified_factor: true,
      },
    ]);
  } as never);

  const module = await Test.createTestingModule({
    imports: [UniversityModule],
  })
    .useMocker((token) => {
      if (token === ConfigService) return { get: () => undefined };
      return typeof token === 'function' ? {} : undefined;
    })
    .overrideProvider(EncryptionService)
    .useValue({})
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SupabaseService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        req.user = {
          sub: req.headers['x-person'],
          tenant_id: req.headers['x-tenant'],
          sessionId: 's-1',
          ...(req.headers['x-support'] && {
            actorSub: randomUUID(),
            impersonationSessionId: randomUUID(),
          }),
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  // AppModule carries the request for the live reads behind the lock.
  app.use(carryRequest);
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
});

beforeEach(() => {
  secondFactor = true;
});

interface School {
  tenant: string;
  id: string;
  department: string;
}

async function newTenant(): Promise<string> {
  const id = randomUUID();
  await prisma.tenants.create({
    data: {
      id,
      name: `Institution ${id}`,
      type: 'university',
      slug: id,
      country_code: 'KE',
      subscription_status: 'active',
    },
  });
  return id;
}

async function newDepartment(tenant: string, school: string) {
  const faculty = await prisma.faculties.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      faculty_name: 'Faculty',
      faculty_code: randomUUID(),
    },
  });
  const department = await prisma.academic_departments.create({
    data: {
      tenant_id: tenant,
      faculty_id: faculty.id,
      name: 'Department',
      code: randomUUID(),
    },
  });
  return department.id;
}

async function newSchool(tenant: string): Promise<School> {
  const id = randomUUID();
  await prisma.$transaction(async (tx) => {
    await tx.organizations.create({
      data: { id, tenant_id: tenant, name: 'School', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id: tenant, organization_id: id, name: 'School' },
    });
  });
  return { tenant, id, department: await newDepartment(tenant, id) };
}

async function grantRow(
  school: School,
  principal: string,
  over: { role?: string; operations?: string[] },
) {
  await prisma.access_grants.create({
    data: {
      tenant_id: school.tenant,
      organization_id: school.id,
      scope_kind: 'SCHOOL',
      principal_id: principal,
      role: over.role ?? null,
      operations: over.operations ?? [...ROLE_CAPABILITIES.teacher],
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      effective_from: new Date('2026-01-01T00:00:00.000Z'),
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: 'seed',
      grant_key: randomUUID(),
    },
  });
}

/** A staff member of the school who holds only stored grants, no user_roles. */
async function person(school: School, ...duties: string[]): Promise<string> {
  const id = randomUUID();
  const email = `${id}@example.test`;
  await prisma.$executeRaw`insert into auth.users (id, email) values (${id}::uuid, ${email})`;
  await prisma.public_users.upsert({
    where: { id },
    create: {
      id,
      tenant_id: school.tenant,
      email,
      first_name: 'Test',
      last_name: 'Person',
    },
    update: { tenant_id: school.tenant },
  });
  await prisma.profiles.upsert({
    where: { id },
    create: { id, tenant_id: school.tenant, status: 'active' },
    update: { tenant_id: school.tenant, status: 'active' },
  });
  await grantRow(school, id, { role: 'teacher' });
  if (duties.length) await grantRow(school, id, { operations: duties });
  return id;
}

function as(school: School, who: string, extra: Record<string, string> = {}) {
  const headers = { 'x-person': who, 'x-tenant': school.tenant, ...extra };
  const server = () => request(app.getHttpServer());
  return {
    get: (path: string) => server().get(`${BASE}${path}`).set(headers),
    post: (path: string, body: object = {}) =>
      server().post(`${BASE}${path}`).set(headers).send(body),
    put: (path: string, body: object) =>
      server().put(`${BASE}${path}`).set(headers).send(body),
  };
}

const fields = (code: string, name = 'Programming', credits = 3) => ({
  code,
  name,
  credits,
});
const newDraft = (school: School, code: string) => ({
  ...fields(code),
  intent_id: randomUUID(),
  department_id: school.department,
});

async function world() {
  const tenant = await newTenant();
  const school = await newSchool(tenant);
  const author = await person(school, DRAFT);
  const publisher = await person(school, PUBLISH);
  return { tenant, school, author, publisher };
}

async function published(
  school: School,
  author: string,
  publisher: string,
  code: string,
) {
  const draft = await as(school, author)
    .post('/drafts', newDraft(school, code))
    .expect(201);
  await as(school, publisher)
    .post(`/drafts/${draft.body.id}/publish`, { expected_revision: 1 })
    .expect(200);
  return draft.body.course_id as string;
}

const figure = async (school: School) =>
  (
    await new UniversityDashboardService(prisma).getVCStats(school.tenant, [
      school.id,
    ])
  ).courses;

const legacy = (school: School, code: string) =>
  prisma.university_courses.create({
    data: {
      tenant_id: school.tenant,
      department_id: school.department,
      code,
      name: 'Legacy',
      credits: 4,
    },
  });

describe('FR-025 university course writer', () => {
  it('FR-025-AC1 a grant-only drafter drafts and edits; no course exists yet', async () => {
    const { school, author } = await world();
    const sent = newDraft(school, 'CSC101');
    const draft = await as(school, author).post('/drafts', sent).expect(201);
    const replay = await as(school, author).post('/drafts', sent).expect(201);
    expect(replay.body.id).toBe(draft.body.id);
    const edited = await as(school, author)
      .put(`/drafts/${draft.body.id}`, {
        ...fields('CSC101', 'Programming I'),
        expected_revision: 1,
      })
      .expect(200);
    expect(edited.body).toMatchObject({ revision: 2, name: 'Programming I' });
    await as(school, author)
      .put(`/drafts/${draft.body.id}`, {
        ...fields('CSC101'),
        expected_revision: 1,
      })
      .expect(409);
    const departments = await as(school, author)
      .get('/departments')
      .expect(200);
    expect(departments.body.items.map((d: { id: string }) => d.id)).toEqual([
      school.department,
    ]);
    await expect(
      prisma.university_courses.count({ where: { tenant_id: school.tenant } }),
    ).resolves.toBe(0);
  });

  it('FR-025-AC1 refuses no grant, a role label, a sibling holder, a support session and no second factor', async () => {
    const { tenant, school, author } = await world();
    const sibling = await newSchool(tenant);
    const none = await person(school);
    const elsewhere = await person(sibling, DRAFT);
    const labelled = await person(school);
    await prisma.user_roles.create({
      data: {
        tenant_id: tenant,
        user_id: labelled,
        organization_id: school.id,
        role: 'school_admin',
      },
    });
    for (const who of [none, labelled]) {
      await as(school, who).post('/drafts', newDraft(school, 'X1')).expect(403);
      await as(school, who).get('/courses').expect(403);
    }
    // The sibling's holder names this school's department: not found.
    await as(school, elsewhere)
      .post('/drafts', newDraft(school, 'X1'))
      .expect(404);
    await as(school, author, { 'x-support': '1' })
      .post('/drafts', newDraft(school, 'X1'))
      .expect(403);
    await as(school, author, { 'x-support': '1' }).get('/courses').expect(403);
    secondFactor = false;
    await as(school, author)
      .post('/drafts', newDraft(school, 'X1'))
      .expect(403);
    await expect(
      prisma.university_course_versions.count({
        where: { tenant_id: tenant },
      }),
    ).resolves.toBe(0);
  });

  it('FR-025-AC2 a second person publishes; the drafter and an editor cannot', async () => {
    const { school, author, publisher } = await world();
    const both = await person(school, DRAFT, PUBLISH);
    const draft = await as(school, author)
      .post('/drafts', newDraft(school, 'CSC201'))
      .expect(201);
    const publish = `/drafts/${draft.body.id}/publish`;
    await as(school, author)
      .post(publish, { expected_revision: 1 })
      .expect(403);
    await as(school, both)
      .put(`/drafts/${draft.body.id}`, {
        ...fields('CSC201'),
        expected_revision: 1,
      })
      .expect(200);
    const refused = await as(school, both)
      .post(publish, { expected_revision: 2 })
      .expect(403);
    expect(refused.body.code).toBe('COURSE_PUBLISHER_IS_DRAFTER');
    await as(school, publisher)
      .post(publish, { expected_revision: 1 })
      .expect(409);
    await as(school, publisher)
      .post(publish, { expected_revision: 2 })
      .expect(200);
    await as(school, publisher)
      .post(publish, { expected_revision: 2 })
      .expect(200);
    await expect(
      prisma.university_courses.findUnique({
        where: { id: draft.body.course_id },
      }),
    ).resolves.toMatchObject({ code: 'CSC201', tenant_id: school.tenant });
  });

  it('FR-025-AC3 a legacy course keeps its id; a new version replaces it only when published', async () => {
    const { school, author, publisher } = await world();
    const old = await legacy(school, 'OLD100');
    const draft = await as(school, author)
      .post('/drafts', {
        ...fields('OLD100', 'Renamed', 5),
        intent_id: randomUUID(),
        course_id: old.id,
      })
      .expect(201);
    expect(draft.body).toMatchObject({ course_id: old.id, version: 2 });
    await expect(
      prisma.university_courses.findUnique({ where: { id: old.id } }),
    ).resolves.toEqual(old);
    await as(school, publisher)
      .post(`/drafts/${draft.body.id}/publish`, { expected_revision: 1 })
      .expect(200);
    await expect(
      prisma.university_courses.findUnique({ where: { id: old.id } }),
    ).resolves.toMatchObject({ name: 'Renamed', credits: 5 });
    await expect(
      prisma.university_course_versions.findMany({
        where: { course_id: old.id },
        orderBy: { version: 'asc' },
        select: { version: true, name: true, credits: true, state: true },
      }),
    ).resolves.toEqual([
      { version: 1, name: 'Legacy', credits: 4, state: 'published' },
      { version: 2, name: 'Renamed', credits: 5, state: 'published' },
    ]);
    const list = await as(school, author).get('/courses').expect(200);
    expect(list.body.items).toMatchObject([{ id: old.id, version: 2 }]);
    expect(list.body.counts).toEqual({ published: 1, drafts: 0, retired: 0 });
  });

  it('FR-025-AC4 retiring keeps sections and enrolments and takes no new version', async () => {
    const { school, author, publisher } = await world();
    const course = await published(school, author, publisher, 'CSC301');
    const year = await prisma.academic_years.create({
      data: {
        tenant_id: school.tenant,
        name: '2026',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
        status: 'active',
      },
    });
    const section = await prisma.course_sections.create({
      data: {
        tenant_id: school.tenant,
        course_id: course,
        academic_year_id: year.id,
        semester: '1',
        section_number: 'A',
      },
    });
    const learner = await prisma.students.create({
      data: {
        tenant_id: school.tenant,
        organization_id: school.id,
        admission_number: randomUUID(),
        first_name: 'Test',
        last_name: 'Learner',
      },
    });
    await prisma.course_enrollments.create({
      data: {
        tenant_id: school.tenant,
        section_id: section.id,
        student_id: learner.id,
      },
    });
    await as(school, author).post(`/courses/${course}/retire`).expect(403);
    await as(school, publisher).post(`/courses/${course}/retire`).expect(200);
    await as(school, publisher).post(`/courses/${course}/retire`).expect(200);
    await expect(figure(school)).resolves.toBe(0);
    await expect(
      prisma.course_enrollments.count({ where: { section_id: section.id } }),
    ).resolves.toBe(1);
    await as(school, author)
      .post('/drafts', {
        ...fields('CSC301'),
        intent_id: randomUUID(),
        course_id: course,
      })
      .expect(409);
  });

  it('FR-025-AC5 one code per school among live courses and drafts', async () => {
    const { tenant, school, author, publisher } = await world();
    const sibling = await newSchool(tenant);
    const siblingAuthor = await person(sibling, DRAFT);
    const course = await published(school, author, publisher, 'MAT_1');
    const taken = await as(school, author)
      .post('/drafts', newDraft(school, 'mat_1'))
      .expect(409);
    expect(taken.body.code).toBe('COURSE_CODE_IN_USE');
    // `_` is a character of the code, not a wildcard.
    await as(school, author)
      .post('/drafts', newDraft(school, 'MATx1'))
      .expect(201);
    await as(sibling, siblingAuthor)
      .post('/drafts', newDraft(sibling, 'MAT_1'))
      .expect(201);
    await as(school, publisher).post(`/courses/${course}/retire`).expect(200);
    await as(school, author)
      .post('/drafts', newDraft(school, 'MAT_1'))
      .expect(201);
  });

  it('FR-025-AC6 one figure: published not retired, once each; drafts and retired apart', async () => {
    const { tenant, school, author, publisher } = await world();
    const sibling = await newSchool(tenant);
    await legacy(sibling, 'SIB1');
    await legacy(school, 'LEG1');
    await published(school, author, publisher, 'PUB1');
    const gone = await published(school, author, publisher, 'PUB2');
    await as(school, publisher).post(`/courses/${gone}/retire`).expect(200);
    await as(school, author)
      .post('/drafts', newDraft(school, 'DRF1'))
      .expect(201);
    const list = await as(school, publisher).get('/courses').expect(200);
    expect(list.body.counts).toEqual({ published: 2, drafts: 1, retired: 1 });
    expect(list.body.items).toHaveLength(3);
    const drafts = await as(school, publisher).get('/drafts').expect(200);
    expect(drafts.body.items).toMatchObject([
      { code: 'DRF1', written_by_me: false },
    ]);
    await expect(figure(school)).resolves.toBe(2);
  });
});

describe('FR-025 a department with course versions', () => {
  it('FR-025-AC8 is refused with the number and nothing is deleted; an empty one still deletes', async () => {
    const { tenant, school, author } = await world();
    await as(school, author)
      .post('/drafts', newDraft(school, 'DEL101'))
      .expect(201);
    const where = { department_id: school.department };

    await expect(
      deleteDepartmentLocked(prisma, tenant, school.department, () =>
        Promise.resolve([school.id]),
      ),
    ).rejects.toThrow('1 course versions) is kept');
    await expect(
      prisma.university_course_versions.count({ where }),
    ).resolves.toBe(1);
    await expect(
      prisma.academic_departments.count({
        where: { id: school.department, tenant_id: tenant },
      }),
    ).resolves.toBe(1);

    const empty = await newDepartment(tenant, school.id);
    await expect(
      deleteDepartmentLocked(prisma, tenant, empty, () =>
        Promise.resolve([school.id]),
      ),
    ).resolves.toMatchObject({ success: true });
  });
});

describe('FR-025 moved departments and discarded drafts', () => {
  it('FR-025-AC11 racing and replayed creates cannot resurrect a discarded intent', async () => {
    const { tenant, school, author } = await world();
    const sent = newDraft(school, 'ONCE');
    const create = () => as(school, author).post('/drafts', sent);
    const draft = await create().expect(201);
    const [retry] = await Promise.all([
      create(),
      as(school, author).post(`/drafts/${draft.body.id}/discard`).expect(200),
    ]);
    expect([201, 409]).toContain(retry.status);
    if (retry.status === 201) expect(retry.body.id).toBe(draft.body.id);
    const refused = await create().expect(409);
    expect(JSON.stringify(refused.body)).toContain('draft was discarded');
    await expect(
      prisma.university_course_versions.count({ where: { tenant_id: tenant } }),
    ).resolves.toBe(0);
    await expect(
      prisma.audit_logs.count({
        where: { tenant_id: tenant, action: 'university.course.draft_created' },
      }),
    ).resolves.toBe(1);
  });

  it('FR-025-AC12 retirement cannot erase another school’s open version', async () => {
    const { tenant, school, author, publisher } = await world();
    const course = await published(school, author, publisher, 'MOV2');
    const next = await as(school, author)
      .post('/drafts', {
        ...fields('MOV2'),
        intent_id: randomUUID(),
        course_id: course,
      })
      .expect(201);
    const sibling = await newSchool(tenant);
    const other = await person(sibling, PUBLISH);
    const target = await prisma.academic_departments.findFirstOrThrow({
      where: { id: sibling.department, tenant_id: tenant },
    });
    await prisma.academic_departments.update({
      where: { id: school.department, tenant_id: tenant },
      data: { faculty_id: target.faculty_id },
    });
    const res = await as(sibling, other)
      .post(`/courses/${course}/retire`)
      .expect(409);
    expect(JSON.stringify(res.body)).toContain(
      'open draft from another school',
    );
    await expect(
      prisma.university_course_versions.count({
        where: {
          tenant_id: tenant,
          organization_id: school.id,
          id: next.body.id,
          state: 'draft',
        },
      }),
    ).resolves.toBe(1);
    await expect(
      prisma.university_courses.count({
        where: { tenant_id: tenant, id: course, retired_at: null },
      }),
    ).resolves.toBe(1);
    await expect(
      prisma.audit_logs.count({
        where: { tenant_id: tenant, action: 'university.course.retired' },
      }),
    ).resolves.toBe(0);
  });

  it('FR-025-AC9 a draft of a department that moved school is neither edited nor published', async () => {
    const { tenant, school, author, publisher } = await world();
    const draft = await as(school, author)
      .post('/drafts', newDraft(school, 'MOV101'))
      .expect(201);
    const sibling = await newSchool(tenant);
    const target = await prisma.academic_departments.findFirstOrThrow({
      where: { id: sibling.department, tenant_id: tenant },
      select: { faculty_id: true },
    });
    await prisma.academic_departments.update({
      where: { id: school.department, tenant_id: tenant },
      data: { faculty_id: target.faculty_id },
    });

    const edit = await as(school, author)
      .put(`/drafts/${draft.body.id}`, {
        ...fields('MOV101', 'Renamed'),
        expected_revision: 1,
      })
      .expect(409);
    const publish = await as(school, publisher)
      .post(`/drafts/${draft.body.id}/publish`, { expected_revision: 1 })
      .expect(409);
    for (const res of [edit, publish])
      expect(JSON.stringify(res.body)).toContain('has moved');
    await expect(
      prisma.university_courses.count({
        where: { id: draft.body.course_id, tenant_id: tenant },
      }),
    ).resolves.toBe(0);
  });

  it('FR-025-AC10 the author discards a draft of a new course; its code and department are free', async () => {
    const { tenant, school, author, publisher } = await world();
    const draft = await as(school, author)
      .post('/drafts', newDraft(school, 'DIS101'))
      .expect(201);
    const discard = `/drafts/${draft.body.id}/discard`;
    const colleague = await person(school, DRAFT);
    const edited = await as(school, colleague)
      .put(`/drafts/${draft.body.id}`, {
        ...fields('DIS101'),
        expected_revision: 1,
      })
      .expect(200);
    expect(edited.body).toMatchObject({
      written_by_me: true,
      can_discard: false,
    });
    expect(draft.body.can_discard).toBe(true);
    await as(school, colleague).post(discard, {}).expect(403);
    await as(school, publisher).post(discard, {}).expect(403);

    const gone = await as(school, author).post(discard, {}).expect(200);
    expect(gone.body).toEqual({ id: draft.body.id, state: 'discarded' });
    await expect(
      prisma.university_course_versions.count({
        where: { id: draft.body.id, tenant_id: tenant },
      }),
    ).resolves.toBe(0);
    await expect(
      prisma.audit_logs.count({
        where: {
          tenant_id: tenant,
          action: 'university.course.draft_discarded',
        },
      }),
    ).resolves.toBe(1);
    await as(school, author).post(discard, {}).expect(409);
    const again = await as(school, author)
      .post('/drafts', newDraft(school, 'DIS101'))
      .expect(201);
    await as(school, author)
      .post(`/drafts/${again.body.id}/discard`, {})
      .expect(200);
    await expect(
      deleteDepartmentLocked(prisma, tenant, school.department, () =>
        Promise.resolve([school.id]),
      ),
    ).resolves.toMatchObject({ success: true });
  });

  it('FR-025-AC10 a new version of an existing course is not discarded', async () => {
    const { school, author, publisher } = await world();
    const courseId = await published(school, author, publisher, 'DIS201');
    const next = await as(school, author)
      .post('/drafts', {
        ...fields('DIS201'),
        intent_id: randomUUID(),
        course_id: courseId,
      })
      .expect(201);
    await as(school, author)
      .post(`/drafts/${next.body.id}/discard`, {})
      .expect(409);
  });
});

// Last in the file: the test server drops the connection after this refusal.
describe('FR-025 the department key of the version history', () => {
  it('FR-025-AC8 refuses a direct delete of a department with course versions', async () => {
    const { tenant, school, author } = await world();
    await as(school, author)
      .post('/drafts', newDraft(school, 'KEY101'))
      .expect(201);
    await expect(
      prisma.academic_departments.deleteMany({
        where: { id: school.department, tenant_id: tenant },
      }),
    ).rejects.toThrow();
  });
});
