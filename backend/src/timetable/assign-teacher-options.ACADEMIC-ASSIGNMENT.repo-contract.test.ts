// INV-VERIFY-024-TOPOLOGY: who may read is a property of the composed
// application (session, support elevation and grant guard), so the complete
// AppModule is booted with its global guards.
/**
 * Feature 31 FR-047 (BP-ACADEMIC-ASSIGNMENT-001): the choices for assigning a
 * teacher to a class subject.
 *
 * Real: AppModule, PrismaService over a real PostgreSQL (PGlite) holding the
 * whole migration chain, the sign-in, session, support-elevation and grant
 * code. Double: only the identity provider's HTTP API, at the fetch boundary.
 */
import { createHmac, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { configureApp } from '../app-setup';
import {
  ROLE_CAPABILITIES,
  type SchoolRole,
} from '../auth/role-grants/first-school-role.catalogue';
import { PrismaService } from '../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../search/search.service';

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

jest.setTimeout(240_000);

const PROVIDER = 'https://identity.fr047.example';
const ORIGIN = 'https://portal.brightpath.example';
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const JWT_SECRET = 'j'.repeat(40);
const PASSWORD = 'p'.repeat(24);
const BASE = '/api/v1/timetables/assign-teacher/options';

const env = {
  NODE_ENV: 'test',
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'test',
  BFF_SESSION_KEYS: 'test',
  BFF_HANDLE_KEY_TEST: Buffer.alloc(32, 11).toString('base64url'),
  BFF_ENCRYPTION_KEY_TEST: Buffer.alloc(32, 12).toString('base64url'),
  BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 13).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '3600',
  BFF_SETUP_LINK_SECONDS: '3600',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
  AUTH_LOGIN_IDENTIFIER_LIMIT: '10',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '600',
  AUTH_CEREMONY_IDENTIFIER_LIMIT: '10',
  AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_CEREMONY_HASH_KEY: Buffer.alloc(32, 14).toString('base64url'),
  AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: '10',
  AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '60',
  AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '900',
  AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '600',
  AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '900',
  SUPABASE_URL: PROVIDER,
  SUPABASE_ANON_KEY: 'a'.repeat(32),
  SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(32),
  SUPABASE_JWT_SECRET: JWT_SECRET,
  AUTH_JWKS_VALIDATION: 'dual',
  AUTH_HOOK_SECRET: 'h'.repeat(32),
  ENCRYPTION_KEY: 'k'.repeat(40),
  EVENT_FEED_CURSOR_SECRET: 'e'.repeat(48),
  FRONTEND_URL: 'http://localhost:8080',
  CRON_SECRET: 'c'.repeat(48),
  // One person reads the lists many times within a second here.
  THROTTLE_SHORT: '1000',
  THROTTLE_MEDIUM: '1000',
  THROTTLE_LONG: '1000',
};

interface Person {
  id: string;
  email: string;
  providerSession: string;
  factor: string;
  name: string;
}

const person = (first: string): Person => {
  const id = randomUUID();
  return {
    id,
    email: `${first.toLowerCase()}@fr047.example`,
    providerSession: randomUUID(),
    factor: randomUUID(),
    name: `${first} Person`,
  };
};

const PEOPLE = {
  admin: person('Admin'),
  teacher: person('Teacher'),
  revoked: person('Revoked'),
  suspended: person('Suspended'),
  sibling: person('Sibling'),
  foreign: person('Foreign'),
  support: person('Support'),
};

/**
 * HS256 with node:crypto: production keeps one JWT library boundary, and the
 * census that holds it reads this file.
 */
