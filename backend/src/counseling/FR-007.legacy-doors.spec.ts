// INV-VERIFY-024-CLASS: Drives every legacy counseling door outside this module over HTTP through its real guards.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { DisciplinaryCounselingController } from '../disciplinary/disciplinary-counseling.controller';
import { DisciplinaryCounselingService } from '../disciplinary/disciplinary-counseling.service';
import { DisciplinaryHearingsService } from '../disciplinary/disciplinary-hearings.service';
import { DisciplinaryIncidentsService } from '../disciplinary/disciplinary-incidents.service';
import { DisciplinaryStatsService } from '../disciplinary/disciplinary-stats.service';
import { DisciplinaryService } from '../disciplinary/disciplinary.service';
import { PrismaService } from '../prisma/prisma.service';
import { StudentsProfileController } from '../students/students-profile.controller';
import { StudentsProfileService } from '../students/students-profile.service';
import { StudentsService } from '../students/students.service';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import { ENABLED_COUNSELING_OPERATIONS } from './counseling-profile.guard';

/**
 * Feature 10 FR-007: every counseling operation is authorized by an explicit
 * capability plus a current case assignment or purpose, never by a role label.
 * The legacy counseling doors outside this module (`/disciplinary/counseling`,
 * `/disciplinary/students/:studentId/summary`, `/students/counseling/sessions`)
 * used to admit COUNSELING_ROLES. They now run CounselingProfileGuard and
 * CounselingCapabilityGuard and the own-counselor assignment predicate of
 * CounselingLegacyAccessService, exactly as `/counseling/sessions` does.
 *
 * The HTTP app below is real (controllers, guards, filters, validation, the
 * disciplinary and students services); only authentication, the capability
 * grant source (OWNER-GRANT-001 open: production grants nothing) and the
 * database (an in-memory Prisma fake that evaluates the where predicates the
 * services build) are test boundaries.
 */
const _req =
  'BP-COUNSEL-CASE-NOTE-001 BP-COUNSEL-CASE-PRIVACY-001 BP-COUNSEL-DISCLOSE-001 BP-COUNSEL-REFERRAL-001 BP-COUNSEL-SAFEGUARDING-EVIDENCE-001 BP-COUNSEL-SUPPORT-PLAN-001';

const TENANT_A = '10000000-0000-4000-8000-00000000a000';
const TENANT_B = '10000000-0000-4000-8000-00000000b000';
const SCHOOL_A1 = '20000000-0000-4000-8000-0000000000a1';
const SCHOOL_A2 = '20000000-0000-4000-8000-0000000000a2';
const SCHOOL_B1 = '20000000-0000-4000-8000-0000000000b1';
const COUNSELOR = '30000000-0000-4000-8000-000000000001';
const OTHER = '30000000-0000-4000-8000-000000000002';
const ROLE_ONLY = '30000000-0000-4000-8000-000000000003';
const NO_STAFF = '30000000-0000-4000-8000-000000000004';
const COUNSELOR_B = '30000000-0000-4000-8000-000000000005';
const STAFF_OWN = '40000000-0000-4000-8000-000000000001';
const STAFF_OTHER = '40000000-0000-4000-8000-000000000002';
const STAFF_ROLE = '40000000-0000-4000-8000-000000000003';
const STAFF_B = '40000000-0000-4000-8000-000000000005';
const STU_A1 = '50000000-0000-4000-8000-0000000000a1';
const STU_A2 = '50000000-0000-4000-8000-0000000000a2';
const STU_B1 = '50000000-0000-4000-8000-0000000000b1';
const SES_OWN_A1 = '60000000-0000-4000-8000-000000000001';
const SES_OTHER_A1 = '60000000-0000-4000-8000-000000000002';
const SES_OWN_A2 = '60000000-0000-4000-8000-000000000003';
const SES_B = '60000000-0000-4000-8000-000000000004';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Users and the schools where each holds every counseling session capability. */
const IDENTITY: Record<string, { tenant: string; schools: string[] }> = {
  [COUNSELOR]: { tenant: TENANT_A, schools: [SCHOOL_A1] },
  [OTHER]: { tenant: TENANT_A, schools: [SCHOOL_A1] },
  // Holds the COUNSELOR role label and a staff row, but no capability.
  [ROLE_ONLY]: { tenant: TENANT_A, schools: [] },
  // Holds the capability but no counselor staff row (no assignment).
  [NO_STAFF]: { tenant: TENANT_A, schools: [SCHOOL_A1] },
  [COUNSELOR_B]: { tenant: TENANT_B, schools: [SCHOOL_B1] },
};

