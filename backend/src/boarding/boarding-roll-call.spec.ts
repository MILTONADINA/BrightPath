import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BoardingRollCallController } from './boarding-roll-call.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const TENANT = 'tenant-1';
const ORG = 'school-a';
const DORM = '40000000-0000-4000-8000-000000000001';
const L1 = '10000000-0000-4000-8000-000000000001';
const L2 = '10000000-0000-4000-8000-000000000002';
const STRANGER = '10000000-0000-4000-8000-000000000009';
const I1 = '50000000-0000-4000-8000-00000000000a';
const I2 = '50000000-0000-4000-8000-00000000000b';
const I3 = '50000000-0000-4000-8000-00000000000c';
const I4 = '50000000-0000-4000-8000-00000000000d';
const ACTOR = '60000000-0000-4000-8000-000000000001';
const OTHER_ACTOR = '60000000-0000-4000-8000-000000000002';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  return a === b;
}

/** Equality, `in` and `gt`; nested relation filters are not used by these tables. */
function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (
      value !== null &&
      typeof value === 'object' &&
      !(value instanceof Date)
    ) {
      const v = value as Record<string, unknown>;
      if ('in' in v) return (v.in as unknown[]).some((x) => same(row[key], x));
      if ('gt' in v) return String(row[key]) > String(v.gt);
      return true;
    }
    return same(row[key], value);
  });
}

function sortRows(rows: Row[], orderBy: Row[] = []): Row[] {
  return [...rows].sort((a, b) => {
    for (const clause of orderBy) {
      const [[key, dir]] = Object.entries(clause);
      const x =
        a[key] instanceof Date ? (a[key] as Date).getTime() : String(a[key]);
      const y =
        b[key] instanceof Date ? (b[key] as Date).getTime() : String(b[key]);
      if (x === y) continue;
      return (x < y ? -1 : 1) * (dir === 'desc' ? -1 : 1);
    }
    return 0;
  });
}

function createFakePrisma() {
  const rollCalls: Row[] = [];
  const entries: Row[] = [];
  const submissions: Row[] = [];
  const placed: { id: string; student_id: string }[] = [
    { id: 'bed-1', student_id: L1 },
    { id: 'bed-2', student_id: L2 },
  ];
  let seq = 0;
  const nextId = (prefix: string) =>
    `${prefix}${String(++seq).padStart(12, '0')}`;

  const tables = {
    dormitories: {
      findFirst: jest.fn(async ({ where }: { where: Where }) => {
        const orgs = where.organization_id as { in?: string[] } | undefined;
        const inScope = !orgs?.in || orgs.in.includes(ORG);
        return where.id === DORM && inScope
          ? { id: DORM, organization_id: ORG }
          : null;
      }),
    },
    bed_allocations: {
      findMany: jest.fn(
        async (args?: {
          take?: number;
          cursor?: { id: string };
          skip?: number;
        }) => {
          const start = args?.cursor
            ? placed.findIndex((r) => r.id === args.cursor?.id) +
              (args.skip ?? 0)
            : 0;
          return placed.slice(start, start + (args?.take ?? placed.length));
        },
      ),
    },
    boarding_roll_calls: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          rollCalls.find((r) => matches(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { ...data, id: nextId('40000000-0000-4000-8000-') };
        rollCalls.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Where; data: Row }) => {
          const hit = rollCalls.filter((r) => matches(r, where));
          const inc = (data.version as { increment?: number }).increment ?? 0;
          for (const row of hit) row.version = (row.version as number) + inc;
          return { count: hit.length };
        },
      ),
    },
    boarding_roll_call_entries: {
      createMany: jest.fn(async ({ data }: { data: Row[] }) => {
        for (const row of data)
          entries.push({ ...row, marked_by: null, marked_at: null });
        return { count: data.length };
      }),
      count: jest.fn(
        async ({ where }: { where: Where }) =>
          entries.filter((r) => matches(r, where)).length,
      ),
      findMany: jest.fn(
        async ({
          where,
          orderBy,
          take,
        }: {
          where: Where;
          orderBy?: Row[];
          take?: number;
        }) =>
          sortRows(
            entries.filter((r) => matches(r, where)),
            orderBy,
          ).slice(0, take),
      ),
      updateMany: jest.fn(
        async ({ where, data }: { where: Where; data: Row }) => {
          const hit = entries.filter((r) => matches(r, where));
          for (const row of hit) Object.assign(row, data);
          return { count: hit.length };
        },
      ),
    },
    boarding_roll_call_submissions: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          submissions.find((r) => matches(r, where)) ?? null,
      ),
      findMany: jest.fn(
        async ({
          where,
          orderBy,
          take,
        }: {
          where: Where;
          orderBy?: Row[];
          take?: number;
        }) =>
          sortRows(
            submissions.filter((r) => matches(r, where)),
            orderBy,
          ).slice(0, take),
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          ...data,
          id: nextId('sub'),
          submitted_at: new Date(1_800_000_000_000 + seq),
        };
        submissions.push(row);
        return row;
      }),
    },
  };
  const prisma = {
    ...tables,
    $transaction: jest.fn(async (fn: (tx: typeof tables) => unknown) =>
      fn(tables),
    ),
  };
  return { prisma, rollCalls, entries, submissions, placed };
}

