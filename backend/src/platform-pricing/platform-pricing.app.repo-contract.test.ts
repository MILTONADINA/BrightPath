import 'reflect-metadata';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configureApp } from '../app-setup';
import { SearchService } from '../search/search.service';

/**
 * P8-61 (feature 36 FR-031, FR-032) through the BUILT application: the
 * real AppModule, its global and route guards, its own PrismaService and the
 * committed migrations. Only the search index client is replaced (no search
 * server runs here); no guard, port or database client is. Callers carry a signed bearer;
 * the operator holds only an access_grants row, so every route refuses them.
 * Reads supabase/, so a *.repo-contract.test.ts.
 */
jest.setTimeout(300_000);

const JWT_SECRET = 'pricing-test-user-jwt-secret-32-characters';
const UNKNOWN = '7b0d2a52-7a39-4f2b-9a57-1c2a3d4e5f60';

interface Seeded {
  port: number;
  drafter: string;
  schoolUser: string;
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

// HS256 by node:crypto: one file in src may import the JWT library.
const part = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

const bearer = (userId: string) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({
    sub: userId,
    role: 'authenticated',
    session_id: `session-${userId}`,
    aud: 'authenticated',
    iss: 'https://test.supabase.co/auth/v1',
    iat: now,
    exp: now + 3600,
  })}`;
  const mac = createHmac('sha256', JWT_SECRET).update(body).digest('base64url');
  return `Bearer ${body}.${mac}`;
};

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
    EVENT_FEED_CURSOR_SECRET: 'x'.repeat(40),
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

const price = {
  currency: 'KES',
  period: 'term',
  unit_minor: '1',
  minimum_minor: '1',
  prepaid: true,
  all_modules: true,
  setup_fee_minor: '0',
  sms_pricing: 'at_cost',
};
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
      prices: { KENYA: price, AFRICA: price, WORLD: price },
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

  // FR-032: a stored grant alone admits nobody; the signed roster must name
  // the operator too. Admission and pricing are proved with a roster and
  // step-up in price-list.authority.repo-contract.test.ts.
  it('refuses an operator who holds only a grant, on all six', async () => {
    for (const [method, path, body] of routes()) {
      const answer = await call(method, path, seeded.drafter, body);
      expect([path, answer.status]).toEqual([path, 403]);
    }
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
      await call(
        'post',
        `${BASE}/schools/${seeded.schoolId}/offers`,
        seeded.drafter,
        { ...offerDraft(`forged-${name}`), [name]: value },
      ).expect(400);
  });
});