function seed() {
  const staff: Row[] = [
    [STAFF_OWN, TENANT_A, COUNSELOR, SCHOOL_A1],
    [STAFF_OTHER, TENANT_A, OTHER, SCHOOL_A1],
    [STAFF_ROLE, TENANT_A, ROLE_ONLY, SCHOOL_A1],
    [STAFF_B, TENANT_B, COUNSELOR_B, SCHOOL_B1],
  ].map(([id, tenant_id, user_id, organization_id]) => ({
    id,
    tenant_id,
    user_id,
    organization_id,
    deleted_at: null,
    users: { first_name: 'Staff', last_name: 'Member' },
  }));
  const students: Row[] = [
    [STU_A1, TENANT_A, SCHOOL_A1],
    [STU_A2, TENANT_A, SCHOOL_A2],
    [STU_B1, TENANT_B, SCHOOL_B1],
  ].map(([id, tenant_id, organization_id]) => ({
    id,
    tenant_id,
    organization_id,
    deleted_at: null,
    first_name: 'Learner',
    last_name: 'One',
    admission_number: 'ADM',
  }));
  const sessions: Row[] = [
    [SES_OWN_A1, TENANT_A, STU_A1, STAFF_OWN],
    [SES_OTHER_A1, TENANT_A, STU_A1, STAFF_OTHER],
    [SES_OWN_A2, TENANT_A, STU_A2, STAFF_OWN],
    [SES_B, TENANT_B, STU_B1, STAFF_B],
  ].map(([id, tenant_id, student_id, counselor_id]) => ({
    id,
    tenant_id,
    student_id,
    counselor_id,
    reason: 'Check-in',
    session_date: new Date('2026-11-02'),
    notes: null,
  }));
  return { staff, students, sessions };
}

/** Evaluate the subset of Prisma where-input the counseling services build. */
function matches(row: Row, where: Where | undefined, db: Db): boolean {
  for (const [key, expected] of Object.entries(where ?? {})) {
    if (expected === undefined) continue;
    if (key === 'OR') {
      const anyOf = expected as Where[];
      if (!anyOf.some((w) => matches(row, w, db))) return false;
      continue;
    }
    if (key === 'students' || key === 'staff') {
      const related =
        key === 'students'
          ? db.students.find((s) => s.id === row.student_id)
          : db.staff.find((s) => s.id === row.counselor_id);
      const relation = expected as Where;
      const inner = (relation.is as Where | undefined) ?? relation;
      if (!related || !matches(related, inner, db)) return false;
      continue;
    }
    const actual = row[key];
    if (expected !== null && typeof expected === 'object') {
      const op = expected as { in?: unknown[]; gte?: Date; lte?: Date };
      if (op.in && !op.in.includes(actual)) return false;
      continue;
    }
    if (actual !== expected) return false;
  }
  return true;
}

type Db = ReturnType<typeof seed>;

function prismaFake(db: Db) {
  const select = (rows: Row[], where?: Where) =>
    rows.filter((r) => matches(r, where, db));
  const fake = {
    staff: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(select(db.staff, where)[0] ?? null),
      ),
    },
    students: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(select(db.students, where)[0] ?? null),
      ),
    },
    profiles: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({ tenant_id: IDENTITY[where.id]?.tenant ?? null }),
      ),
    },
    counseling_sessions: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(select(db.sessions, where)[0] ?? null),
      ),
      findMany: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          select(db.sessions, where).map((s) => ({
            ...s,
            students: db.students.find((x) => x.id === s.student_id),
            staff: db.staff.find((x) => x.id === s.counselor_id) ?? null,
          })),
        ),
      ),
      count: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(select(db.sessions, where).length),
      ),
      create: jest.fn(({ data }: { data: Row }) => {
        const row = { id: '60000000-0000-4000-8000-0000000000ff', ...data };
        db.sessions.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }: { where: Where; data: Row }) => {
        const hit = select(db.sessions, where);
        for (const row of hit) Object.assign(row, data);
        return Promise.resolve({ count: hit.length });
      }),
    },
    behavior_incidents: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    disciplinary_sanctions: { findMany: jest.fn().mockResolvedValue([]) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(fake)),
  };
  return fake;
}

