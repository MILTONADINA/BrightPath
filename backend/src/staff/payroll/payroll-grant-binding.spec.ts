/**
 * Feature 29 D29-GRANTS (feature 30 FR-072): the payroll routes are opened by
 * the stored named school grants, over the grant-only world.
 */
import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  ADMIN,
  APPROVER,
  boot,
  call,
  OFFICER,
  OTHER_TENANT,
  PAST,
  PREPARER,
  SIBLING_PREPARER,
  type World,
  world,
} from './payroll-grant-world.spec-helper';
import {
  createRunDto,
  OTHER_ORG,
  PAYROLL_ENV,
  runRequest,
} from './payroll-test-fixture';

const SOMEWHERE = randomUUID();
/** One route per payroll capability a school can grant. */
const ROUTES: [string, 'get' | 'post', string, object?][] = [
  ['payroll.prepare', 'post', '/payroll/runs', runRequest(createRunDto())],
  ['payroll.approve', 'post', `/payroll/runs/${SOMEWHERE}/approvals`],
  ['payroll.export', 'post', `/payroll/runs/${SOMEWHERE}/payslips`],
  [
    'payroll.payment.initiate',
    'post',
    `/payroll/runs/${SOMEWHERE}/instructions`,
    { intentId: 'intent-bind-01' },
  ],
  ['payroll.reconcile', 'post', '/payroll/payment-reconciliations', {}],
  [
    'payroll.recovery',
    'get',
    `/payroll/runs/${SOMEWHERE}/recovery/instructions`,
  ],
];

const saved = Object.fromEntries(
  Object.keys(PAYROLL_ENV).map((k) => [k, process.env[k]]),
);
let app: INestApplication;
beforeEach(() => Object.assign(process.env, PAYROLL_ENV));
afterEach(async () => {
  await app.close();
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

const REFUSED = { status: 403, code: 'payroll.capability_required' };
const answer = (r: { status: number; body: { code?: string } }) => ({
  status: r.status,
  code: r.body.code,
});

describe.each(ROUTES)('D29-GRANTS %s', (capability, method, path, body) => {
  it.each<[string, (w: World) => unknown]>([
    ['no grant', () => undefined],
    [
      'an administrator of the school with no named grant',
      (w) => w.grant(OFFICER, { role: 'school_administrator' }),
    ],
    [
      'a grant at a sibling school',
      (w) => w.named(OFFICER, capability, { organization_id: OTHER_ORG }),
    ],
    [
      'a grant of another tenant',
      (w) => w.named(OFFICER, capability, { tenant_id: OTHER_TENANT }),
    ],
    [
      'an ended grant',
      (w) => w.named(OFFICER, capability, { effective_to: PAST }),
    ],
    ['a revoked grant', (w) => w.revoke(w.named(OFFICER, capability))],
  ])('refuses %s', async (_why, arrange) => {
    const w = world();
    arrange(w);
    app = await boot(w);
    expect(answer(await call(app, method, path, OFFICER, body))).toEqual(
      REFUSED,
    );
  });

  it('admits the stored named grant, and only with the second factor and the real actor', async () => {
    const w = world();
    w.named(OFFICER, capability);
    app = await boot(w);
    const admitted = await call(app, method, path, OFFICER, body);
    expect(admitted.body.code).not.toBe(REFUSED.code);
    expect([201, 404, 422]).toContain(admitted.status);
    const weak = await call(app, method, path, OFFICER, body, {
      'x-assurance': 'aal1',
    });
    expect(weak.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
    const borrowed = await call(app, method, path, OFFICER, body, {
      'x-impersonator': ADMIN,
    });
    expect(answer(borrowed)).toEqual(REFUSED);
  });
});

describe('D29-GRANTS through a run', () => {
  async function approvedRun(w: World) {
    w.named(PREPARER, 'payroll.prepare');
    w.named(APPROVER, 'payroll.approve');
    w.named(APPROVER, approverOperation('payroll.run_approval'), {
      mfa_condition: 'NONE',
      effective_to: new Date(Date.now() + 86_400_000),
    });
    app = await boot(w);
    const created = await call(
      app,
      'post',
      '/payroll/runs',
      PREPARER,
      runRequest(createRunDto()),
    );
    expect(answer(created)).toEqual({ status: 201, code: undefined });
    const { runId } = created.body as { runId: string };
    await call(
      app,
      'post',
      `/payroll/runs/${runId}/calculations`,
      PREPARER,
    ).expect(201);
    await call(
      app,
      'post',
      `/payroll/runs/${runId}/approvals`,
      APPROVER,
    ).expect(201);
    return runId;
  }

  it('prepares, approves, exports, initiates and reads recovery on stored grants', async () => {
    const w = world();
    const runId = await approvedRun(w);
    w.named(OFFICER, 'payroll.export');
    w.named(OFFICER, 'payroll.payment.initiate');
    w.named(OFFICER, 'payroll.recovery');
    await call(app, 'post', `/payroll/runs/${runId}/payslips`, OFFICER, {
      intentId: 'intent-bind-slips',
    }).expect(201);
    await call(app, 'post', `/payroll/runs/${runId}/instructions`, OFFICER, {
      intentId: 'intent-bind-run-01',
    }).expect(201);
    await call(
      app,
      'get',
      `/payroll/runs/${runId}/recovery/instructions`,
      OFFICER,
    ).expect(200);
  });

  it('[J167] a stored payroll.export holder makes and reads a bank file that names staff ids only', async () => {
    const w = world();
    const runId = await approvedRun(w);
    w.named(OFFICER, 'payroll.export');
    const made = await call(
      app,
      'post',
      `/payroll/runs/${runId}/bank-exports`,
      OFFICER,
      { intentId: 'intent-bind-file' },
    ).expect(201);
    const { exportId } = made.body as { exportId: string };
    const file = await call(
      app,
      'get',
      `/payroll/runs/${runId}/bank-exports/${exportId}?purpose=payroll.bank_file`,
      OFFICER,
    ).expect(200);
    const { bytes } = file.body as { bytes: string };
    expect(bytes.split('\n')[1]).toBe('staff_id,currency,net_amount');
  });

  it('does not show a sibling school the run', async () => {
    const w = world();
    const runId = await approvedRun(w);
    w.named(SIBLING_PREPARER, 'payroll.prepare', {
      organization_id: OTHER_ORG,
    });
    await call(app, 'get', `/payroll/runs/${runId}`, SIBLING_PREPARER).expect(
      404,
    );
    const listed = await call(app, 'get', '/payroll/runs', SIBLING_PREPARER);
    expect((listed.body as { items: unknown[] }).items).toEqual([]);
  });

  it('keeps payroll.aggregate.read refused: no school may grant it', async () => {
    const w = world();
    w.named(OFFICER, 'payroll.aggregate.read');
    app = await boot(w);
    expect(
      answer(
        await call(
          app,
          'get',
          `/payroll/runs/${SOMEWHERE}/aggregates`,
          OFFICER,
        ),
      ),
    ).toEqual(REFUSED);
  });
});
