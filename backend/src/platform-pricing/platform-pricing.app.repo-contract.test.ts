import 'reflect-metadata';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { signHs256 } from '../common/testing/hs256-token.spec-helper';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configureApp } from '../app-setup';
import { SearchService } from '../search/search.service';

/**
 * P8-61 (feature 36 FR-031, FR-032, FR-034) through the BUILT application: the
 * real AppModule, its global and route guards, its own PrismaService and the
 * committed migrations. Only the search index client is replaced (no search
 * server runs here); no guard, port or database client is. Callers carry a signed bearer;
 * the operators hold only access_grants rows. The prices are synthetic test
 * values entered by two operators. Reads supabase/, so a *.repo-contract.test.ts.
 */
jest.setTimeout(300_000);

const JWT_SECRET = 'pricing-test-user-jwt-secret-32-characters';
const UNKNOWN = '7b0d2a52-7a39-4f2b-9a57-1c2a3d4e5f60';

interface Seeded {
  port: number;
  drafter: string;
  approver: string;
  schoolUser: string;
  tenantId: string;
  schoolId: string;
}

let server: ChildProcessWithoutNullStreams;
let seeded: Seeded;
let app: INestApplication<App>;

function startDatabase(): Promise<Seeded> {
  server = spawn(process.execPath, [
    join(__dirname, 'platform-pricing.pglite-server.mjs'),
  ]);
  let errors = '';
  server.stderr.on('data', (chunk) => (errors += String(chunk)));
  return new Promise((resolve, reject) => {
    server.once('exit', (code) =>
      reject(new Error(`database exited ${code}: ${errors}`)),
    );
    createInterface({ input: server.stdout }).on('line', (line) => {
      if (line.startsWith('{"port"')) resolve(JSON.parse(line) as Seeded);
    });
  });
}

const bearer = (userId: string) =>
  `Bearer ${signHs256(
    {
      sub: userId,
      role: 'authenticated',
      session_id: `session-${userId}`,
      aud: 'authenticated',
      iss: 'https://test.supabase.co/auth/v1',
    },
    JWT_SECRET,
    3600,
  )}`;

