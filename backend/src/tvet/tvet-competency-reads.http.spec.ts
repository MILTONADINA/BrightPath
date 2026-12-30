/**
 * Feature 91 "Read routes for the portal" (J057, J058, J060):
 * BP-TVET-COMPETENCY-RULE-READ-AC-001, BP-TVET-ATTEMPT-LIST-AC-001,
 * BP-TVET-AWARD-DECISION-LIST-AC-001. The real TVET module over a grant store:
 * the admitted person holds access_grants rows only, never a user_roles row.
 * Only authentication (the session) and the database are replaced.
 */
import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  grantWorld,
  matches,
  OTHER_TENANT,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  table,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { tvetRuleFixture } from './competency/tvet-competency-fixtures.spec-helper';
import { TvetModule } from './tvet.module';

const id = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const RULE = id(1);
const DRAFT_RULE = id(2);
const STUDENT = id(3);
const OTHER_STUDENT = id(4);
const UNIT_VERSION = id(5);
const PROGRAM = id(6);
const STAFF = id(7);
const SIBLING_RULE = id(8);
const at = (day: number) => new Date(Date.UTC(2026, 10, day));

const { id: _id, version: _version, ...definition } = tvetRuleFixture();
const scoped = { tenant_id: TENANT, organization_id: SCHOOL };

type Order = Record<string, 'asc' | 'desc'>;
type Args = {
  where?: Row;
  orderBy?: Order | Order[];
  cursor?: { id: string };
  skip?: number;
  take?: number;
  select?: Record<string, boolean>;
};

/** A table that also honours orderBy, skip, take and a flat select. */
function ordered(rows: Row[]) {
  const findMany = (args: Args = {}) => {
    const { where, orderBy, cursor, skip = 0, take, select } = args;
    const orders = [orderBy ?? []].flat();
    const sorted = rows
      .filter((row) => matches(row, where))
      .sort((a, b) => {
        for (const order of orders) {
          const [[key, way]] = Object.entries(order);
          const left = a[key] as number;
          const right = b[key] as number;
          if (left === right) continue;
          return (left > right ? 1 : -1) * (way === 'asc' ? 1 : -1);
        }
        return 0;
      });
    const start =
      (cursor ? sorted.findIndex((row) => row.id === cursor.id) : 0) + skip;
    const page = sorted.slice(
      start,
      take === undefined ? undefined : start + take,
    );
    return Promise.resolve(
      page.map((row) =>
        select
          ? Object.fromEntries(Object.keys(select).map((k) => [k, row[k]]))
          : row,
      ),
    );
  };
  return {
    ...table(rows),
    findMany,
    findFirst: async (args?: Args) =>
      (await findMany({ ...args, take: 1 }))[0] ?? null,
  };
}

const attempt = (n: number, over: Row = {}): Row => ({
  id: id(100 + n),
  ...scoped,
  student_id: STUDENT,
  unit_version_id: UNIT_VERSION,
  rule_version_id: RULE,
  attempt_no: n,
  policy_snapshot: { maxAttempts: 3 },
  support_offered: null,
  appeal_state: 'none',
  opened_by: STAFF,
  opened_at: at(n),
  intent_id: id(200 + n),
  request_digest: 'digest',
  ...over,
});

const decision = (n: number, over: Row = {}): Row => ({
  id: id(300 + n),
  ...scoped,
  student_id: STUDENT,
  program_id: PROGRAM,
  rule_version_id: RULE,
  decision: n === 1 ? 'award' : 'withdraw',
  evidence_set: [],
  reason: `reason ${n}`,
  decided_by: STAFF,
  supersedes: n === 1 ? null : id(300 + n - 1),
  created_at: at(n),
  intent_id: id(400 + n),
  request_digest: 'digest',
  ...over,
});

const ruleRow = (ruleId: string, over: Row = {}): Row => ({
  id: ruleId,
  ...scoped,
  version_no: 1,
  definition,
  approved_at: at(1),
  ...over,
});

