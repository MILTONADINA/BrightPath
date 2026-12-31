/**
 * J160 and J162 (feature 91 J160-J162-SCREENS AC1): the rule and invalidation
 * routes admit a staff member the school has named, who holds no role label,
 * through the real module, routes and guards. Only authentication and the
 * database are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import {
  grantWorld,
  moduleOver,
  PERSON,
  SCHOOL,
  SIBLING,
  table,
  TENANT,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { approverDutiesOf } from '../ux-journeys/route-admission-publication.helper';
import { TvetModule } from './tvet.module';

jest.setTimeout(30_000);

const ID = '90000000-0000-4000-8000-000000000001';
const RULES = 'tvet.competency_rules' as const;
const EVIDENCE = 'tvet.evidence_invalidation' as const;
type Family = typeof RULES | typeof EVIDENCE;

const decision = (school: string) => ({
  organization_id: school,
  intent_id: ID,
  reason: 'Checked',
  evidence_ref: 'ref-1',
});
const review = (school: string) => ({
  ...decision(school),
  decision: 'approve',
});

interface Route {
  family: Family;
  method: 'get' | 'post';
  path: (school: string) => string;
  body?: (school: string) => object;
}

const at = (school: string) => `organization_id=${school}`;
const ROUTES: [string, Route][] = [
  [
    'rule draft',
    {
      family: RULES,
      method: 'post',
      path: () => '/tvet/competency-rule-requests',
      body: (school) => ({
        ...decision(school),
        effective_from: '2026-01-01T00:00:00.000Z',
        programme_id: ID,
        rule_key: 'rule-1',
        base_version: 0,
        certification_rule_version_id: ID,
        accreditor_ref: 'a',
        mapping_evidence_ref: 'm',
        definition: {},
      }),
    },
  ],
  [
    'rule request list',
    {
      family: RULES,
      method: 'get',
      path: (s) => `/tvet/competency-rule-requests?${at(s)}`,
    },
  ],
  [
    'rule review',
    {
      family: RULES,
      method: 'post',
      path: () => `/tvet/competency-rule-requests/${ID}/review`,
      body: review,
    },
  ],
  [
    'rule history',
    {
      family: RULES,
      method: 'get',
      path: (s) =>
        `/tvet/competency-rule-publications?${at(s)}&programme_id=${ID}&rule_key=rule-1`,
    },
  ],
  [
    'rule choices',
    {
      family: RULES,
      method: 'get',
      path: (s) => `/tvet/competency-rule-choices?${at(s)}`,
    },
  ],
  [
    'invalidation draft',
    {
      family: EVIDENCE,
      method: 'post',
      path: () => '/tvet/outcome-invalidation-requests',
      body: (school) => ({
        ...decision(school),
        effective_from: '2026-01-01T00:00:00.000Z',
        outcome_id: ID,
        expected_rule_version_id: ID,
      }),
    },
  ],
  [
    'invalidation request list',
    {
      family: EVIDENCE,
      method: 'get',
      path: (s) => `/tvet/outcome-invalidation-requests?${at(s)}`,
    },
  ],
  [
    'invalidation review',
    {
      family: EVIDENCE,
      method: 'post',
      path: () => `/tvet/outcome-invalidation-requests/${ID}/review`,
      body: review,
    },
  ],
  [
    'invalidation read',
    {
      family: EVIDENCE,
      method: 'get',
      path: (s) => `/tvet/outcome-invalidations/${ID}?${at(s)}`,
    },
  ],
  [
    'invalidation follow-up',
    {
      family: EVIDENCE,
      method: 'post',
      path: () => `/tvet/outcome-invalidations/${ID}/reviews`,
      body: (school) => ({ ...decision(school), follow_up_ref: 'f' }),
    },
  ],
  [
    'invalidation voided results list',
    {
      family: EVIDENCE,
      method: 'get',
      path: (s) =>
        `/tvet/outcome-invalidation-requests/${ID}/voided-results?${at(s)}`,
    },
  ],
  [
    'invalidation choices',
    {
      family: EVIDENCE,
      method: 'get',
      path: (s) => `/tvet/outcome-invalidation-choices?${at(s)}`,
    },
  ],
];

/**
 * The shared world, taught the two things the nomination reader asks of a
 * database that it does not model: the clock and array equality.
 */
function world() {
  const w = grantWorld({
    staff: [
      {
        id: '80000000-0000-4000-8000-000000000001',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: PERSON,
        deleted_at: null,
      },
    ],
  });
  w.db.$queryRaw = (sql: { sql?: string }) =>
    Promise.resolve(
      sql.sql?.includes('clock_timestamp')
        ? [{ epoch_ms: Date.now(), isolation: 'read committed' }]
        : [],
    );
  const grants = w.db.access_grants as ReturnType<typeof table>;
  const find = grants.findMany;
  grants.findMany = async (query = {}) => {
    const { operations, ...where } = query.where ?? {};
    const exact = (operations as { equals?: string[] } | undefined)?.equals;
    if (!exact) return find(query);
    const rows = await find({ ...query, where });
    return rows.filter((row) => String(row.operations) === String(exact));
  };
  return w;
}

