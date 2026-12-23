/**
 * Feature 31 FR-039 (BP-ATTENDANCE-COMMIT-001): the class list is decided by the
 * stored grant and the staff assignment, through the guards the route declares.
 * The doubles apply the where the backend sends (service_role bypasses RLS).
 */
import {
  type ExecutionContext,
  ForbiddenException,
  ValidationPipe,
} from '@nestjs/common';
import { APP_INTERCEPTOR, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { matches, table } from '../auth/role-grants/role-grants.spec-helper';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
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

function world(grants: Row[] = [grant()], revocations: Row[] = []) {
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
  const prisma = {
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
    staff: table(
      [
        { id: STAFF, tenant_id: TENANT, user_id: TEACHER, deleted_at: null },
        { id: OTHER_STAFF, tenant_id: TENANT, user_id: OTHER, deleted_at: null },
      ],
      [],
    ),
    tenants: table([{ id: TENANT, timezone: 'Africa/Nairobi', settings: {} }], []),
    class_sections: table(
      [{ id: 'section-1', tenant_id: TENANT, class_id: SECTION, class_teacher_id: STAFF }],
      [],
    ),
    class_subjects: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        where.teacher_id === TEACHER && where.tenant_id === TENANT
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
  };
  return prisma;
}

const handler = AttendanceMarkableClassesController.prototype.findMarkableClasses;

/** The declared class guard, then the handler: what Nest runs after sign-in. */
async function list(
  prisma: object,
  user: Row = { sub: TEACHER, tenant_id: TENANT },
  query: Row = { page: 1, limit: 100 },
) {
  const module = await Test.createTestingModule({
    providers: [
      Reflector,
      SchoolCapabilityGuard,
      AttendanceMarkableClassesService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const req: Row = { method: 'GET', user, headers: {}, params: {}, query, body: {} };
  await module.get(SchoolCapabilityGuard).canActivate({
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => handler,
    getClass: () => AttendanceMarkableClassesController,
  } as never);
  const controller = new AttendanceMarkableClassesController(
    module.get(AttendanceMarkableClassesService),
  );
  const page = await controller.findMarkableClasses(req as never, query as never);
  return page.data.map((row) => row.id);
}

describe('FR-039 markable classes follow the stored grant', () => {
  it('declares the guard and capability of the commit route, and no role list', () => {
    const guards = Reflect.getMetadata('__guards__', AttendanceMarkableClassesController) as unknown[];
    expect(guards).toEqual([SupabaseGuard, SchoolCapabilityGuard]);
    expect(Reflect.getMetadata('schoolGrantCapability', handler)).toEqual([
      'BP-ATTENDANCE-COMMIT-001',
    ]);
    expect(Reflect.getMetadata('roles', handler)).toBeUndefined();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-039: lists homeroom, section and subject classes for a stored grant with no label row', async () => {
    await expect(list(world())).resolves.toEqual([HOMEROOM, SECTION, SUBJECT]);
  });

  it('pages by class id', async () => {
    await expect(
      list(world(), undefined, { page: 1, limit: 2 }),
    ).resolves.toEqual([HOMEROOM, SECTION]);
    await expect(
      list(world(), undefined, { page: 1, limit: 2, cursor: SECTION }),
    ).resolves.toEqual([SUBJECT]);
  });

  it('never reaches a sibling school, where the same teacher is homeroom', async () => {
    await expect(
      list(world([grant({ organization_id: SIBLING })])),
    ).resolves.toEqual([SIBLING_CLASS]);
  });

  it("lists nothing of another teacher's, and nothing for a teacher with no assignment", async () => {
    const stranger = '30000000-0000-4000-8000-000000000009';
    await expect(
      list(world([grant({ principal_id: stranger })]), { sub: stranger, tenant_id: TENANT }),
    ).resolves.toEqual([]);
    await expect(list(world())).resolves.not.toContain(OTHERS);
  });

  it('refuses a person who holds only the label row', async () => {
    await expect(
      list(world(), { sub: OTHER, tenant_id: TENANT }),
    ).rejects.toThrow(ForbiddenException);
  });

  it.each([
    ['ended', [grant({ effective_to: new Date('2026-01-02T00:00:00Z') })], []],
    ['revoked', [grant()], [{ tenant_id: TENANT, grant_id: 'grant-1' }]],
  ])('refuses an %s grant', async (_name, grants, revocations) => {
    await expect(list(world(grants, revocations))).rejects.toThrow(ForbiddenException);
  });

  it('refuses an impersonated session', async () => {
    await expect(
      list(world(), { sub: TEACHER, tenant_id: TENANT, impersonationSessionId: 'imp-1' }),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('FR-040 the list carries what shows a class', () => {
  /** The mounted route: real capability guard, validation and interceptor. */
  async function serve() {
    const module = await Test.createTestingModule({
      controllers: [AttendanceMarkableClassesController],
      providers: [
        AttendanceMarkableClassesService,
        { provide: PrismaService, useValue: world() },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest<Row>().user = {
            sub: TEACHER,
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .compile();
    const app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();
    return app;
  }

  it('BP-ATTENDANCE-COMMIT-001 FR-040: answers name, code and capacity per class, and no person', async () => {
    const app = await serve();
    try {
      const { body } = await request(app.getHttpServer())
        .get('/attendance/markable-classes')
        .expect(200);
      expect(body.data).toStrictEqual([
        { id: HOMEROOM, name: 'Form 1', code: 'F1', capacity: 40 },
        { id: SECTION, name: 'Form 2', code: null, capacity: null },
        { id: SUBJECT, name: 'Form 3', code: 'F3', capacity: 40 },
      ]);
    } finally {
      await app.close();
    }
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-040: declares those fields, and only those, in the response contract', () => {
    const fields = Reflect.getMetadata(
      'swagger/apiModelPropertiesArray',
      MarkableAttendanceClassDto.prototype,
    ) as string[];
    expect(fields).toEqual([':id', ':name', ':code', ':capacity']);
  });
});