function hs256(claims: object): string {
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({
    ...claims,
    aud: 'authenticated',
    iss: `${PROVIDER}/auth/v1`,
    iat: now,
    exp: now + 600,
  })}`;
  const mac = createHmac('sha256', JWT_SECRET).update(body).digest('base64url');
  return `${body}.${mac}`;
}

/** The claims of the bearer the application sends back to the provider. */
function claimsOf(bearer: string): { sub?: string } {
  const payload = bearer.split('.')[1] ?? 'e30';
  return JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
    sub?: string;
  };
}

const tokens = (who: Person, aal: 'aal1' | 'aal2') => ({
  token_type: 'bearer',
  refresh_token: `refresh-${who.id}-${aal}`,
  access_token: hs256({
    sub: who.id,
    email: who.email,
    role: 'authenticated',
    session_id: who.providerSession,
    aal,
  }),
});

/** The identity provider: password sign-in and one second factor each. */
async function provider(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  if (typeof input !== 'string' || !input.startsWith(`${PROVIDER}/auth/v1/`))
    throw new Error('unexpected network call');
  const path = input.slice(`${PROVIDER}/auth/v1`.length);
  const body = JSON.parse(
    typeof init?.body === 'string' ? init.body : '{}',
  ) as { email?: string };
  const people = Object.values(PEOPLE);
  if (path === '/token?grant_type=password') {
    const who = people.find((p) => p.email === body.email);
    return who
      ? Response.json(tokens(who, 'aal1'))
      : new Response(null, { status: 400 });
  }
  const bearer = new Headers(init?.headers).get('authorization') ?? '';
  const who = people.find((p) => p.id === claimsOf(bearer).sub);
  if (!who) throw new Error(`unexpected provider caller on ${path}`);
  if (path === '/factors')
    return Response.json({
      id: who.factor,
      type: 'totp',
      totp: { uri: `otpauth://totp/BrightPath:staff?secret=${'S'.repeat(16)}` },
    });
  if (path === `/factors/${who.factor}/challenge`)
    return Response.json({ id: randomUUID() });
  if (path === `/factors/${who.factor}/verify`)
    return Response.json(tokens(who, 'aal2'));
  throw new Error(`unexpected provider path ${path}`);
}