function world(): GrantWorld {
  const w = grantWorld();
  const put = (name: string, rows: Row[]) => {
    w.db[name] = ordered(rows);
  };
  put('competency_rule_versions', [
    ruleRow(RULE),
    ruleRow(DRAFT_RULE, { approved_at: null }),
    ruleRow(SIBLING_RULE, { organization_id: SIBLING }),
  ]);
  put('students', [
    { id: STUDENT, ...scoped, deleted_at: null },
    {
      id: OTHER_STUDENT,
      tenant_id: TENANT,
      organization_id: SIBLING,
      deleted_at: null,
    },
  ]);
  put('competency_unit_versions', [
    { id: UNIT_VERSION, ...scoped, unit_key: 'unit-1' },
  ]);
  put('programs', [{ id: PROGRAM, ...scoped }]);
  put('competency_attempts', [
    attempt(1),
    attempt(2),
    attempt(3, { organization_id: SIBLING }),
    attempt(4, { tenant_id: OTHER_TENANT }),
    attempt(5, { student_id: OTHER_STUDENT }),
  ]);
  put('competency_component_outcomes', [
    {
      id: id(500),
      ...scoped,
      attempt_id: id(101),
      component_key: 'theory',
      value: 'C',
      recorded_at: at(1),
      request_digest: 'digest',
    },
  ]);
  put('competency_award_decisions', [
    decision(1),
    decision(2),
    decision(3, { organization_id: SIBLING }),
    decision(4, { tenant_id: OTHER_TENANT }),
    decision(5, { student_id: OTHER_STUDENT }),
  ]);
  return w;
}

let app: INestApplication | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function serve(w: GrantWorld, user: Row = {}) {
  const module = await Test.createTestingModule({ imports: [TvetModule] })
    .useMocker((token) =>
      token === ConfigService ? { get: () => undefined } : {},
    )
    .overrideProvider(PrismaService)
    .useValue(w.db)
    .overrideProvider(SupabaseService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
          ...user,
        };
        return true;
      },
    })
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
  return request(app.getHttpServer());
}

const ROUTES = [
  {
    name: 'rule version',
    capability: 'tvet.competency.rule_version.read',
    path: `/tvet/competency-rule-versions/${RULE}?organization_id=${SCHOOL}`,
  },
  {
    name: 'attempts',
    capability: 'tvet.competency.attempt.read',
    path: `/tvet/students/${STUDENT}/units/unit-1/attempts?organization_id=${SCHOOL}&unit_version_id=${UNIT_VERSION}&limit=100`,
  },
  {
    name: 'award decisions',
    capability: 'tvet.competency.award.decision.read',
    path: `/tvet/students/${STUDENT}/awards/decisions?organization_id=${SCHOOL}&program_id=${PROGRAM}&limit=100`,
  },
];

describe.each(ROUTES)('$name read: who is admitted', (route) => {
  it('admits the holder of the stored named grant', async () => {
    const w = world();
    w.named(route.capability);
    await (await serve(w)).get(route.path).expect(200);
  });

  it.each(refusals(route.capability))('refuses %s', async (_name, arrange) => {
    const w = world();
    arrange(w);
    await (await serve(w)).get(route.path).expect(403);
  });

  it('refuses the holder of another read capability', async () => {
    const w = world();
    for (const other of ROUTES) if (other !== route) w.named(other.capability);
    await (await serve(w)).get(route.path).expect(403);
  });

  it('refuses an impersonated session', async () => {
    const w = world();
    w.named(route.capability);
    const http = await serve(w, { actorSub: id(900) });
    await http.get(route.path).expect(403);
  });

  it('answers not found for a school the grant does not cover', async () => {
    const w = world();
    w.named(route.capability);
    const http = await serve(w);
    await http.get(route.path.replace(SCHOOL, SIBLING)).expect(404);
  });
});

