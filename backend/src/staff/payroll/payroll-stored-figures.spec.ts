/**
 * Feature 29 D29-STORED-FIGURES (BM-200): a run takes no rule, rate, amount,
 * currency or employee figure from its request. Real routes, real guard chain,
 * access_grants only; the sign-in guard is the one guard replaced.
 */
import { INestApplication } from '@nestjs/common';
import {
  boot,
  call,
  OTHER_TENANT,
  PREPARER,
  SIBLING_PREPARER,
  type World,
  world,
} from './payroll-grant-world.spec-helper';
import {
  createRunDto,
  ORG,
  OTHER_ORG,
  PAYROLL_ENV,
  RULE_SET,
  runRequest,
  seedStoredPayroll,
} from './payroll-test-fixture';

const saved = Object.fromEntries(
  Object.keys(PAYROLL_ENV).map((k) => [k, process.env[k]]),
);
let apps: INestApplication[] = [];
beforeEach(() => Object.assign(process.env, PAYROLL_ENV));
afterEach(async () => {
  for (const app of apps) await app.close();
  apps = [];
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

async function start(arrange: (w: World) => void = () => undefined) {
  const w = world();
  w.named(PREPARER, 'payroll.prepare');
  arrange(w);
  // The global validation pipe of the deployed app is installed.
  const app = await boot(w, true);
  apps.push(app);
  return { w, app };
}

const REQUEST = runRequest(createRunDto());
const RUNS = '/payroll/runs';

/** Every payroll table a run writes. */
const written = (w: World) =>
  [
    ...w.db.__tables.payroll_runs,
    ...w.db.__tables.payroll_cohort_members,
    ...w.db.__tables.payroll_cohort_inputs,
  ].length;

async function lines(app: INestApplication) {
  const made = await call(app, 'post', RUNS, PREPARER, REQUEST).expect(201);
  const { runId } = made.body as { runId: string };
  const done = await call(
    app,
    'post',
    `${RUNS}/${runId}/calculations`,
    PREPARER,
  ).expect(201);
  const { result } = done.body as {
    result: { lines: unknown[]; currency: string; contentDigest: string };
  };
  return { runId, result };
}

const scenario = createRunDto();

describe('D29-STORED-FIGURES a request carrying a figure', () => {
  it.each<[string, object]>([
    ['a rule set', { ruleSets: [RULE_SET] }],
    ['employee figures', { members: scenario.members }],
    ['a currency', { currency: 'ZAR' }],
    ['a country', { countryCode: 'ZA' }],
    ['a rate', { rate: '0.5000' }],
    ['an amount', { amount: '999999.00' }],
  ])('is refused when it sends %s, and stores nothing', async (_n, extra) => {
    const { w, app } = await start();
    const refused = await call(app, 'post', RUNS, PREPARER, {
      ...REQUEST,
      ...extra,
    });
    expect([refused.status, refused.body.code]).toEqual([
      422,
      'payroll.request_field_refused',
    ]);
    expect(written(w)).toBe(0);
  });

  it('is refused on a source change too', async () => {
    const { w, app } = await start();
    const { runId } = await lines(app);
    const before = written(w);
    const refused = await call(
      app,
      'post',
      `${RUNS}/${runId}/source-changes`,
      PREPARER,
      { members: scenario.members },
    );
    expect([refused.status, refused.body.code]).toEqual([
      422,
      'payroll.request_field_refused',
    ]);
    expect(written(w)).toBe(before);
  });
});

describe('D29-STORED-FIGURES the figures come from stored approved records', () => {
  it('gives the same figures twice and records the versions used', async () => {
    const first = await start();
    const second = await start();
    const a = await lines(first.app);
    const b = await lines(second.app);
    expect(a.result.lines.length).toBeGreaterThan(0);
    expect(b.result.lines).toEqual(a.result.lines);
    expect(a.result.currency).toBe('ZAR');
    const { db } = first.w;
    expect(db.__tables.payroll_runs[0].rule_set_id).toBe(
      db.__tables.payroll_rule_sets[0].id,
    );
    expect(
      db.__tables.payroll_cohort_members.map((m) => [
        m.employee_id,
        m.compensation_version_id,
        m.employment_version_id,
        m.inputs_digest,
      ]),
    ).toEqual(
      db.__tables.payroll_pay_terms.map((t) => [
        t.employee_id,
        t.id,
        t.employment_version_id,
        t.content_digest,
      ]),
    );
    expect(db.__tables.payroll_rule_sets).toHaveLength(1);
  });

  it("reads no rule set or terms of another school, tenant or the tenant's shared row", async () => {
    const clean = await start();
    const expected = await lines(clean.app);
    const { w, app } = await start();
    const rules = w.db.__tables.payroll_rule_sets;
    const terms = w.db.__tables.payroll_pay_terms;
    const [rule] = rules;
    const [term] = terms;
    // Each decoy is approved and covers the period: reading one is visible.
    const places: [string, unknown, string | null][] = [
      ['sibling', rule.tenant_id, OTHER_ORG],
      ['foreign', OTHER_TENANT, ORG],
      ['shared', rule.tenant_id, null],
    ];
    for (const [id, tenant_id, organization_id] of places) {
      rules.push({ ...rule, id, tenant_id, organization_id });
      terms.push({ ...term, id, tenant_id, organization_id });
    }
    const got = await lines(app);
    expect(got.result.lines).toEqual(expected.result.lines);
    expect(w.db.__tables.payroll_runs[0].rule_set_id).toBe(rule.id);
  });

  it('a source change reads the stored terms again', async () => {
    const { w, app } = await start();
    const { runId } = await lines(app);
    const path = `${RUNS}/${runId}/source-changes`;
    const same = await call(app, 'post', path, PREPARER).expect(201);
    expect(same.body.changed).toBe(false);
    const raised = createRunDto();
    raised.members[0].base.amount = '1100.00';
    seedStoredPayroll(w.db, raised, w.db.__tables.staff[0].tenant_id);
    const changed = await call(app, 'post', path, PREPARER).expect(201);
    expect(changed.body.changed).toBe(true);
  });

  type Arrange = (w: World) => void;
  const terms = (w: World) => w.db.__tables.payroll_pay_terms;
  const rules = (w: World) => w.db.__tables.payroll_rule_sets;
  const another = (row: Record<string, unknown>) => ({ ...row, id: 'second' });
  it.each<[string, Arrange, string]>([
    [
      'no rule set is approved',
      (w) => (rules(w)[0].approved_at = null),
      'payroll.rule_set_unavailable',
    ],
    [
      'two approved rule sets cover the period',
      (w) => rules(w).push(another(rules(w)[0])),
      'payroll.rule_set_ambiguous',
    ],
    [
      'no pay terms are approved',
      (w) => terms(w).forEach((t) => (t.approved_by = null)),
      'payroll.cohort_empty',
    ],
    [
      'one person has two versions in force',
      (w) => terms(w).push(another(terms(w)[0])),
      'payroll.cohort_duplicate',
    ],
    [
      'terms start inside the period',
      (w) => (terms(w)[0].effective_from = new Date('2026-11-15T00:00:00Z')),
      'payroll.pay_terms_unavailable',
    ],
    [
      'terms end inside the period',
      (w) => (terms(w)[0].effective_to = new Date('2026-11-15T00:00:00Z')),
      'payroll.pay_terms_unavailable',
    ],
  ])('refuses and stores nothing when %s', async (_why, arrange, code) => {
    const { w, app } = await start(arrange);
    const refused = await call(app, 'post', RUNS, PREPARER, REQUEST);
    expect([refused.status, refused.body.code]).toEqual([422, code]);
    expect(written(w)).toBe(0);
  });
});

describe("D29-STORED-FIGURES a holder of another school's grant", () => {
  const sibling = (w: World) =>
    w.named(SIBLING_PREPARER, 'payroll.prepare', {
      organization_id: OTHER_ORG,
    });

  it('gets nothing of this school', async () => {
    const { w, app } = await start(sibling);
    const refused = await call(app, 'post', RUNS, SIBLING_PREPARER, REQUEST);
    expect(refused.status).toBe(403);
    expect(written(w)).toBe(0);
    const { runId } = await lines(app);
    await call(app, 'get', `${RUNS}/${runId}`, SIBLING_PREPARER).expect(404);
    await call(
      app,
      'post',
      `${RUNS}/${runId}/calculations`,
      SIBLING_PREPARER,
    ).expect(404);
  });

  it('finds nothing stored for its own school', async () => {
    const { w, app } = await start(sibling);
    const own = await call(app, 'post', RUNS, SIBLING_PREPARER, {
      ...REQUEST,
      organizationId: OTHER_ORG,
    });
    expect([own.status, own.body.code]).toEqual([422, 'payroll.cohort_empty']);
    expect(written(w)).toBe(0);
  });
});