describe('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: class subject teacher choices', () => {
  const saved = { ...process.env };
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  const tenant = randomUUID();
  const otherTenant = randomUUID();
  const ids = {
    school: randomUUID(),
    siblingSchool: randomUUID(),
    foreignSchool: randomUUID(),
    east: randomUUID(),
    west: randomUUID(),
    old: randomUUID(),
    siblingSection: randomUUID(),
    foreignSection: randomUUID(),
    maths: randomUUID(),
    science: randomUUID(),
    latin: randomUUID(),
    retired: randomUUID(),
    foreignSubject: randomUUID(),
    eastMaths: randomUUID(),
    eastScience: randomUUID(),
    siblingMaths: randomUUID(),
    oldMaths: randomUUID(),
  };
  const cookies = new Map<string, Record<string, string>>();
  const http = () => request(app.getHttpServer());

  async function school(tenantId: string, id: string) {
    await db.prisma.$executeRaw(Prisma.sql`
      WITH org AS (
        INSERT INTO public.organizations (id, tenant_id, name, type)
        VALUES (${id}::uuid, ${tenantId}::uuid, ${id}, 'school') RETURNING id)
      INSERT INTO public.schools (tenant_id, organization_id, name)
      SELECT ${tenantId}::uuid, id, ${id} FROM org`);
  }

  async function year(tenantId: string, current: boolean) {
    const row = await db.prisma.academic_years.create({
      data: {
        tenant_id: tenantId,
        name: current ? 'Now' : 'Before',
        start_date: new Date(current ? '2026-01-01' : '2025-01-01'),
        end_date: new Date(current ? '2026-12-31' : '2025-12-31'),
        is_current: current,
        status: 'active',
      },
      select: { id: true },
    });
    return row.id;
  }

  async function section(
    tenantId: string,
    organizationId: string,
    yearId: string,
    id: string,
    name: string,
  ) {
    const scope = { tenant_id: tenantId, organization_id: organizationId };
    const suffix = id.slice(0, 8);
    const grade = await db.prisma.grade_levels.create({
      data: {
        ...scope,
        name: `Grade ${suffix}`,
        code: suffix,
        level: 4,
        education_level: 'primary',
      },
      select: { id: true },
    });
    const klass = await db.prisma.classes.create({
      data: {
        ...scope,
        academic_year_id: yearId,
        grade_level_id: grade.id,
        name: `Class ${suffix}`,
      },
      select: { id: true },
    });
    await db.prisma.class_sections.create({
      data: { id, tenant_id: tenantId, class_id: klass.id, name },
    });
  }

  async function account(who: Person, tenantId: string, status = 'active') {
    const [first, last] = who.name.split(' ');
    await db.prisma
      .$executeRaw`INSERT INTO auth.users (id, email) VALUES (${who.id}::uuid, ${who.email})`;
    await db.prisma.profiles.upsert({
      where: { id: who.id },
      create: { id: who.id, tenant_id: tenantId, status },
      update: { tenant_id: tenantId, status },
    });
    await db.prisma.public_users.create({
      data: {
        id: who.id,
        tenant_id: tenantId,
        email: who.email,
        first_name: first,
        last_name: last,
      },
    });
  }

  async function grant(
    who: Person,
    tenantId: string,
    organizationId: string,
    role: SchoolRole,
  ) {
    const row = await db.prisma.access_grants.create({
      data: {
        tenant_id: tenantId,
        scope_kind: 'SCHOOL',
        organization_id: organizationId,
        principal_id: who.id,
        role,
        operations: [...ROLE_CAPABILITIES[role]],
        mfa_condition: 'NONE',
        effective_from: new Date(Date.now() - 60_000),
        status: 'ACTIVE',
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'd'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
      select: { id: true },
    });
    return row.id;
  }

  function keep(who: Person, response: request.Response) {
    const { data } = response.body as { data: { csrfToken: string } };
    cookies.set(who.id, {
      ...BROWSER,
      Cookie: response.get('Set-Cookie')?.[0].split(';')[0] ?? '',
      'X-BP-CSRF': data.csrfToken,
    });
  }

  async function signIn(who: Person) {
    const response = await http()
      .post('/api/v1/auth/web-session/login')
      .set(BROWSER)
      .send({ email: who.email, password: PASSWORD });
    expect(response.status).toBe(200);
    keep(who, response);
  }

  /** Administrators must complete two-step sign-in (OWNER-IDENTITY-001). */
  async function proveSecondFactor(who: Person) {
    const post = (path: string, body: object) =>
      http()
        .post(`/api/v1/auth/web-session/mfa/${path}`)
        .set(cookies.get(who.id) ?? BROWSER)
        .send(body);
    const enrolled = await post('enroll', { intent_id: randomUUID() });
    expect(enrolled.status).toBe(200);
    const { data } = enrolled.body as { data: { factor_ref: string } };
    const verified = await post('verify', {
      factor_ref: data.factor_ref,
      code: '123456',
    });
    expect(verified.status).toBe(200);
    keep(who, verified);
  }

  const get = (who: Person, path: string) =>
    http()
      .get(`${BASE}/${path}`)
      .set(cookies.get(who.id) ?? BROWSER);

  interface Page {
    items: Array<Record<string, unknown>>;
    next_cursor: string | null;
  }

  async function page(path: string): Promise<Page> {
    const response = await get(PEOPLE.admin, path);
    expect([path, response.status]).toEqual([path, 200]);
    return (response.body as { data: Page }).data;
  }

  const column = (result: Page, key: string) =>
    result.items.map((item) => item[key]).sort();

  beforeAll(async () => {
    const root = resolve(__dirname, '../../..');
    process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
    process.env.PGLITE_REPLAY_MODULE = resolve(
      root,
      'scripts/lib/pglite-whole-chain-replay.mjs',
    );
    db = await startReleaseAuthorityDb('boot-sign-in');
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    Object.assign(process.env, env);
    jest.spyOn(global, 'fetch').mockImplementation(provider);

    for (const [id, slug] of [
      [tenant, 'fr047-a'],
      [otherTenant, 'fr047-b'],
    ])
      await db.prisma.tenants.create({
        data: {
          id,
          name: slug,
          type: 'school',
          slug,
          country_code: 'KE',
          status: 'active',
        },
      });
    // The subscription guard runs before the grant guard: the tenant pays.
    await db.prisma.tenant_subscription.create({
      data: { tenant_id: tenant, status: 'active' },
    });
    await school(tenant, ids.school);
    await school(tenant, ids.siblingSchool);
    await school(otherTenant, ids.foreignSchool);
    const now = await year(tenant, true);
    const before = await year(tenant, false);
    const theirs = await year(otherTenant, true);
    await section(tenant, ids.school, now, ids.east, 'East');
    await section(tenant, ids.school, now, ids.west, 'West');
    await section(tenant, ids.school, before, ids.old, 'Old');
    await section(
      tenant,
      ids.siblingSchool,
      now,
      ids.siblingSection,
      'Sibling',
    );
    await section(
      otherTenant,
      ids.foreignSchool,
      theirs,
      ids.foreignSection,
      'Foreign',
    );

    const department = async (organizationId: string) =>
      (
        await db.prisma.departments.create({
          data: {
            tenant_id: tenant,
            organization_id: organizationId,
            name: `Department ${organizationId}`,
          },
          select: { id: true },
        })
      ).id;
    const subject = (
      id: string,
      tenantId: string,
      name: string,
      extra: { department_id?: string; is_active?: boolean } = {},
    ) =>
      db.prisma.subjects.create({
        data: { id, tenant_id: tenantId, name, code: name, ...extra },
      });
    await subject(ids.maths, tenant, 'Maths');
    await subject(ids.science, tenant, 'Science', {
      department_id: await department(ids.school),
    });
    await subject(ids.latin, tenant, 'Latin', {
      department_id: await department(ids.siblingSchool),
    });
    await subject(ids.retired, tenant, 'Retired', { is_active: false });
    await subject(ids.foreignSubject, otherTenant, 'Foreign');

    await account(PEOPLE.admin, tenant);
    await account(PEOPLE.teacher, tenant);
    await account(PEOPLE.revoked, tenant);
    await account(PEOPLE.suspended, tenant, 'suspended');
    await account(PEOPLE.sibling, tenant);
    await account(PEOPLE.support, tenant);
    await account(PEOPLE.foreign, otherTenant);
    await grant(PEOPLE.admin, tenant, ids.school, 'school_administrator');
    await grant(PEOPLE.teacher, tenant, ids.school, 'teacher');
    await grant(PEOPLE.suspended, tenant, ids.school, 'teacher');
    await grant(PEOPLE.sibling, tenant, ids.siblingSchool, 'teacher');
    await grant(PEOPLE.foreign, otherTenant, ids.foreignSchool, 'teacher');
    const ended = await grant(PEOPLE.revoked, tenant, ids.school, 'teacher');
    await db.prisma.access_grant_revocations.create({
      data: {
        tenant_id: tenant,
        organization_id: ids.school,
        grant_id: ended,
        revoked_by: PEOPLE.admin.id,
        revoked_at: new Date(),
        intent_id: randomUUID(),
        request_digest: 'r'.repeat(64),
      },
    });

    const taught = (
      id: string,
      sectionId: string,
      subjectId: string,
      teacherId: string,
      effectiveTo: Date | null = null,
    ) =>
      db.prisma.class_subjects.create({
        data: {
          id,
          tenant_id: tenant,
          class_section_id: sectionId,
          subject_id: subjectId,
          teacher_id: teacherId,
          effective_to: effectiveTo,
        },
      });
    await taught(ids.eastMaths, ids.east, ids.maths, PEOPLE.teacher.id);
    await taught(
      ids.eastScience,
      ids.east,
      ids.science,
      PEOPLE.teacher.id,
      new Date('2026-01-31'),
    );
    await taught(
      ids.siblingMaths,
      ids.siblingSection,
      ids.maths,
      PEOPLE.sibling.id,
    );
    await taught(ids.oldMaths, ids.old, ids.maths, PEOPLE.teacher.id);

    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
      .overrideProvider(SearchService)
      .useValue({})
      .compile();
    app = module.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
    await signIn(PEOPLE.admin);
    await proveSecondFactor(PEOPLE.admin);
    await signIn(PEOPLE.teacher);
    // The support actor's own role row puts it in the two-step population.
    await db.prisma.user_roles.create({
      data: { user_id: PEOPLE.support.id, tenant_id: tenant, role: 'admin' },
    });
    await signIn(PEOPLE.support);
    await proveSecondFactor(PEOPLE.support);
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
    jest.restoreAllMocks();
    process.env = saved;
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: class sections are those of the granted school in the current year', async () => {
    const result = await page('class-sections');
    expect(column(result, 'classId')).toEqual([ids.east, ids.west].sort());
    expect(column(result, 'sectionName')).toEqual(['East', 'West']);
    expect(result.next_cursor).toBeNull();
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: subjects are the active ones the write accepts for that school', async () => {
    const result = await page('subjects');
    expect(column(result, 'subjectId')).toEqual(
      [ids.maths, ids.science].sort(),
    );
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: teachers are live staff of the section school, as account id and name only', async () => {
    const result = await page(`teachers?class_section_id=${ids.east}`);
    expect(column(result, 'userId')).toEqual(
      [PEOPLE.admin.id, PEOPLE.teacher.id].sort(),
    );
    for (const item of result.items)
      expect(Object.keys(item).sort()).toEqual(['displayName', 'userId']);
    expect(column(result, 'displayName')).toEqual([
      'Admin Person',
      'Teacher Person',
    ]);
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: assignments show the current teacher of each class subject in scope', async () => {
    const result = await page('assignments');
    expect(result.items).toEqual([
      {
        id: ids.eastMaths,
        classId: ids.east,
        sectionName: 'East',
        className: `Class ${ids.east.slice(0, 8)}`,
        subjectId: ids.maths,
        subjectName: 'Maths',
        userId: PEOPLE.teacher.id,
        displayName: 'Teacher Person',
      },
    ]);
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: a section outside the scope answers like one that does not exist', async () => {
    await page(`teachers?class_section_id=${ids.east}`);
    const absent = await get(
      PEOPLE.admin,
      `teachers?class_section_id=${randomUUID()}`,
    );
    expect(absent.status).toBe(404);
    for (const id of [ids.siblingSection, ids.foreignSection, ids.old]) {
      const response = await get(
        PEOPLE.admin,
        `teachers?class_section_id=${id}`,
      );
      expect(response.status).toBe(404);
      expect((response.body as { message: unknown }).message).toEqual(
        (absent.body as { message: unknown }).message,
      );
    }
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: a cursor outside the scope answers exactly like a cursor naming no row', async () => {
    const lists: Array<[string, string[]]> = [
      ['class-sections?', [ids.siblingSection, ids.foreignSection, ids.old]],
      ['subjects?', [ids.latin, ids.foreignSubject, ids.retired]],
      [
        `teachers?class_section_id=${ids.east}&`,
        [PEOPLE.sibling.id, PEOPLE.foreign.id],
      ],
      ['assignments?', [ids.siblingMaths, ids.oldMaths, ids.eastScience]],
    ];
    for (const [list, outside] of lists) {
      const unknown = await page(`${list}after=${randomUUID()}`);
      expect(unknown).toEqual({ items: [], next_cursor: null });
      for (const id of outside)
        expect(await page(`${list}after=${id}`)).toEqual(unknown);
    }
    // A cursor of the caller's own scope continues after that row.
    const all = await page('class-sections');
    const first = all.items[0].classId as string;
    expect(await page(`class-sections?after=${first}`)).toEqual({
      items: all.items.slice(1),
      next_cursor: null,
    });
  });

  const lists = [
    'class-sections',
    'subjects',
    'assignments',
    `teachers?class_section_id=${ids.east}`,
  ];

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: a staff member without the capability is refused on every read', async () => {
    for (const path of lists) {
      const response = await get(PEOPLE.teacher, path);
      expect([path, response.status]).toEqual([path, 403]);
      // Refused for the missing capability, not for a missing second factor.
      expect(JSON.stringify(response.body)).toContain(
        'error.operation.not_permitted',
      );
    }
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: following next_cursor returns every choice once, past full pages', async () => {
    /** Every page of one list; bounded so a repeating cursor fails. */
    async function all(list: string, key: string) {
      const seen: unknown[] = [];
      const sizes: number[] = [];
      let after = '';
      for (let turn = 0; turn < 5; turn += 1) {
        const result = await page(`${list}${after}`);
        seen.push(...result.items.map((item) => item[key]));
        sizes.push(result.items.length);
        if (!result.next_cursor) return { seen, sizes };
        after = `&after=${result.next_cursor}`;
      }
      throw new Error(`${list} never ended`);
    }
    // More than one page of subjects, and of staff with some ended grants.
    await db.prisma.subjects.createMany({
      data: Array.from({ length: 100 }, (_, n) => ({
        tenant_id: tenant,
        name: `Extra ${n}`,
        code: `X${n}`,
      })),
    });
    const staff = Array.from({ length: 70 }, (_, n) => person(`Extra${n}`));
    for (const [n, who] of staff.entries()) {
      await account(who, tenant);
      const id = await grant(who, tenant, ids.school, 'teacher');
      if (n % 7 === 0)
        await db.prisma.access_grant_revocations.create({
          data: {
            tenant_id: tenant,
            organization_id: ids.school,
            grant_id: id,
            revoked_by: PEOPLE.admin.id,
            revoked_at: new Date(),
            intent_id: randomUUID(),
            request_digest: 'r'.repeat(64),
          },
        });
    }

    const subjects = await all('subjects?', 'subjectId');
    expect(subjects.sizes).toEqual([100, 2]);
    expect(new Set(subjects.seen).size).toBe(102);

    const teachers = await all(
      `teachers?class_section_id=${ids.east}`,
      'userId',
    );
    expect(teachers.sizes).toEqual([50, 12]);
    expect([...teachers.seen].sort()).toEqual(
      [
        PEOPLE.admin.id,
        PEOPLE.teacher.id,
        ...staff.filter((_, n) => n % 7 !== 0).map((who) => who.id),
      ].sort(),
    );
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 feature 31 FR-047: an impersonated session is refused although the target holds the grant', async () => {
    // Control: as itself the support actor is past two-step, with no grant.
    const own = await get(PEOPLE.support, 'class-sections');
    expect(JSON.stringify(own.body)).toContain('error.operation.not_permitted');
    const session = await db.prisma.bff_sessions.findFirstOrThrow({
      where: { user_id: PEOPLE.support.id, state: 'ACTIVE' },
      select: { id: true },
    });
    await db.prisma.$executeRaw`
      INSERT INTO public.impersonation_logs
        (tenant_id, admin_id, target_user_id, reason, started_at, expires_at,
         web_only, web_session_id, web_intent_id)
      VALUES (${tenant}::uuid, ${PEOPLE.support.id}::uuid,
        ${PEOPLE.admin.id}::uuid, 'support', now(), now() + interval '10 minutes',
        true, ${session.id}::uuid, ${randomUUID()}::uuid)`;
    for (const path of lists) {
      const response = await get(PEOPLE.support, path);
      expect([path, response.status]).toEqual([path, 403]);
      // Now judged as the target: a support session never carries the target's
      // second factor, so the two-step rule refuses before the grant guard.
      expect(JSON.stringify(response.body)).toContain('MFA_REQUIRED');
    }
  });
});
