import {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BoardingOccupancyController } from './boarding-occupancy.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const TENANT = 'tenant-1';
const DORM = '40000000-0000-4000-8000-000000000001';
const LEARNER = '10000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL_LEARNER = '10000000-0000-4000-8000-000000000002';
const INTENT_A = '50000000-0000-4000-8000-00000000000a';
const INTENT_B = '50000000-0000-4000-8000-00000000000b';
const INTENT_C = '50000000-0000-4000-8000-00000000000c';
const INTENT_D = '50000000-0000-4000-8000-00000000000d';

type Row = Record<string, unknown>;

/** Minimal in-memory tables: equality, `in`, orderBy, distinct and transactions. */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      if ('in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return true;
    }
    return row[key] === value;
  });
}

function sortRows(rows: Row[], orderBy: Row[] = []): Row[] {
  return [...rows].sort((a, b) => {
    for (const clause of orderBy) {
      const [[key, dir]] = Object.entries(clause);
      const x = a[key] instanceof Date ? (a[key] as Date).getTime() : a[key];
      const y = b[key] instanceof Date ? (b[key] as Date).getTime() : b[key];
      if (x === y) continue;
      const asc = x! < y!;
      return (asc ? -1 : 1) * (dir === 'desc' ? -1 : 1);
    }
    return 0;
  });
}

function createFakePrisma() {
  const students: Row[] = [
    {
      id: LEARNER,
      tenant_id: TENANT,
      organization_id: 'school-a',
      deleted_at: null,
    },
    {
      id: OTHER_SCHOOL_LEARNER,
      tenant_id: TENANT,
      organization_id: 'school-b',
      deleted_at: null,
    },
  ];
  const observations: Row[] = [];
  const exeats: Row[] = [
    {
      id: 'leave-1',
      tenant_id: TENANT,
      student_id: LEARNER,
      status: 'approved',
      sign_out_time: null,
      sign_in_time: null,
      leave_end: new Date('2099-01-01T18:00:00Z'),
    },
  ];
  const exeat_requests = {
    findFirst: jest.fn(
      async ({ where }: { where?: Row } = {}) =>
        exeats.find((r) => matches(r, where)) ?? null,
    ),
    findMany: jest.fn(async () => exeats.map((r) => ({ ...r }))),
    count: jest.fn(async () => exeats.length),
  };
  let seq = 0;
  const observationTable = {
    findFirst: jest.fn(
      async ({ where, orderBy }: { where: Row; orderBy?: Row[] }) =>
        sortRows(
          observations.filter((r) => matches(r, where)),
          orderBy,
        )[0] ?? null,
    ),
    findMany: jest.fn(
      async ({
        where,
        orderBy,
        distinct,
      }: {
        where: Row;
        orderBy?: Row[];
        distinct?: string[];
      }) => {
        const rows = sortRows(
          observations.filter((r) => matches(r, where)),
          orderBy,
        );
        if (!distinct) return rows;
        const seen = new Set<unknown>();
        return rows.filter((r) => {
          const key = r[distinct[0]];
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      },
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      seq += 1;
      const row = { ...data, id: `obs-${seq}`, created_at: new Date(seq) };
      observations.push(row);
      return row;
    }),
  };
  const prisma = {
    students: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          students.find((s) => matches(s, where)) ?? null,
      ),
    },
    dormitories: {
      findFirst: jest.fn(async () => ({ id: DORM })),
    },
    bed_allocations: {
      findMany: jest.fn(async () => [
        {
          id: 'alloc-1',
          student_id: LEARNER,
          created_at: new Date('2026-11-01T00:00:00Z'),
        },
      ]),
      count: jest.fn(async () => 1),
    },
    exeat_requests,
    boarding_occupancy_observations: observationTable,
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return { prisma, observations, exeat_requests };
}

const authenticate: CanActivate = {
  canActivate: (context: ExecutionContext) => {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    req.user = { tenant_id: TENANT, sub: 'house-parent-1' };
    req.organizationScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };
    return true;
  },
};

const observe = (app: INestApplication, body: Record<string, unknown>) =>
  request(app.getHttpServer())
    .post('/boarding/occupancy-observations')
    .send({
      location: 'Hall A - room 3',
      physical_state: 'PRESENT',
      observed_at: '2026-11-10T20:00:00.000Z',
      intent_id: INTENT_A,
      learner_id: LEARNER,
      ...body,
    });