/** Grant source stub: the schools where the caller holds the capability. */
class GrantSource extends CounselingCapabilityService {
  readonly asked: string[] = [];
  organizationsWith(
    tenantId: string,
    actorId: string,
    capability: string,
  ): Promise<string[]> {
    this.asked.push(capability);
    const who = IDENTITY[actorId];
    return Promise.resolve(who && who.tenant === tenantId ? who.schools : []);
  }
}

const SESSION_BODY = {
  reason: 'Follow-up',
  session_date: '2026-11-20',
};

describe('FR-007: the legacy counseling doors outside the module authorize by capability plus assignment', () => {
  let app: INestApplication;
  let db: Db;
  let prisma: ReturnType<typeof prismaFake>;
  const audit = { log: jest.fn(), logAwait: jest.fn() };
  const grants = new GrantSource();
  const enabled = ENABLED_COUNSELING_OPERATIONS as Set<string>;

  beforeAll(async () => {
    db = seed();
    prisma = prismaFake(db);
    const deny = { canActivate: () => false };
    const module = await Test.createTestingModule({
      controllers: [
        DisciplinaryCounselingController,
        StudentsProfileController,
      ],
      providers: [
        DisciplinaryService,
        DisciplinaryCounselingService,
        DisciplinaryStatsService,
        { provide: DisciplinaryIncidentsService, useValue: {} },
        { provide: DisciplinaryHearingsService, useValue: {} },
        CounselingLegacyAccessService,
        { provide: CounselingCapabilityService, useValue: grants },
        { provide: AuditService, useValue: audit },
        { provide: PrismaService, useValue: prisma },
        {
          provide: StudentsService,
          useFactory: (p: PrismaService) => new StudentsProfileService(p),
          inject: [PrismaService],
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          const req = ctx.switchToHttp().getRequest();
          const sub = req.headers['x-test-user'] as string;
          req.user = { sub, tenant_id: IDENTITY[sub]?.tenant };
          return true;
        },
      })
      // Role-gated guards authorize nothing here: a counseling door that still
      // depended on them would be refused, so its allow rows would fail.
      .overrideGuard(RolesGuard)
      .useValue(deny)
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue(deny)
      .overrideGuard(ParentChildGuard)
      .useValue(deny)
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    db.sessions.splice(0, db.sessions.length, ...seed().sessions);
    jest.clearAllMocks();
  });

  const http = (user: string) => {
    const agent = request(app.getHttpServer());
    return {
      get: (path: string) => agent.get(path).set('x-test-user', user),
      post: (path: string, body: object) =>
        agent.post(path).set('x-test-user', user).send(body),
      patch: (path: string, body: object) =>
        agent.patch(path).set('x-test-user', user).send(body),
    };
  };

  /** Each legacy door with a request that is otherwise valid for the caller. */
  const doors = (user: string, student = STU_A1, session = SES_OWN_A1) => [
    {
      route: 'POST /disciplinary/counseling',
      send: () =>
        http(user).post('/disciplinary/counseling', {
          ...SESSION_BODY,
          student_id: student,
        }),
    },
    {
      route: 'GET /disciplinary/counseling',
      send: () => http(user).get('/disciplinary/counseling'),
    },
    {
      route: 'PATCH /disciplinary/counseling/:id',
      send: () =>
        http(user).patch(`/disciplinary/counseling/${session}`, {
          notes: 'n',
        }),
    },
    {
      route: 'GET /disciplinary/students/:studentId/summary',
      send: () => http(user).get(`/disciplinary/students/${student}/summary`),
    },
    {
      route: 'GET /students/counseling/sessions',
      send: () => http(user).get('/students/counseling/sessions'),
    },
    {
      route: 'POST /students/counseling/sessions',
      send: () =>
        http(user).post('/students/counseling/sessions', {
          ...SESSION_BODY,
          student_id: student,
          counselor_id: STAFF_OWN,
        }),
    },
  ];

  const withProfile = async (fn: () => Promise<void>) => {
    enabled.add('counseling.sessions');
    enabled.add('counseling.queries');
    try {
      await fn();
    } finally {
      enabled.delete('counseling.sessions');
      enabled.delete('counseling.queries');
    }
  };

  describe('FIRST_SCHOOL_PORTAL_V1 enables no counseling operation', () => {
    it.each(doors(COUNSELOR).map((d) => [d.route, d]))(
      '%s: even capability plus assignment is refused 404 RELEASE.OPERATION.DISABLED before any read',
      async (_route, door) => {
        const res = await door.send();
        expect(res.status).toBe(404);
        expect(res.body.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
        expect(grants.asked).toEqual([]);
        expect(prisma.staff.findFirst).not.toHaveBeenCalled();
        expect(prisma.counseling_sessions.findMany).not.toHaveBeenCalled();
        expect(ENABLED_COUNSELING_OPERATIONS.size).toBe(0);
      },
    );
  });

  describe('with the operations enabled by a profile', () => {
    it.each(doors(ROLE_ONLY).map((d) => [d.route, d]))(
      '%s: the COUNSELOR role label without the capability is refused 403 and audited',
      (_route, door) =>
        withProfile(async () => {
          const res = await door.send();
          expect(res.status).toBe(403);
          expect(prisma.counseling_sessions.findMany).not.toHaveBeenCalled();
          expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
          expect(audit.log).toHaveBeenCalledWith(
            expect.objectContaining({
              changes: expect.objectContaining({ scope: 'role_denied' }),
            }),
          );
        }),
    );

    it.each(doors(NO_STAFF).map((d) => [d.route, d]))(
      '%s: the capability without a counselor assignment is refused',
      (route, door) =>
        withProfile(async () => {
          const res = await door.send();
          expect(res.status).toBe(route.startsWith('PATCH') ? 404 : 403);
          expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
          expect(prisma.counseling_sessions.updateMany).not.toHaveBeenCalled();
          expect(prisma.counseling_sessions.findMany).not.toHaveBeenCalled();
        }),
    );

    it(`${_req} FR-007: every legacy counseling door admits only the declared capability plus the caller's own counselor assignment, in the capability's schools of the caller's tenant`, () =>
      withProfile(async () => {
        const created = await http(COUNSELOR).post('/disciplinary/counseling', {
          ...SESSION_BODY,
          student_id: STU_A1,
        });
        expect(created.status).toBe(201);
        expect(created.body).toMatchObject({
          tenant_id: TENANT_A,
          student_id: STU_A1,
          counselor_id: STAFF_OWN,
        });

        const listed = await http(COUNSELOR).get('/disciplinary/counseling');
        expect(listed.status).toBe(200);
        expect(listed.body.map((s: Row) => s.id).sort()).toEqual(
          [SES_OWN_A1, created.body.id].sort(),
        );

        const updated = await http(COUNSELOR).patch(
          `/disciplinary/counseling/${SES_OWN_A1}`,
          { notes: 'n' },
        );
        expect(updated.status).toBe(200);
        expect(updated.body).toMatchObject({ id: SES_OWN_A1, notes: 'n' });

        const summary = await http(COUNSELOR).get(
          `/disciplinary/students/${STU_A1}/summary`,
        );
        expect(summary.status).toBe(200);
        expect(summary.body.totalCounselingSessions).toBe(2);

        const students = await http(COUNSELOR).get(
          '/students/counseling/sessions',
        );
        expect(students.status).toBe(200);
        expect(students.body.map((s: Row) => s.id).sort()).toEqual(
          [SES_OWN_A1, created.body.id].sort(),
        );

        const createdByStudents = await http(COUNSELOR).post(
          '/students/counseling/sessions',
          { ...SESSION_BODY, student_id: STU_A1, counselor_id: STAFF_OWN },
        );
        expect(createdByStudents.status).toBe(201);
        expect(createdByStudents.body).toMatchObject({
          tenant_id: TENANT_A,
          counselor_id: STAFF_OWN,
        });

        expect([...new Set(grants.asked)].sort()).toEqual([
          'counseling.session.read',
          'counseling.session.write',
        ]);
      }));

    it('another counselor of the same school: their session is invisible and cannot be updated, their id cannot be claimed', () =>
      withProfile(async () => {
        const listed = await http(COUNSELOR).get('/disciplinary/counseling');
        expect(listed.body.map((s: Row) => s.id)).not.toContain(SES_OTHER_A1);
        const patched = await http(COUNSELOR).patch(
          `/disciplinary/counseling/${SES_OTHER_A1}`,
          { notes: 'x' },
        );
        expect(patched.status).toBe(404);
        const claimed = await http(COUNSELOR).get(
          `/disciplinary/counseling?counselorId=${STAFF_OTHER}`,
        );
        expect(claimed.status).toBe(403);
        const claimedStudents = await http(COUNSELOR).get(
          `/students/counseling/sessions?counselorId=${STAFF_OTHER}`,
        );
        expect(claimedStudents.status).toBe(403);
        const plant = await http(COUNSELOR).post(
          '/students/counseling/sessions',
          { ...SESSION_BODY, student_id: STU_A1, counselor_id: STAFF_OTHER },
        );
        expect(plant.status).toBe(403);
        expect(prisma.counseling_sessions.updateMany).not.toHaveBeenCalled();
        expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
      }));

    it('cross-school: the caller own session and a learner in a school without the capability are out of reach', () =>
      withProfile(async () => {
        for (const door of doors(COUNSELOR, STU_A2, SES_OWN_A2)) {
          const res = await door.send();
          if (door.route.startsWith('GET /disciplinary/students')) {
            expect(res.status).toBe(200);
            expect(res.body.totalCounselingSessions).toBe(0);
          } else if (door.route.startsWith('GET')) {
            expect(res.status).toBe(200);
            expect(res.body.map((s: Row) => s.id)).not.toContain(SES_OWN_A2);
          } else {
            expect({ route: door.route, status: res.status }).toEqual({
              route: door.route,
              status: 404,
            });
          }
        }
        expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
        expect(prisma.counseling_sessions.updateMany).not.toHaveBeenCalled();
      }));

    it('cross-tenant: a counselor of tenant B reaches no tenant A learner or session', () =>
      withProfile(async () => {
        for (const door of doors(COUNSELOR_B, STU_A1, SES_OWN_A1)) {
          const res = await door.send();
          if (door.route.startsWith('GET /disciplinary/students')) {
            expect(res.body.totalCounselingSessions).toBe(0);
          } else if (door.route.startsWith('GET')) {
            expect(res.status).toBe(200);
            expect(res.body.map((s: Row) => s.id)).toEqual([SES_B]);
          } else if (door.route === 'POST /students/counseling/sessions') {
            // STAFF_OWN is tenant A staff, not the caller: refused first.
            expect(res.status).toBe(403);
          } else {
            expect({ route: door.route, status: res.status }).toEqual({
              route: door.route,
              status: 404,
            });
          }
        }
        expect(prisma.counseling_sessions.create).not.toHaveBeenCalled();
        expect(prisma.counseling_sessions.updateMany).not.toHaveBeenCalled();
      }));
  });

  it('no application source outside the module definition names COUNSELING_ROLES', () => {
    const SRC = join(__dirname, '..');
    const sources = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sources(path);
        return name.endsWith('.ts') && !name.endsWith('.spec.ts') ? [path] : [];
      });
    const users = sources(SRC)
      .filter((path) =>
        /COUNSELING_ROLES/.test(
          readFileSync(path, 'utf8')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/\/\/.*$/gm, ''),
        ),
      )
      .map((path) => path.slice(SRC.length + 1));
    expect(users).toEqual(['counseling/counseling.access.ts']);
  });

  it('every catalogued counseling route runs the profile guard and a capability check, never a role list', () => {
    const catalogue = JSON.parse(
      readFileSync(join(__dirname, '../../operation-catalogue.json'), 'utf8'),
    ) as {
      operations: {
        id: string;
        path: string;
        guards: string[];
        source: string;
      }[];
    };
    const counseling = catalogue.operations.filter(
      (op) =>
        op.path.includes('/counseling') ||
        op.id ===
          'backend:GET /api/v1/disciplinary/students/:studentId/summary',
    );
    const outside = counseling.filter(
      (op) => !op.source.startsWith('backend/src/counseling/'),
    );
    expect(outside.map((op) => op.id).sort()).toEqual([
      'backend:GET /api/v1/disciplinary/counseling',
      'backend:GET /api/v1/disciplinary/students/:studentId/summary',
      'backend:GET /api/v1/students/counseling/sessions',
      'backend:PATCH /api/v1/disciplinary/counseling/:id',
      'backend:POST /api/v1/disciplinary/counseling',
      'backend:POST /api/v1/students/counseling/sessions',
    ]);
    for (const op of outside) {
      expect({ id: op.id, guards: op.guards }).toEqual({
        id: op.id,
        guards: [
          'CounselingCapabilityGuard',
          'CounselingProfileGuard',
          'SupabaseGuard',
        ],
      });
    }
    for (const op of counseling) {
      expect({
        id: op.id,
        profile: op.guards.includes('CounselingProfileGuard'),
      }).toEqual({ id: op.id, profile: true });
    }
  });
});
