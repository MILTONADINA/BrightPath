/**
 * Feature 31 FR-039 (BP-ATTENDANCE-COMMIT-001): the class list is decided by the
 * stored grant and the staff assignment. Every case asks the mounted route: the
 * capability guard is the real one, the production validation pipe and response
 * interceptor run, and no controller is called directly. Sign-in is real (the
 * provider token is verified) except where a case must supply a session.
 * The doubles apply the where the backend sends (service_role bypasses RLS).
 */
import { generateKeyPairSync } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request = require('supertest');
import { matches, table } from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import { LIST_CURSOR_PATTERN } from '../common/bound-list-cursor.helper';
import { matches as strictMatches } from '../common/testing/in-memory-where';
import { ErrorCode } from '../common/errors/error-codes';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceMarkableClassesController } from './attendance-markable-classes.controller';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import { MarkableAttendanceClassDto } from './dto/markable-attendance-classes.dto';

type Row = Record<string, unknown>;

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SIBLING = '20000000-0000-4000-8000-000000000002';
const TEACHER = '30000000-0000-4000-8000-000000000001';
const OTHER = '30000000-0000-4000-8000-000000000002';
const STAFF = '40000000-0000-4000-8000-000000000001';
const OTHER_STAFF = '40000000-0000-4000-8000-000000000002';
const HOMEROOM = '50000000-0000-4000-8000-000000000001';
const SECTION = '50000000-0000-4000-8000-000000000002';
const SUBJECT = '50000000-0000-4000-8000-000000000003';
const OTHERS = '50000000-0000-4000-8000-000000000004';
const SIBLING_CLASS = '50000000-0000-4000-8000-000000000005';
const LAST_YEAR = '50000000-0000-4000-8000-000000000006';

const grant = (over: Row = {}): Row => ({
  id: 'grant-1',
  tenant_id: TENANT,
  scope_kind: 'SCHOOL',
  organization_id: SCHOOL,
  principal_id: TEACHER,
  role: 'teacher',
  status: 'ACTIVE',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
  ...over,
});

const klass = (id: string, over: Row = {}): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  name: `Form ${id.slice(-1)}`,
  code: `F${id.slice(-1)}`,
  capacity: 40,
  class_teacher_id: null,
  academic_years: { tenant_id: TENANT, is_current: true },
  ...over,
});

function world(
  grants: Row[] = [grant()],
  revocations: Row[] = [],
  staffSchool = SCHOOL,
  subjectEnds: Date | null = null,
) {
  const classes = [
    klass(HOMEROOM, { class_teacher_id: STAFF }),
    klass(SECTION, { code: null, capacity: null }),
    klass(SUBJECT),
    klass(OTHERS, { class_teacher_id: OTHER_STAFF }),
    klass(SIBLING_CLASS, { organization_id: SIBLING, class_teacher_id: STAFF }),
    klass(LAST_YEAR, {
      class_teacher_id: STAFF,
      academic_years: { tenant_id: TENANT, is_current: false },
    }),
  ];
  const relationAware = (row: Row, where: Row): boolean => {
    const { academic_years: year, ...rest } = where;
    return (
      (!year || matches(row.academic_years as Row, year as Row)) &&
      matches(row, rest)
    );
  };
  return {
    access_grants: table(grants, []),
    access_grant_revocations: table(revocations, []),
    organizations: table(
      [SCHOOL, SIBLING].map((id) => ({
        id,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
      })),
      [],
    ),
    schools: table([], []),
    // The only label row there is: it must grant nothing.
    user_roles: table(
      [{ user_id: OTHER, tenant_id: TENANT, role: 'teacher', organization_id: SCHOOL }],
      [],
    ),
    // Live records (FR-041 has its own spec for the ended ones).
    staff: table(
      [
        [STAFF, TEACHER],
        [OTHER_STAFF, OTHER],
      ].map(([id, userId]) => ({
        id,
        tenant_id: TENANT,
        organization_id: staffSchool,
        user_id: userId,
        deleted_at: null,
        employment_status: 'active',
        termination_date: null,
        resignation_date: null,
        contract_end_date: null,
      })),
      [],
    ),
    class_sections: table(
      [{ id: 'section-1', tenant_id: TENANT, class_id: SECTION, class_teacher_id: STAFF }],
      [],
    ),
    class_subjects: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        where.teacher_id === TEACHER &&
        where.tenant_id === TENANT &&
        // The end of the assignment, as the query states it.
        strictMatches({ effective_to: subjectEnds }, { OR: where.OR as Row[] })
          ? [
              {
                class_section_id: 'section-2',
                subject_id: 'subject-1',
                class_sections: {
                  id: 'section-2',
                  class_id: SUBJECT,
                  classes: { organization_id: SCHOOL, class_teacher_id: null },
                },
                subjects: { id: 'subject-1' },
              },
            ]
          : [],
      ),
    },
    timetable_entries: { findMany: jest.fn(async () => []) },
    classes: {
      findMany: jest.fn(
        async (args: {
          where: Row;
          select: Row;
          take: number;
          skip?: number;
        }) =>
          classes
            .filter((row) => relationAware(row, args.where))
            .sort((a, b) => String(a.id).localeCompare(String(b.id)))
            .slice(args.skip ?? 0, (args.skip ?? 0) + args.take)
            .map((row) =>
              Object.fromEntries(
                Object.keys(args.select).map((key) => [key, row[key]]),
              ),
            ),
      ),
    },
    // What sign-in reads about an ordinary live account.
    profiles: {
      findUnique: jest.fn(async () => ({
        id: TEACHER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'active',
        must_change_password: false,
      })),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    public_users: {
      findFirst: jest.fn(async () => ({
        status: 'active',
        deleted_at: null,
        tenant_id: TENANT,
      })),
    },
    tenants: {
      findUnique: jest.fn(async () => ({
        id: TENANT,
        status: 'active',
        is_active: true,
        timezone: 'Africa/Nairobi',
        settings: {},
      })),
      findFirst: jest.fn(async () => ({ id: TENANT, is_active: true, timezone: 'Africa/Nairobi', settings: {} })),
    },
    tenant_security_settings: {
      findUnique: jest.fn(async () => ({ require_mfa: false })),
    },
    user_mfa: { findFirst: jest.fn(async () => null) },
    user_sessions: {
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
      upsert: jest.fn(async () => ({})),
      create: jest.fn(async () => ({})),
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
    $queryRaw: jest.fn(async () => []),
    $executeRaw: jest.fn(async () => 1),
  };
}

