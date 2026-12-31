import { Test } from '@nestjs/testing';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import request from 'supertest';
import { PrincipalApprovalsListController } from './principal-approvals-list.controller';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { WORK_LEAVE_GRANTS } from '../common/capabilities/work-and-leave.capabilities';
import { ExamTimetableSlotsController } from '../exams/exam-timetable-slots.controller';
import { ExamsPrismaDouble } from '../exams/exams-cross-school.prisma-double.spec-helper';

/** feature-43 DLP-7 and DLP-8: paging the leave queue over HTTP. */
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const leave = (
  n: number,
  day: number,
  overrides: Record<string, unknown> = {},
) => ({
  id: uuid(n),
  staff_id: 'staff-1',
  tenant_id: 't1',
  organization_id: 'school-a',
  category: 'institution-category',
  provenance: 'NATIVE',
  policy_version_id: 'policy-1',
  state: 'REQUESTED',
  start_date: new Date('2026-12-22'),
  end_date: new Date('2026-12-23'),
  created_at: new Date(`2026-12-${day}T00:00:00Z`),
  ...overrides,
});

// Seeded out of order; 4 and 5 share an instant, so only the id orders them.
const ROWS = [
  leave(2, 18),
  leave(4, 20),
  leave(7, 17, { tenant_id: 't2' }),
  leave(5, 20),
  leave(8, 17, { organization_id: 'school-b' }),
  leave(3, 19),
];

type Row = ReturnType<typeof leave>;
type Args = {
  where: Record<string, unknown>;
  orderBy: Partial<Record<keyof Row, 'asc' | 'desc'>>[];
  take?: number;
  cursor?: { id: string };
  skip?: number;
};

/**
 * The shared double filters but neither sorts nor seeks. This adds both, as
 * the documented Prisma keyset does: order, start at the cursor row, skip.
 * Real-database behaviour is not exercised here.
 */
type LeaveTable = {
  findMany: (args: Args | Pick<Args, 'where'>) => Promise<Row[]>;
};

const isLeaveTable = (value: unknown): value is LeaveTable =>
  typeof value === 'object' && value !== null && 'findMany' in value;

function paged(double: ExamsPrismaDouble) {
  const prisma: Record<string, unknown> = double.build();
  const table = prisma.leave_requests;
  if (!isLeaveTable(table)) throw new Error('no leave_requests delegate');
  const filtered = table.findMany;
  table.findMany = async (args) => {
    if (!('orderBy' in args)) return filtered(args);
    const { where, orderBy, take, cursor, skip } = args;
    const rows = [...(await filtered({ where }))].sort((a, b) => {
      for (const order of orderBy) {
        const [key, direction] = Object.entries(order)[0];
        const left = String(Reflect.get(a, key).valueOf());
        const right = String(Reflect.get(b, key).valueOf());
        if (left !== right)
          return left.localeCompare(right) * (direction === 'asc' ? 1 : -1);
      }
      return 0;
    });
    const at = cursor ? rows.findIndex((row) => row.id === cursor.id) : 0;
    const from = at < 0 ? rows.length : at + (skip ?? 0);
    return rows.slice(from, take === undefined ? undefined : from + take);
  };
  return prisma;
}

describe('J097 leave queue paging', () => {
  let app: INestApplication;
  const double = new ExamsPrismaDouble({
    profiles: [{ id: 'reader', tenant_id: 't1' }],
    leave_requests: ROWS,
  });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PrincipalApprovalsListController],
      providers: [
        PrincipalApprovalsListService,
        { provide: PrismaService, useValue: paged(double) },
        {
          provide: WORK_LEAVE_GRANTS,
          useValue: {
            scopeFor: () =>
              Promise.resolve({
                tenantWide: false,
                organizationIds: ['school-a'],
              }),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: { sub: string } }>().user =
            { sub: 'reader' };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });

  const get = (query = '') =>
    request(app.getHttpServer()).get(
      `/principal/approvals/leave-requests${query}`,
    );
  const ids = (body: { id: string }[]) => body.map((row) => row.id);

  it('pages through every pending record, ties included, without repeats', async () => {
    const first = await get('?limit=1').expect(200);
    expect(ids(first.body)).toEqual([uuid(5)]);
    const second = await get(`?limit=2&cursor=${uuid(5)}`).expect(200);
    expect(ids(second.body)).toEqual([uuid(4), uuid(3)]);
    const last = await get(`?limit=2&cursor=${uuid(3)}`).expect(200);
    expect(ids(last.body)).toEqual([uuid(2)]);
  });

  it('continues after a record that has been decided since its page was read', async () => {
    const row = double.tables.leave_requests.find((r) => r.id === uuid(4))!;
    row.state = 'APPROVED';
    const next = await get(`?cursor=${uuid(4)}`).expect(200);
    expect(ids(next.body)).toEqual([uuid(3), uuid(2)]);
    row.state = 'REQUESTED';
  });

  it.each([
    ['another tenant', uuid(7)],
    ['a sibling school', uuid(8)],
    ['nowhere', uuid(9)],
  ])('refuses a cursor from %s', async (_label, cursor) => {
    const response = await get(`?cursor=${cursor}`).expect(400);
    expect(response.body.code).toBe('PAGE.CURSOR.INVALID');
  });

  it.each(['?limit=101', '?limit=0', '?cursor=abc', '?state=APPROVED'])(
    'refuses the query %s',
    async (query) => {
      await get(query).expect(400);
    },
  );
});

describe('J089 and J097 declared refusals', () => {
  const statuses = (handler: object) =>
    Object.keys(
      (Reflect.getMetadata('swagger/apiResponse', handler) as object) ?? {},
    );

  it('declares 403 on the leave queue', () => {
    expect(
      statuses(PrincipalApprovalsListController.prototype.pendingLeaveRequests),
    ).toContain('403');
  });

  it('declares 503 on both practice-test routes', () => {
    const routes = ExamTimetableSlotsController.prototype;
    expect(statuses(routes.listPracticeTests)).toContain('503');
    expect(statuses(routes.submitPracticeResult)).toContain('503');
  });
});
