/**
 * PPR-AC10 (R-2, FR-015): the school routes through the product's own guard
 * chain. Only the session is stubbed.
 */
import {
  UnauthorizedException,
  type CanActivate,
  type INestApplication,
} from '@nestjs/common';
import request from 'supertest';
import {
  INSTALLED_TARGET,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import {
  grantStoreFake,
  seedGrant,
  seedOperator,
  table,
} from '../auth/role-grants/role-grants.spec-helper';
import { asPrisma } from '../common/testing/in-memory-where';
import {
  expected,
  runtime,
} from '../platform-payments/platform-payment.spec-helper';
import { PlatformPaymentJournalLedger } from '../platform-payments/platform-payment-ledger';
import { UNBOUND_PLATFORM_PAYMENT_PROVIDERS } from './platform-payment-api.ports';
import {
  INTENT,
  ORG_A,
  ORG_B,
  platformApp,
  type MemoryPlatformStores,
} from './platform-payment-api.spec-helper';

const TENANT = expected.tenantId;
const PAY = 'platform.payment.school_start';
const URL = `/api/v1/platform-payments/${expected.paymentId}`;
const REVIEW = '/api/v1/platform/payments/review';
const HOLDER = '10000000-0000-4000-8000-000000000001';
const ELSEWHERE = '10000000-0000-4000-8000-000000000002';
const STAFF = '10000000-0000-4000-8000-000000000003';
const BURSAR = '10000000-0000-4000-8000-000000000004';
const OWNER = '10000000-0000-4000-8000-000000000005';
const OPERATOR = '10000000-0000-4000-8000-000000000006';
const LABEL_ONLY = '10000000-0000-4000-8000-000000000007';
const GRANT_ONLY = '10000000-0000-4000-8000-000000000008';

const store = grantStoreFake();
store.organizations.rows.push(
  { id: ORG_A, tenant_id: TENANT, type: 'school', is_active: true },
  { id: ORG_B, tenant_id: TENANT, type: 'school', is_active: true },
);
for (const [id, tenant_id] of [
  [HOLDER, TENANT],
  [ELSEWHERE, TENANT],
  [STAFF, TENANT],
  [BURSAR, TENANT],
  [OWNER, TENANT],
  [OPERATOR, null],
  [LABEL_ONLY, null],
  [GRANT_ONLY, null],
] as const)
  store.profiles.rows.push({ id, tenant_id, status: 'active' });

const grant = (principal_id: string, organization_id: string, over = {}) =>
  seedGrant(store, {
    tenant_id: TENANT,
    principal_id,
    organization_id,
    purposes: [],
    operations: [],
    delegable: false,
    mfa_condition: 'REQUIRED',
    ...over,
  });
const member = (who: string, school: string) =>
  grant(who, school, { role: 'teacher', mfa_condition: 'NONE' });
const pays = (who: string, school: string) =>
  grant(who, school, { role: null, operations: [PAY] });

member(HOLDER, ORG_A);
pays(HOLDER, ORG_A);
member(ELSEWHERE, ORG_B);
pays(ELSEWHERE, ORG_B);
member(STAFF, ORG_A);
const ROSTER_ONLY = LABEL_ONLY;
const roster = rosterFixture({
  target: INSTALLED_TARGET,
  issuedAt: new Date(Date.now() - 60_000),
  expiresAt: new Date(Date.now() + 3_600_000),
  rawEntries: [OPERATOR, ROSTER_ONLY].map((person_id) => ({
    person_id,
    capabilities: [
      'platform.payment.review',
      'platform.payment.exit.draft',
      'platform.payment.exit.approve',
    ],
    effective_from: new Date(Date.now() - 60_000).toISOString(),
    expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    revoked: false,
  })),
});

for (const principal_id of [OPERATOR, GRANT_ONLY])
  seedOperator(store, { principal_id, purposes: [], operations: [] });

/** ROLE-LABEL CASES: the labels only a self-signed-up school has. */
const labels = table(
  [
    { user_id: OWNER, tenant_id: TENANT, role: 'owner' },
    { user_id: BURSAR, tenant_id: TENANT, role: 'bursar' },
  ]
    .map((row) => ({ ...row, organization_id: ORG_A as string | null }))
    .concat(
      [LABEL_ONLY, GRANT_ONLY].map((user_id) => ({
        user_id,
        tenant_id: null as never,
        role: 'platform_admin',
        organization_id: null,
      })),
    ),
  [],
);

let secondFactor = true;
const prisma = asPrisma(
  Object.assign(store, {
    user_roles: labels,
    tenants: table([{ id: TENANT, status: 'active', is_active: true }], []),
    tenant_security_settings: table([], []),
    schools: table(
      [{ id: expected.schoolId, tenant_id: TENANT, organization_id: ORG_A }],
      [],
    ),
    user_sessions: table([], []),
    $queryRaw: jest.fn(() =>
      Promise.resolve(
        secondFactor
          ? [
              {
                factor_id: 'factor',
                elevated_at: new Date(),
                principal_epoch: 1,
                has_verified_factor: true,
              },
            ]
          : [],
      ),
    ),
  }),
);

const session: CanActivate = {
  canActivate(context) {
    const req = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string>; user: object }>();
    const sub = req.headers['x-person'];
    if (!sub) throw new UnauthorizedException();
    req.user = {
      sub,
      tenant_id: [OPERATOR, LABEL_ONLY, GRANT_ONLY].includes(String(sub))
        ? null
        : TENANT,
      sessionId: 'session-1',
      ...(req.headers['x-support'] ? { actorSub: OPERATOR } : {}),
    };
    return true;
  },
};