const ISSUER_URL = 'https://markable-classes-spec.supabase.co';
const signing = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwk = {
  ...signing.publicKey.export({ format: 'jwk' }),
  kid: 'markable',
  alg: 'ES256',
};

/** A provider token for [sub]; the real guard verifies it against the JWKS. */
const bearer = (sub: string) =>
  `Bearer ${sign(
    { sub, session_id: 'session-1', role: 'authenticated' },
    signing.privateKey,
    {
      algorithm: 'ES256',
      keyid: 'markable',
      issuer: `${ISSUER_URL}/auth/v1`,
      audience: 'authenticated',
      expiresIn: 600,
    },
  )}`;

interface Caller {
  sub?: string;
  /** Stubs only the sign-in guard, to supply a session a token cannot. */
  session?: Row;
  anonymous?: boolean;
}

/** One request to the mounted route. */
async function ask(
  data: ReturnType<typeof world>,
  query: Row = {},
  { sub = TEACHER, session, anonymous }: Caller = {},
) {
  const builder = Test.createTestingModule({
    controllers: [AttendanceMarkableClassesController],
    providers: [
      AttendanceMarkableClassesService,
      SupabaseStrategy,
      { provide: PrismaService, useValue: data },
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    ],
  });
  if (session) {
    builder.overrideGuard(SupabaseGuard).useValue({
      canActivate: (ctx: ExecutionContext) => {
        ctx.switchToHttp().getRequest<Row>().user = session;
        return true;
      },
    });
  }
  const app = (await builder.compile()).createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  try {
    const call = request(app.getHttpServer())
      .get('/attendance/markable-classes')
      .query(query);
    if (!anonymous) void call.set('Authorization', bearer(sub));
    return await call;
  } finally {
    await app.close();
  }
}

const ids = (response: { body: { data: { data: Row[] } } }) =>
  response.body.data.data.map((row) => row.id);

const saved = { ...process.env };
beforeAll(() => {
  process.env.ENCRYPTION_KEY = 'markable-classes-spec-root-0123456789abcdef';
  process.env.SUPABASE_URL = ISSUER_URL;
  delete process.env.SUPABASE_JWT_SECRET;
  jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(JSON.stringify({ keys: [jwk] })));
});
afterAll(() => {
  process.env = { ...saved };
  jest.restoreAllMocks();
});