beforeAll(async () => {
  seeded = await startDatabase();
  const forRoot = ConfigModule.forRoot.bind(ConfigModule);
  jest
    .spyOn(ConfigModule, 'forRoot')
    .mockImplementation((options) =>
      forRoot({ ...options, ignoreEnvFile: true }),
    );
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${seeded.port}/postgres`,
    PG_POOL_MAX: '1',
    // The per-route budgets are not under test; this suite calls faster.
    THROTTLE_SHORT: '1000',
    THROTTLE_MEDIUM: '1000',
    THROTTLE_LONG: '1000',
    PG_POOL_ACQUIRE_TIMEOUT_MS: '30000',
    AUTH_JWKS_VALIDATION: 'dual',
    AUTH_HOOK_SECRET: 'pricing-test-hook-secret',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_ANON_KEY: 'pricing-test-anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'pricing-test-service-role',
    SUPABASE_JWT_SECRET: JWT_SECRET,
    ENCRYPTION_KEY: 'pricing-test-encryption-key-32-characters',
    EVENT_FEED_CURSOR_SECRET: 'pricing-test-cursor-secret-32-characters',
    FRONTEND_URL: 'http://localhost:8080',
    CRON_SECRET: 'c'.repeat(48),
  });
  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(SearchService)
    .useValue({})
    .compile();
  app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
});

afterAll(async () => {
  await app?.close();
  server?.removeAllListeners('exit');
  server?.stdin.end();
});

interface Price {
  currency: string;
  period: string;
  unit_minor: string;
  minimum_minor: string;
}
const price = (values: Price) => ({
  ...values,
  prepaid: true,
  all_modules: true,
  setup_fee_minor: '0',
  sms_pricing: 'at_cost',
});
const prices = (unitMinor: string) => ({
  KENYA: price({
    currency: 'KES',
    period: 'term',
    unit_minor: unitMinor,
    minimum_minor: '1',
  }),
  AFRICA: price({
    currency: 'USD',
    period: 'term',
    unit_minor: '91',
    minimum_minor: '1',
  }),
  WORLD: price({
    currency: 'USD',
    period: 'month',
    unit_minor: '210',
    minimum_minor: '1',
  }),
});
const offerDraft = (intent: string) => ({
  valid_from: new Date(Date.now() - 60_000).toISOString(),
  valid_to: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  entitlement_ends_at: new Date(Date.now() + 120 * 86_400_000).toISOString(),
  tax_code: 'TEST-TAX',
  tax_rate: '0.0000',
  entitlements: {},
  terms_ref: 'TEST-TERMS-1',
  intent_id: intent,
});

const BASE = '/api/v1/platform/pricing';
const routes = (): [method: 'get' | 'post', path: string, body?: object][] => [
  ['get', `${BASE}/versions?kind=price_list`],
  ['get', `${BASE}/versions/in-force`],
  [
    'post',
    `${BASE}/versions`,
    {
      kind: 'price_list',
      effective_at: new Date(Date.now() + 86_400_000).toISOString(),
      intent_id: 'route-draft',
      prices: prices('1'),
    },
  ],
  [
    'post',
    `${BASE}/versions/${UNKNOWN}/approve`,
    { intent_id: 'route-approve' },
  ],
  ['post', `${BASE}/schools/${seeded.schoolId}/offers`, offerDraft('route-o')],
  [
    'post',
    `${BASE}/school-offers/${UNKNOWN}/approve`,
    { intent_id: 'route-oa' },
  ],
];

function call(
  method: 'get' | 'post',
  path: string,
  userId?: string,
  body?: object,
) {
  const sent = request(app.getHttpServer())[method](path);
  if (userId) void sent.set('Authorization', bearer(userId));
  return body ? sent.send(body) : sent;
}
const asDrafter = (path: string, body: object) =>
  call('post', `${BASE}${path}`, seeded.drafter, body);
const asApprover = (path: string, body: object) =>
  call('post', `${BASE}${path}`, seeded.approver, body);

interface Envelope {
  data: Record<string, unknown>;
}
const dataOf = (body: unknown) => (body as Envelope).data;

describe('the price list and school offer routes of the built application', () => {
  it('refuses all six in a release-restricted runtime', async () => {
    const answers: unknown[] = [];
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      for (const [method, path, body] of routes()) {
        const answer = await call(method, path, seeded.drafter, body);
        answers.push([answer.status, JSON.stringify(answer.body)]);
      }
    } finally {
      process.env.NODE_ENV = previous;
    }
    for (const answer of answers)
      expect(answer).toEqual([
        503,
        expect.stringContaining('RELEASE_AUTHORITY_UNAVAILABLE'),
      ]);
  });

  it('refuses a caller with no sign-in', async () => {
    for (const [method, path, body] of routes())
      await call(method, path, undefined, body).expect(401);
  });

  it('refuses a school account of a tenant, second factor done, on all six', async () => {
    for (const [method, path, body] of routes()) {
      const answer = await call(method, path, seeded.schoolUser, body);
      expect([path, answer.status]).toEqual([path, 403]);
    }
  });

  it('shows no price and no offer while no version is approved', async () => {
    const inForce = await call(
      'get',
      `${BASE}/versions/in-force`,
      seeded.drafter,
    ).expect(200);
    expect(dataOf(inForce.body)).toEqual({
      status: 'unavailable',
      price_list: null,
      region_map: null,
      trial_terms: null,
    });
    const refused = await asDrafter(
      `/schools/${seeded.schoolId}/offers`,
      offerDraft('early'),
    ).expect(409);
    const text = JSON.stringify(refused.body);
    expect(text).toContain('SAAS.OFFER.UNAVAILABLE');
    expect(text).not.toContain('price_amount');
  });

  // FR-034: the seed also holds an archived sibling school with two current
  // learners, so 3 students means that school adds nothing.
  it('prices an offer exactly from the version a second operator approved', async () => {
    const effective = new Date(Date.now() + 8_000);
    const payloads = [
      ['price_list', { prices: prices('12345') }],
      ['region_map', { countries: { KE: 'KENYA' } }],
      ['trial_terms', { terms: { length_days: 14, sms_allowance: 5 } }],
    ] as const;
    for (const [kind, payload] of payloads) {
      const drafted = await asDrafter('/versions', {
        kind,
        effective_at: effective.toISOString(),
        intent_id: `draft-${kind}`,
        ...payload,
      }).expect(201);
      const id = String(dataOf(drafted.body).id);
      // The drafter cannot approve: publishing takes two distinct operators.
      await asDrafter(`/versions/${id}/approve`, {
        intent_id: `self-${kind}`,
      }).expect(409);
      await asApprover(`/versions/${id}/approve`, {
        intent_id: `approve-${kind}`,
      }).expect(201);
    }
    await new Promise((resolve) =>
      setTimeout(resolve, effective.getTime() - Date.now() + 500),
    );
    // A newer price that only one operator has written counts for nothing.
    await asDrafter('/versions', {
      kind: 'price_list',
      effective_at: new Date(Date.now() + 3_000).toISOString(),
      intent_id: 'unapproved-newer',
      prices: prices('99999'),
    }).expect(201);
    await new Promise((resolve) => setTimeout(resolve, 3_500));

    const drafted = await asDrafter(
      `/schools/${seeded.schoolId}/offers`,
      offerDraft('offer-1'),
    ).expect(201);
    expect(dataOf(drafted.body)).toMatchObject({
      state: 'draft',
      tenant_id: seeded.tenantId,
      school_id: seeded.schoolId,
      currency: 'KES',
      active_students: '3',
      amount_minor: '37035',
      price_amount: '370.35',
    });
    const offerId = String(dataOf(drafted.body).offer_id);
    await asDrafter(`/school-offers/${offerId}/approve`, {
      intent_id: 'offer-self',
    }).expect(409);
    const approved = await asApprover(`/school-offers/${offerId}/approve`, {
      intent_id: 'offer-approve',
    }).expect(201);
    expect(dataOf(approved.body)).toMatchObject({
      state: 'approved',
      price_amount: '370.35',
    });
  });

  it('lists the price versions to an operator who holds only a grant', async () => {
    const listed = await call(
      'get',
      `${BASE}/versions?kind=price_list`,
      seeded.drafter,
    ).expect(200);
    expect(dataOf(listed.body)).toMatchObject({
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
    });
    const items = dataOf(listed.body).items as Record<string, unknown>[];
    // The approved version, the newer draft no second operator approved, and
    // the seeded version, which carries no approval.
    expect(items.map((item) => [item.kind, item.state]).sort()).toEqual([
      ['price_list', 'approved'],
      ['price_list', 'draft'],
      ['price_list', 'unapproved'],
    ]);
  });

  it('takes no school, tenant, price or version from the request body', async () => {
    for (const [name, value] of Object.entries({
      school_id: UNKNOWN,
      tenant_id: UNKNOWN,
      price_amount: '1.00',
      amount_minor: '1',
      currency: 'USD',
      active_students: '1',
      price_list_version_id: UNKNOWN,
    }))
      await asDrafter(`/schools/${seeded.schoolId}/offers`, {
        ...offerDraft(`forged-${name}`),
        [name]: value,
      }).expect(400);
  });

  it('refuses a school that is not there', async () => {
    const refused = await asDrafter(
      `/schools/${UNKNOWN}/offers`,
      offerDraft('elsewhere'),
    ).expect(404);
    const text = JSON.stringify(refused.body);
    expect(text).toContain('RESOURCE');
    expect(text).not.toContain('price_amount');
  });
});
