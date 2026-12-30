/**
 * Feature 31 FR-044 (BP-ATTENDANCE-REGISTERLIST-001, pending): the committed
 * sessions a corrector may open. Every case asks the mounted route with the real
 * capability guard; only the sign-in guard is stubbed, to supply the session.
 * The admitted holders have grant rows and no role label row. The doubles apply
 * the where the backend sends (service_role bypasses RLS).
 */
import type { ExecutionContext } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { matches, table } from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceCommitListService } from './attendance-commit-list.service';
import { AttendanceCorrectionController } from './attendance-correction.controller';
import { AttendanceCorrectionService } from './attendance-correction.service';

type Row = Record<string, unknown>;

const uuid = (n: number) =>
  `aa000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const SIBLING = uuid(3);
const TEACHER = uuid(4);
const ADMIN = uuid(5);
const NOBODY = uuid(6);
const STAFF = uuid(7);
const MINE = uuid(8);
const OTHERS = uuid(9);
const AWAY = uuid(10);

const grant = (principal: string, role: string): Row => ({
  id: `grant-${principal}`,
  tenant_id: TENANT,
  scope_kind: 'SCHOOL',
  organization_id: SCHOOL,
  principal_id: principal,
  role,
  status: 'ACTIVE',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
});

const day = (value: string) => new Date(`${value}T00:00:00Z`);

const session = (n: number, over: Row = {}): Row => ({
  id: uuid(n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  cohort_id: MINE,
  session_date: day('2026-12-01'),
  configured_session_id: 'morning',
  status: 'committed',
  ...over,
});

const SESSIONS = [
  session(101, { session_date: day('2026-12-03') }),
  session(102, { cohort_id: OTHERS, session_date: day('2026-12-02') }),
  session(103),
  session(104, { configured_session_id: 'afternoon' }),
  session(105, { status: 'open' }),
  session(106, { organization_id: SIBLING, cohort_id: AWAY }),
  session(107, { tenant_id: uuid(99) }),
];

/** `matches` plus the `lt` bound of a descending keyset. */
function sessionMatches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') {
      return (cond as Row[]).some((w) => sessionMatches(row, w));
    }
    if (key === 'AND') {
      return (cond as Row[]).every((w) => sessionMatches(row, w));
    }
    const bound = (cond as { lt?: Date | string } | null)?.lt;
    if (bound !== undefined) return (row[key] as Date | string) < bound;
    return matches(row, { [key]: cond });
  });
}

function world() {
  const classes: Row[] = [
    { id: MINE, name: 'Grade 4 Blue', organization_id: SCHOOL },
    { id: OTHERS, name: 'Grade 5 Red', organization_id: SCHOOL },
    { id: AWAY, name: 'Sibling class', organization_id: SIBLING },
  ].map((c) => ({
    ...c,
    tenant_id: TENANT,
    class_teacher_id: c.id === MINE ? STAFF : null,
  }));
  return {
    access_grants: table(
      [grant(TEACHER, 'teacher'), grant(ADMIN, 'school_administrator')],
      [],
    ),
    access_grant_revocations: table([], []),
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
    tenants: {
      findUnique: jest.fn(async () => ({
        timezone: 'Africa/Nairobi',
        settings: {},
      })),
      findFirst: jest.fn(async () => ({
        timezone: 'Africa/Nairobi',
        settings: {},
      })),
    },
    profiles: {
      findFirst: jest.fn(async () => ({
        status: 'active',
        archived_at: null,
      })),
    },
    staff: table(
      [{ id: STAFF, tenant_id: TENANT, user_id: TEACHER, deleted_at: null }],
      [],
    ),
    class_sections: table([], []),
    class_subjects: { findMany: jest.fn(async () => []) },
    timetable_entries: { findMany: jest.fn(async () => []) },
    classes: table(classes, []),
    attendance_sessions: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          SESSIONS.find((row) => sessionMatches(row, where)) ?? null,
      ),
      findMany: jest.fn(async (args: { where: Row; take: number }) =>
        SESSIONS.filter((row) => sessionMatches(row, args.where))
          .sort(
            (a, b) =>
              Number(b.session_date) - Number(a.session_date) ||
              String(b.id).localeCompare(String(a.id)),
          )
          .slice(0, args.take),
      ),
    },
  };
}

async function ask(principal: string, query: Row = {}) {
  const module = await Test.createTestingModule({
    controllers: [AttendanceCorrectionController],
    providers: [
      AttendanceCommitListService,
      { provide: AttendanceCorrectionService, useValue: {} },
      { provide: PrismaService, useValue: world() },
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (ctx: ExecutionContext) => {
        ctx.switchToHttp().getRequest<Row>().user = {
          sub: principal,
          tenant_id: TENANT,
        };
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  try {
    return await request(app.getHttpServer())
      .get('/attendance/commits')
      .query(query);
  } finally {
    await app.close();
  }
}

const listed = (response: { body: { data: { data: Row[] } } }) =>
  response.body.data.data.map((row) => row.session_id);

describe('FR-044 committed sessions for correction (BP-ATTENDANCE-CORRECT-001)', () => {
  it('FR-044-AC-001: a teacher grant lists only committed sessions of assigned classes, newest first', async () => {
    const response = await ask(TEACHER);

    expect(response.status).toBe(200);
    expect(listed(response)).toEqual([uuid(101), uuid(104), uuid(103)]);
    expect(response.body.data.data[0]).toEqual({
      session_id: uuid(101),
      cohort_id: MINE,
      class_name: 'Grade 4 Blue',
      session_date: '2026-12-03',
      configured_session_id: 'morning',
    });
  });

  it('FR-044-AC-001: pages walk each listed session once', async () => {
    const seen: unknown[] = [];
    let after: string | undefined;
    do {
      const response = await ask(
        TEACHER,
        after ? { limit: 1, after } : { limit: 1 },
      );
      seen.push(...listed(response));
      after = response.body.data.meta.nextCursor ?? undefined;
    } while (after);

    expect(seen).toEqual([101, 104, 103].map(uuid));
  });

  it('FR-044-AC-002: a limit over 100 and a cursor outside the caller scope are refused', async () => {
    expect((await ask(TEACHER, { limit: 101 })).status).toBe(400);
    expect((await ask(TEACHER, { after: uuid(102) })).status).toBe(400);
    expect((await ask(TEACHER, { after: uuid(106) })).status).toBe(400);
  });

  it('FR-044-AC-003: a person with no grant of the capability is refused', async () => {
    expect((await ask(NOBODY)).status).toBe(403);
    // The school administrator's catalogue grant does not carry correction.
    expect((await ask(ADMIN)).status).toBe(403);
  });
});