describe.each(ROUTES)('J160/J162 %s', (label, route) => {
  let app: INestApplication;
  const runtime = process.env.NODE_ENV;
  afterEach(async () => {
    process.env.NODE_ENV = runtime;
    await app?.close();
  });
  const call = async (
    w: ReturnType<typeof world>,
    school = SCHOOL,
    user: Row = {},
  ) => {
    app = await moduleOver(w, [TvetModule], user);
    const sent = request(app.getHttpServer())[route.method](route.path(school));
    return route.body ? sent.send(route.body(school)) : sent;
  };
  const readsAList = /list|choices/.test(label);
  const name = (w: ReturnType<typeof world>, family: Family = route.family) =>
    w.named(approverOperation(family));

  it('J160-J162-SCREENS AC1: admits a named staff member with no role label row', async () => {
    const w = world();
    name(w);
    const res = await call(w);
    // Past every guard: the empty store may then answer not-found or refuse
    // the values, never "not permitted".
    expect(res.status).not.toBe(403);
    expect(res.status).not.toBe(401);
    expect(res.status).toBeLessThan(500);
    if (readsAList && !label.includes('voided')) expect(res.status).toBe(200);
    if (label.includes('voided'))
      expect(res.body.code).not.toBe('RELEASE.OPERATION.DISABLED');
    expect(w.rows('user_roles')).toEqual([]);
  });

  it('J160-J162-SCREENS AC1: refuses staff with no nomination', async () => {
    expect((await call(world())).status).toBe(403);
  });

  it('J160-J162-SCREENS AC1: refuses a nomination for the other family only', async () => {
    const w = world();
    name(w, route.family === RULES ? EVIDENCE : RULES);
    expect((await call(w)).status).toBe(403);
  });

  it('J160-J162-SCREENS AC1: refuses the named person at another school', async () => {
    const w = world();
    name(w);
    expect((await call(w, SIBLING)).status).toBe(403);
  });

  it('J160-J162-SCREENS AC1: refuses the named person in a release-restricted runtime', async () => {
    const w = world();
    name(w);
    process.env.NODE_ENV = 'production';
    const res = await call(w);
    // The family fence answers before authentication, on every route alike.
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
  });

  it('J160-J162-SCREENS AC1: refuses a support session', async () => {
    const w = world();
    name(w);
    const res = await call(w, SCHOOL, {
      actorSub: '30000000-0000-4000-8000-000000000009',
    });
    expect(res.status).toBe(403);
  });
});

describe('J160-J162-SCREENS AC3: the approve duty the menu entry follows', () => {
  const duties = (w: ReturnType<typeof world>, school = SCHOOL) =>
    approverDutiesOf(
      w.db as Parameters<typeof approverDutiesOf>[0],
      TENANT,
      school,
      PERSON,
      () => true,
    );

  it.each([
    [RULES, 'BP-TVET-RULE-PUBLICATION-001:APPROVE'],
    [EVIDENCE, 'BP-TVET-EVIDENCE-INVALIDATION-001:APPROVE'],
  ])('answers the person named for %s', async (family, duty) => {
    const w = world();
    w.named(approverOperation(family));
    await expect(duties(w)).resolves.toEqual([duty]);
    await expect(duties(w, SIBLING)).resolves.toEqual([]);
  });

  it('answers nobody who is not named', async () => {
    await expect(duties(world())).resolves.toEqual([]);
  });
});

describe('J160-J162-SCREENS AC4: the school asked is the school served', () => {
  let app: INestApplication;
  afterEach(() => app?.close());

  it.each([
    'competency-rule-choices',
    'outcome-invalidation-choices',
    'competency-rule-requests',
  ])(
    'refuses %s naming one school in the body and another in the query',
    async (path) => {
      const w = world();
      // Role rows at both schools, named at SCHOOL only.
      w.rows('user_roles').push(
        ...[SCHOOL, SIBLING].map((organization_id, index) => ({
          id: `70000000-0000-4000-8000-00000000000${index + 1}`,
          tenant_id: TENANT,
          organization_id,
          user_id: PERSON,
          role: 'TEACHER',
        })),
      );
      w.named(approverOperation(RULES));
      w.named(approverOperation(EVIDENCE));
      app = await moduleOver(w, [TvetModule], { role: 'TEACHER' });
      const res = await request(app.getHttpServer())
        .get(`/tvet/${path}?organization_id=${SIBLING}`)
        .send({ organization_id: SCHOOL });
      expect(res.status).toBe(403);
    },
  );
});