describe('FR-039 markable classes follow the stored grant', () => {
  it('declares the guard and capability of the commit route, and no role list', () => {
    const handler = AttendanceMarkableClassesController.prototype.findMarkableClasses;
    const guards = Reflect.getMetadata('__guards__', AttendanceMarkableClassesController) as unknown[];
    expect(guards.map((guard) => (guard as { name: string }).name)).toEqual([
      'SupabaseGuard',
      'SchoolCapabilityGuard',
    ]);
    expect(Reflect.getMetadata('schoolGrantCapability', handler)).toEqual([
      'BP-ATTENDANCE-COMMIT-001',
    ]);
    expect(Reflect.getMetadata('roles', handler)).toBeUndefined();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-039: lists homeroom, section and subject classes for a teacher with grant rows only', async () => {
    const data = world();
    const response = await ask(data);
    expect(response.status).toBe(200);
    expect(ids(response)).toEqual([HOMEROOM, SECTION, SUBJECT]);
    // The admitted holder has no role label row at all.
    expect(data.user_roles.rows.filter((row) => row.user_id === TEACHER)).toEqual([]);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-039: pages by keyset, states the mode, and never offsets', async () => {
    const data = world();
    const first = await ask(data, { limit: 2 });
    expect(first.body.data.pagination).toBe('LIVE_KEYSET');
    expect(ids(first)).toEqual([HOMEROOM, SECTION]);
    expect(first.body.data.meta).toEqual({
      limit: 2,
      hasMore: true,
      nextCursor: expect.stringMatching(LIST_CURSOR_PATTERN),
    });
    const second = await ask(data, {
      limit: 2,
      cursor: first.body.data.meta.nextCursor,
    });
    expect(ids(second)).toEqual([SUBJECT]);
    expect(second.body.data.meta).toEqual({
      limit: 2,
      hasMore: false,
      nextCursor: null,
    });
    for (const [args] of data.classes.findMany.mock.calls) {
      expect(args.skip).toBeUndefined();
    }
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-039: takes limit and cursor only, at most 100', async () => {
    expect((await ask(world(), { page: 2 })).status).toBe(400);
    expect((await ask(world(), { limit: 101 })).status).toBe(400);
  });

  it.each([
    ['inside the scope', SECTION],
    ['outside the scope', SIBLING_CLASS],
    ['of no class', '50000000-0000-4000-8000-000000000999'],
  ])('BP-ATTENDANCE-COMMIT-001 FR-039: refuses a bare cursor %s alike, before any class is read', async (_name, cursor) => {
    const data = world();
    const response = await ask(data, { cursor });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe(ErrorCode.PAGE_CURSOR_INVALID);
    expect(data.classes.findMany).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-039: refuses a cursor minted for another person or another school scope', async () => {
    const cursor = (await ask(world(), { limit: 2 })).body.data.meta.nextCursor;
    const colleague = world([grant(), grant({ id: 'grant-2', principal_id: OTHER })]);
    const theirs = await ask(colleague, { cursor }, { sub: OTHER });
    expect(theirs.body.code).toBe(ErrorCode.PAGE_CURSOR_INVALID);
    const elsewhere = await ask(world([grant({ organization_id: SIBLING })]), { cursor });
    expect(elsewhere.body.code).toBe(ErrorCode.PAGE_CURSOR_INVALID);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-039: never reaches a sibling school, where the same teacher is homeroom', async () => {
    const response = await ask(
      world([grant({ organization_id: SIBLING })], [], SIBLING),
    );
    expect(ids(response)).toEqual([SIBLING_CLASS]);
  });

  it("lists nothing of another teacher's, and nothing for a teacher with no assignment", async () => {
    const stranger = '30000000-0000-4000-8000-000000000009';
    const none = await ask(world([grant({ principal_id: stranger })]), {}, { sub: stranger });
    expect(none.status).toBe(200);
    expect(ids(none)).toEqual([]);
    expect(ids(await ask(world()))).not.toContain(OTHERS);
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: a subject assignment drops its class the day after it ends', async () => {
    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
    const yesterday = new Date(today.getTime() - 86_400_000);
    const ends = (day: Date) => world([grant()], [], SCHOOL, day);
    expect(ids(await ask(ends(yesterday)))).toEqual([HOMEROOM, SECTION]);
    // Two days ahead keeps the control independent of the school's time zone.
    const later = new Date(today.getTime() + 2 * 86_400_000);
    expect(ids(await ask(ends(later)))).toEqual([HOMEROOM, SECTION, SUBJECT]);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-039: refuses a person who holds only the label row', async () => {
    const data = world();
    expect((await ask(data, {}, { sub: OTHER })).status).toBe(403);
    expect(data.classes.findMany).not.toHaveBeenCalled();
  });

  it.each([
    ['ended', [grant({ effective_to: new Date('2026-01-02T00:00:00Z') })], []],
    ['revoked', [grant()], [{ tenant_id: TENANT, grant_id: 'grant-1' }]],
  ])('refuses an %s grant', async (_name, grants, revocations) => {
    expect((await ask(world(grants, revocations))).status).toBe(403);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-039: refuses an impersonated session', async () => {
    const data = world();
    const session = { sub: TEACHER, tenant_id: TENANT, impersonationSessionId: 'imp-1' };
    expect((await ask(data, {}, { session })).status).toBe(403);
    expect(data.classes.findMany).not.toHaveBeenCalled();
  });

  it('refuses a request with no credentials', async () => {
    expect((await ask(world(), {}, { anonymous: true })).status).toBe(401);
  });
});

describe('FR-040 the list carries what shows a class', () => {
  it('BP-ATTENDANCE-COMMIT-001 FR-040: answers name, code and capacity per class, and no person', async () => {
    const response = await ask(world());
    expect(response.body.data.data).toStrictEqual([
      { id: HOMEROOM, name: 'Form 1', code: 'F1', capacity: 40 },
      { id: SECTION, name: 'Form 2', code: null, capacity: null },
      { id: SUBJECT, name: 'Form 3', code: 'F3', capacity: 40 },
    ]);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-040: declares those fields, and only those, in the response contract', () => {
    const fields = Reflect.getMetadata(
      'swagger/apiModelPropertiesArray',
      MarkableAttendanceClassDto.prototype,
    ) as string[];
    expect(fields).toEqual([':id', ':name', ':code', ':capacity']);
  });
});