const authenticate = (sub: string): CanActivate => ({
  canActivate: (context: ExecutionContext) => {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    req.user = { tenant_id: TENANT, sub };
    req.organizationScope = { tenantWide: false, organizationIds: [ORG] };
    return true;
  },
});

describe('US-06.4 / FR-004 versioned roll call (BP-BOARDING-ROLL-CALL-001)', () => {
  let app: INestApplication;
  let fake: ReturnType<typeof createFakePrisma>;
  let actorSub = ACTOR;

  beforeAll(async () => {
    fake = createFakePrisma();
    const module = await Test.createTestingModule({
      controllers: [BoardingRollCallController],
      providers: [{ provide: PrismaService, useValue: fake.prisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) =>
          authenticate(actorSub).canActivate(context),
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    fake.rollCalls.length = 0;
    fake.entries.length = 0;
    fake.submissions.length = 0;
    fake.placed.splice(
      0,
      fake.placed.length,
      { id: 'bed-1', student_id: L1 },
      { id: 'bed-2', student_id: L2 },
    );
    actorSub = ACTOR;
  });

  const open = () =>
    request(app.getHttpServer())
      .post('/boarding/roll-calls')
      .send({ dormitory_id: DORM, roll_date: '2026-11-10' });

  const submit = (id: string, body: Record<string, unknown>) =>
    request(app.getHttpServer()).put(`/boarding/roll-calls/${id}`).send(body);

  const read = (id: string) =>
    request(app.getHttpServer()).get(`/boarding/roll-calls/${id}`);

  const statusOf = (learner: string) =>
    fake.entries.find((e) => e.student_id === learner)?.status;

  it('US-06.4 opening the roll starts every placed learner UNMARKED, never present or misconduct', async () => {
    const res = await open();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ version: 1, roll_date: '2026-11-10' });

    const page = await read(res.body.id as string);
    expect(page.body.entries).toHaveLength(2);
    for (const entry of page.body.entries) {
      expect(entry.status).toBe('UNMARKED');
      expect(entry.marked_at).toBeNull();
    }
  });

  it('US-06.4 opening the roll reads every page of occupied beds, dropping no learner', async () => {
    fake.prisma.bed_allocations.findMany.mockClear();
    fake.placed.length = 0;
    for (let i = 0; i < 503; i += 1) {
      fake.placed.push({
        id: `bed-${String(i).padStart(4, '0')}`,
        student_id: `20000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      });
    }
    const res = await open();
    expect(res.status).toBe(201);
    expect(fake.entries).toHaveLength(503);
    const calls = fake.prisma.bed_allocations.findMany.mock.calls;
    expect(calls.length).toBe(2);
    expect(calls[0][0]).toMatchObject({ take: 500 });
    expect(calls[1][0]).toMatchObject({ cursor: { id: 'bed-0499' }, skip: 1 });
  });

  it('US-06.4 a submission marks some learners, leaves the rest UNMARKED, and moves the roll to version 2', async () => {
    const id = (await open()).body.id as string;
    const res = await submit(id, {
      base_version: 1,
      intent_id: I1,
      entries: [{ learner_id: L1, status: 'PRESENT_OBSERVED' }],
    });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ version: 2, outcome: 'APPLIED' });
    expect(statusOf(L1)).toBe('PRESENT_OBSERVED');
    expect(statusOf(L2)).toBe('UNMARKED');
    expect(fake.entries.find((e) => e.student_id === L1)?.marked_by).toBe(
      ACTOR,
    );
  });

  it('US-06.4 a stale-roster submission is STALE_ROSTER: both versions are kept and the marks do not change', async () => {
    const id = (await open()).body.id as string;
    await submit(id, {
      base_version: 1,
      intent_id: I1,
      entries: [{ learner_id: L1, status: 'PRESENT_OBSERVED' }],
    });

    actorSub = OTHER_ACTOR;
    const stale = await submit(id, {
      base_version: 1,
      intent_id: I2,
      entries: [{ learner_id: L2, status: 'NOT_SEEN' }],
    });

    expect(stale.status).toBe(409);
    expect(stale.body.error).toMatchObject({
      code: 'BOARDING.ROLL_CALL.STALE_ROSTER',
      details: { current_version: 2, submitted_version: 1 },
    });
    expect(statusOf(L2)).toBe('UNMARKED');
    expect(fake.submissions.filter((s) => s.outcome === 'STALE')).toHaveLength(
      1,
    );
  });

  it('US-06.4 the read shows the current roll and the conflicting submission with its author and time', async () => {
    const id = (await open()).body.id as string;
    await submit(id, {
      base_version: 1,
      intent_id: I1,
      entries: [{ learner_id: L1, status: 'PRESENT_OBSERVED' }],
    });
    actorSub = OTHER_ACTOR;
    await submit(id, {
      base_version: 1,
      intent_id: I2,
      entries: [{ learner_id: L2, status: 'NOT_SEEN' }],
    });

    const res = await read(id);
    expect(res.body.roll_call).toMatchObject({ version: 2 });
    expect(res.body.conflicting_submissions).toHaveLength(1);
    expect(res.body.conflicting_submissions[0]).toMatchObject({
      base_version: 1,
      submitted_by: OTHER_ACTOR,
    });
    expect(res.body.conflicting_submissions[0].submitted_at).toBeDefined();
  });

  it('FR-004 a replay under the same intent returns the stored outcome; another payload under it is INTENT_CONFLICT', async () => {
    const id = (await open()).body.id as string;
    const body = {
      base_version: 1,
      intent_id: I3,
      entries: [{ learner_id: L1, status: 'PRESENT_OBSERVED' }],
    };
    const first = await submit(id, body);
    const replay = await submit(id, body);

    expect(replay.status).toBe(200);
    expect(replay.body.submission_id).toBe(first.body.submission_id);
    expect(fake.submissions).toHaveLength(1);

    const conflict = await submit(id, {
      ...body,
      entries: [{ learner_id: L1, status: 'NOT_SEEN' }],
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error).toMatchObject({ code: 'INTENT_CONFLICT' });
  });

  it('FR-004 a learner who is not on the roster is refused and nothing is applied', async () => {
    const id = (await open()).body.id as string;
    const res = await submit(id, {
      base_version: 1,
      intent_id: I4,
      entries: [{ learner_id: STRANGER, status: 'PRESENT_OBSERVED' }],
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'BOARDING.ROLL_CALL.LEARNER_NOT_ON_ROSTER',
    });
    expect(fake.submissions).toHaveLength(0);
    expect(fake.rollCalls[0]).toMatchObject({ version: 1 });
  });

  it('FR-004 a mark outside the closed vocabulary (for example ABSENT) is refused by validation', async () => {
    const id = (await open()).body.id as string;
    const res = await submit(id, {
      base_version: 1,
      intent_id: I4,
      entries: [{ learner_id: L1, status: 'ABSENT' }],
    });

    expect(res.status).toBe(400);
    expect(fake.submissions).toHaveLength(0);
  });
});