describe('US-06.3 / FR-003 physical occupancy (BP-BOARDING-OCCUPANCY-001)', () => {
  let app: INestApplication;
  let fake: ReturnType<typeof createFakePrisma>;

  beforeAll(async () => {
    fake = createFakePrisma();
    const module = await Test.createTestingModule({
      controllers: [BoardingOccupancyController],
      providers: [{ provide: PrismaService, useValue: fake.prisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    fake.observations.length = 0;
  });

  const occupancy = async () => {
    const res = await request(app.getHttpServer()).get(
      `/boarding/dormitories/${DORM}/occupancy`,
    );
    expect(res.status).toBe(200);
    return res.body.data as Array<Record<string, unknown>>;
  };

  it('US-06.3 a placement with no observation is NOT_RECORDED, never present or absent', async () => {
    const [row] = await occupancy();

    expect(row).toMatchObject({
      learner_id: LEARNER,
      physical_state: 'NOT_RECORDED',
      observed_at: null,
    });
  });

  it('US-06.3 a recorded observation sets PRESENT with observed_at and observed_by', async () => {
    const res = await observe(app, {});
    expect(res.status).toBe(201);

    const [row] = await occupancy();
    expect(row).toMatchObject({
      learner_id: LEARNER,
      physical_state: 'PRESENT',
      location: 'Hall A - room 3',
      observed_at: '2026-11-10T20:00:00.000Z',
      observed_by: 'house-parent-1',
    });
  });

  it('US-06.3 duplicate roll-forward is accepted and the learner is still counted once', async () => {
    await observe(app, {});
    const again = await observe(app, {
      intent_id: INTENT_B,
      observed_at: '2026-11-10T21:00:00.000Z',
    });
    expect(again.status).toBe(201);

    const rows = await occupancy();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ physical_state: 'PRESENT' });
  });

  it('US-06.3 simultaneous contradicting moves are UNCERTAIN_STATE, listed, and hold the learner at NOT_RECORDED', async () => {
    await observe(app, {});
    const contested = await observe(app, {
      intent_id: INTENT_C,
      location: 'Hall B - room 1',
      physical_state: 'ABSENT',
    });

    expect(contested.status).toBe(409);
    expect(contested.body.error).toMatchObject({
      code: 'BOARDING.OCCUPANCY.UNCERTAIN_STATE',
    });
    expect(fake.observations.filter((r) => r.uncertain === true)).toHaveLength(
      1,
    );

    const [row] = await occupancy();
    expect(row).toMatchObject({ physical_state: 'NOT_RECORDED' });
  });

  it('BP-BOARDING-OCCUPANCY-001 keeps physical occupancy separate from placement and granted leave, and a duplicate roll-forward or a simultaneous move conserves the learner count and lists the uncertainty', async () => {
    const page = async () => {
      const res = await request(app.getHttpServer()).get(
        `/boarding/dormitories/${DORM}/occupancy`,
      );
      expect(res.status).toBe(200);
      return res.body as {
        data: Array<Record<string, unknown>>;
        meta: { total: number };
      };
    };

    // A reserved bed and a granted leave prove neither presence nor absence,
    // and the projection never reads the leave at all.
    fake.exeat_requests.findFirst.mockClear();
    fake.exeat_requests.findMany.mockClear();
    const before = await page();
    expect(before.data).toHaveLength(1);
    expect(before.data[0]).toMatchObject({
      physical_state: 'NOT_RECORDED',
      observed_at: null,
      observed_by: null,
    });
    expect(before.meta.total).toBe(1);
    expect(fake.exeat_requests.findFirst).not.toHaveBeenCalled();
    expect(fake.exeat_requests.findMany).not.toHaveBeenCalled();

    // Duplicate roll-forward: still one learner, still one occupied place.
    expect((await observe(app, {})).status).toBe(201);
    expect(
      (
        await observe(app, {
          intent_id: INTENT_B,
          observed_at: '2026-11-10T21:00:00.000Z',
        })
      ).status,
    ).toBe(201);
    const rolled = await page();
    expect(rolled.data).toHaveLength(1);
    expect(rolled.meta.total).toBe(1);
    expect(rolled.data[0]).toMatchObject({ physical_state: 'PRESENT' });

    // Two house parents move the same learner at the same instant: the count
    // is conserved, the learner is held at an unknown state and the
    // contradiction is listed for human reconciliation.
    const contested = await observe(app, {
      intent_id: INTENT_C,
      location: 'Hall B - room 1',
      observed_at: '2026-11-10T21:00:00.000Z',
      physical_state: 'ABSENT',
    });
    expect(contested.status).toBe(409);
    expect(contested.body.error).toMatchObject({
      code: 'BOARDING.OCCUPANCY.UNCERTAIN_STATE',
    });
    const after = await page();
    expect(after.data).toHaveLength(1);
    expect(after.meta.total).toBe(1);
    expect(after.data[0]).toMatchObject({ physical_state: 'NOT_RECORDED' });
    expect(fake.observations.filter((r) => r.uncertain === true)).toHaveLength(
      1,
    );
  });

  it('US-06.3 a replay under the same intent returns the stored observation; another payload is INTENT_CONFLICT', async () => {
    const first = await observe(app, { intent_id: INTENT_D });
    const replay = await observe(app, { intent_id: INTENT_D });
    expect(replay.status).toBe(201);
    expect(replay.body.id).toBe(first.body.id);
    expect(fake.observations).toHaveLength(1);

    const conflict = await observe(app, {
      intent_id: INTENT_D,
      location: 'Hall C',
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error).toMatchObject({ code: 'INTENT_CONFLICT' });
  });

  it('US-06.3 a learner outside the actor school is not found and nothing is written', async () => {
    const res = await observe(app, {
      learner_id: OTHER_SCHOOL_LEARNER,
      intent_id: INTENT_A,
    });
    expect(res.status).toBe(404);
    expect(fake.observations).toHaveLength(0);
  });
});