let app: INestApplication;
let stores: MemoryPlatformStores;
beforeAll(async () => {
  ({ app, stores } = await platformApp(UNBOUND_PLATFORM_PAYMENT_PROVIDERS, {
    prisma,
    session,
    roster,
  }));
});
afterAll(() => app.close());
beforeEach(() => {
  secondFactor = true;
});

const BILLS = '/api/v1/platform-payment-bills';
const PUBLISH = `${BILLS}/${expected.invoiceId}/schools/${expected.schoolId}/quote`;
const bills = (who: string) =>
  request(app.getHttpServer()).get(BILLS).set('x-person', who);
const publish = (who: string) =>
  request(app.getHttpServer())
    .post(PUBLISH)
    .set('x-person', who)
    .set('Idempotency-Key', INTENT)
    .send({ intent_id: INTENT });

const read = (who: string) =>
  request(app.getHttpServer()).get(URL).set('x-person', who);

describe('PPR-AC10 the stored grant admits at its own school', () => {
  it('admits a person who has only stored grants', async () => {
    const response = await read(HOLDER);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'not_started' });
  });

  it('answers a holder of another school as for a missing quote', async () => {
    expect((await read(ELSEWHERE)).status).toBe(404);
  });

  it('refuses a staff member without the grant', async () => {
    expect((await read(STAFF)).status).toBe(403);
  });

  it('refuses the holder without a second factor', async () => {
    secondFactor = false;
    expect((await read(HOLDER)).status).toBe(403);
  });

  it('refuses a support session of the holder and of the owner', async () => {
    for (const who of [HOLDER, OWNER])
      expect((await read(who).set('x-support', '1')).status).toBe(403);
  });

  it('role-label case: the owner label alone admits nothing', async () => {
    expect((await read(OWNER)).status).toBe(403);
  });

  it('role-label case: a bursar label alone admits nothing', async () => {
    expect((await read(BURSAR)).status).toBe(403);
  });

  it('PPR-AC7: admits roster duty plus live grant and refuses either alone', async () => {
    const list = (who: string) =>
      request(app.getHttpServer()).get(REVIEW).set('x-person', who);
    expect((await list(OPERATOR)).status).toBe(200);
    expect((await list(ROSTER_ONLY)).status).toBe(403);
    expect((await list(GRANT_ONLY)).status).toBe(403);
  });

  it('keeps the operator review list from every school person', async () => {
    for (const who of [HOLDER, OWNER])
      expect(
        (await request(app.getHttpServer()).get(REVIEW).set('x-person', who))
          .status,
      ).toBe(403);
  });
});

describe('PPR-AC12 the stored grant lists bills and publishes a quote', () => {
  it('lists the bill of its school to a stored-grant holder', async () => {
    const response = await bills(HOLDER);
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      expect.objectContaining({
        school_id: expected.schoolId,
        invoice_id: expected.invoiceId,
        due_minor: expected.amountMinor,
      }),
    ]);
  });

  it('publishes a quote and answers the same payment again', async () => {
    const first = await publish(HOLDER);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({
      payment_id: expected.paymentId,
      status: 'not_started',
      amount_minor: expected.amountMinor,
    });
    expect((await publish(HOLDER)).body.payment_id).toBe(expected.paymentId);
  });

  it('shows another school nothing and publishes nothing for it', async () => {
    expect((await bills(ELSEWHERE)).body.items).toEqual([]);
    stores.touches = [];
    expect((await publish(ELSEWHERE)).status).toBe(404);
    expect(stores.touches).not.toContain('billing.publish');
  });

  it('refuses no grant, a bursar label and a support session', async () => {
    stores.touches = [];
    for (const who of [STAFF, BURSAR]) {
      expect((await bills(who)).status).toBe(403);
      expect((await publish(who)).status).toBe(403);
    }
    expect((await bills(HOLDER).set('x-support', '1')).status).toBe(403);
    expect((await publish(HOLDER).set('x-support', '1')).status).toBe(403);
    expect(stores.touches).toEqual([]);
  });

  it('refuses a request that names an amount', async () => {
    const response = await publish(HOLDER).send({ amount_minor: '1' });
    expect(response.status).toBe(400);
  });
});

describe('PPR-AC14 the held-exit routes admit a rostered live operator only', () => {
  const DRAFT = `/api/v1/platform/payments/${expected.paymentId}/held-exits`;
  const EXIT = '/api/v1/platform/payments/held-exits/' + INTENT;
  const calls = [
    [DRAFT, { intent_id: INTENT, exit: 'return_owed', reason: 'why' }],
    [`${EXIT}/approval`, { intent_id: INTENT }],
    [`${EXIT}/return`, { intent_id: INTENT, provider_return_ref: 're_1' }],
  ] as const;
  const post = (who: string, url: string, body: object) =>
    request(app.getHttpServer())
      .post(url)
      .set('x-person', who)
      .set('Idempotency-Key', INTENT)
      .send(body);

  it('refuses the label alone and every school person', async () => {
    stores.touches = [];
    for (const who of [LABEL_ONLY, HOLDER, OWNER, BURSAR])
      for (const [url, body] of calls)
        expect((await post(who, url, body)).status).toBe(403);
    expect(stores.touches).toEqual([]);
  });

  it('refuses a live grant off the roster, and a support session', async () => {
    stores.touches = [];
    for (const [url, body] of calls) {
      expect((await post(GRANT_ONLY, url, body)).status).toBe(403);
      const support = await post(OPERATOR, url, body).set('x-support', '1');
      expect(support.status).toBe(403);
    }
    expect(stores.touches).toEqual([]);
  });

  it('admits the rostered live operator without any label on all three', async () => {
    await new PlatformPaymentJournalLedger(stores.journal, runtime).reserve(
      expected,
      'stripe',
      'acct_test1',
    );
    for (const [url, body] of calls)
      expect((await post(OPERATOR, url, body)).status).toBe(200);
  });
});