describe('BP-TVET-COMPETENCY-RULE-READ-AC-001', () => {
  const read = async (ruleId: string) => {
    const w = world();
    w.named('tvet.competency.rule_version.read');
    const http = await serve(w);
    return http.get(
      `/tvet/competency-rule-versions/${ruleId}?organization_id=${SCHOOL}`,
    );
  };

  it('returns the approved rule as stored', async () => {
    const response = await read(RULE);
    expect(response.body).toEqual({ ...definition, id: RULE, version: 1 });
  });

  it.each([
    ['an unapproved version', DRAFT_RULE],
    ['a sibling school version', SIBLING_RULE],
    ['an unknown version', id(999)],
  ])('answers not found for %s', async (_name, ruleId) => {
    expect((await read(ruleId)).status).toBe(404);
  });
});

describe('BP-TVET-ATTEMPT-LIST-AC-001', () => {
  const list = async (tail: string, student = STUDENT) => {
    const w = world();
    w.named('tvet.competency.attempt.read');
    const http = await serve(w);
    return http.get(
      `/tvet/students/${student}/units/${tail}&organization_id=${SCHOOL}`,
    );
  };
  const mine = `unit-1/attempts?unit_version_id=${UNIT_VERSION}`;

  it('lists only this school attempts, newest first, with outcomes', async () => {
    const { body } = await list(mine);
    expect(body).toMatchObject({
      pagination: 'LIVE_KEYSET',
      limit: 50,
      next_cursor: null,
    });
    expect(body.data.map((a: Row) => a.attempt_no)).toEqual([2, 1]);
    expect(body.data[1].outcomes).toEqual([
      expect.objectContaining({ component_key: 'theory', value: 'C' }),
    ]);
    expect(body.data[0].outcomes).toEqual([]);
    expect(JSON.stringify(body)).not.toMatch(/request_digest|tenant_id/);
  });

  it('pages the list by cursor', async () => {
    const first = (await list(`${mine}&limit=1`)).body;
    expect(first.data.map((a: Row) => a.attempt_no)).toEqual([2]);
    expect(first.next_cursor).toBe(id(102));
    await app?.close();
    const next = (await list(`${mine}&limit=1&after=${first.next_cursor}`))
      .body;
    expect(next.data.map((a: Row) => a.attempt_no)).toEqual([1]);
    expect(next.next_cursor).toBeNull();
  });

  it('answers not found for a cursor outside the list', async () => {
    expect((await list(`${mine}&after=${id(103)}`)).status).toBe(404);
  });

  it('refuses a page size over 100', async () => {
    expect((await list(`${mine}&limit=101`)).status).toBe(400);
  });

  it('answers not found for a learner outside the school', async () => {
    expect((await list(mine, OTHER_STUDENT)).status).toBe(404);
  });

  it('answers not found when the unit key is not the version’s', async () => {
    const response = await list(
      `unit-2/attempts?unit_version_id=${UNIT_VERSION}`,
    );
    expect(response.status).toBe(404);
  });
});

describe('BP-TVET-AWARD-DECISION-LIST-AC-001', () => {
  const list = async (tail: string, student = STUDENT) => {
    const w = world();
    w.named('tvet.competency.award.decision.read');
    const http = await serve(w);
    return http.get(
      `/tvet/students/${student}/awards/decisions?organization_id=${SCHOOL}&${tail}`,
    );
  };

  it('lists this school decisions newest first, superseded ones kept', async () => {
    const { body } = await list(`program_id=${PROGRAM}`);
    expect(body).toMatchObject({
      pagination: 'LIVE_KEYSET',
      limit: 50,
      next_cursor: null,
    });
    expect(body.data.map((d: Row) => d.reason)).toEqual([
      'reason 2',
      'reason 1',
    ]);
    expect(JSON.stringify(body)).not.toMatch(/request_digest|tenant_id/);
  });

  it('refuses a page size over 100', async () => {
    const response = await list(`program_id=${PROGRAM}&limit=101`);
    expect(response.status).toBe(400);
  });

  it('answers not found for a learner outside the school', async () => {
    const response = await list(`program_id=${PROGRAM}`, OTHER_STUDENT);
    expect(response.status).toBe(404);
  });

  it('answers not found for a programme outside the school', async () => {
    expect((await list(`program_id=${id(998)}`)).status).toBe(404);
  });
});
