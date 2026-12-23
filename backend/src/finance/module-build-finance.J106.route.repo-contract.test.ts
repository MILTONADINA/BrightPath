import { randomBytes, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { PrismaService } from '../prisma/prisma.service';
import { SearchService } from '../search/search.service';
import {
  type ReleaseAuthorityDb,
  startReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';

/**
 * J106 through the shipped wiring: the complete AppModule, every global guard,
 * SupabaseGuard, RolesGuard, the validation pipe and the real Prisma client over
 * the repository's whole migration chain (PGlite). The caller is admitted only
 * by stored records (profile, user_roles and tenant subscription rows). The only override is the
 * external search service (no Meilisearch here); no guard or finance provider is
 * replaced. The token is signed with a test secret in place of the provider. The
 * runtime is
 * NODE_ENV=test: no release profile admits these routes, and the provider-owned
 * auth.sessions liveness read runs only in production.
 */
jest.setTimeout(240_000);

const saved = { ...process.env };
const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );
// Generated per run: the file holds no key-like literal.
const generated = () => randomBytes(32).toString('base64url');
const SECRET = generated();
const testEnvironment = {
  NODE_ENV: 'test',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_ANON_KEY: generated(),
  SUPABASE_SERVICE_ROLE_KEY: generated(),
  SUPABASE_JWT_SECRET: SECRET,
  AUTH_JWKS_VALIDATION: 'dual',
  AUTH_HOOK_SECRET: generated(),
  ENCRYPTION_KEY: generated(),
  EVENT_FEED_CURSOR_SECRET: generated(),
  FRONTEND_URL: 'http://localhost:8080',
  CRON_SECRET: generated(),
};

const tenant = randomUUID();
const school = randomUUID();
const preparer = randomUUID();
const session = randomUUID();
const student = randomUUID();
const year = randomUUID();
const invoice = randomUUID();

let db: ReleaseAuthorityDb;
let app: INestApplication;
/** The application's own client: PGlite serves one connection at a time. */
let store: PrismaService;

beforeAll(async () => {
  Object.assign(process.env, testEnvironment);
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  // The booted application holds more than one connection.
  process.env.PGLITE_MAX_CONNECTIONS = '10';
  // Sets DATABASE_URL, which the application's own PrismaService then reads.
  db = await startReleaseAuthorityDb('boot-sign-in');
  const sql = db.prisma;
  await sql.$executeRaw`INSERT INTO public.tenants
    (id, name, type, slug, country_code, currency, timezone)
    VALUES (${tenant}::uuid, 'J106 route proof', 'school', 'finance-j106-route',
      'KE', 'KES', 'Africa/Nairobi')`;
  // ADR-006 requires the organization and its school profile in one commit.
  await sql.$transaction(async (tx) => {
    await tx.$executeRaw`INSERT INTO public.organizations
      (id, tenant_id, name, type)
      VALUES (${school}::uuid, ${tenant}::uuid, 'Synthetic leaf', 'school')`;
    await tx.$executeRaw`INSERT INTO public.schools
      (tenant_id, organization_id, name, type, level)
      VALUES (${tenant}::uuid, ${school}::uuid, 'Synthetic leaf', 'k12',
        'primary')`;
  });
  await sql.$executeRaw`INSERT INTO auth.users (id)
    VALUES (${preparer}::uuid)`;
  await sql.$executeRaw`INSERT INTO public.users
    (id, tenant_id, email, first_name, last_name)
    VALUES (${preparer}::uuid, ${tenant}::uuid, 'j106@example.test',
      'Synthetic', 'Preparer')
    ON CONFLICT (id) DO NOTHING`;
  await sql.$executeRaw`INSERT INTO public.profiles
    (id, tenant_id, organization_id)
    VALUES (${preparer}::uuid, ${tenant}::uuid, ${school}::uuid)
    ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id,
      organization_id = EXCLUDED.organization_id`;
  await sql.$executeRaw`INSERT INTO public.user_roles
    (user_id, tenant_id, organization_id, role)
    VALUES (${preparer}::uuid, ${tenant}::uuid, ${school}::uuid, 'finance')`;
  await sql.$executeRaw`INSERT INTO public.tenant_subscription
    (tenant_id, status) VALUES (${tenant}::uuid, 'active')`;
  await sql.$executeRaw`INSERT INTO public.students
    (id, tenant_id, organization_id, admission_number, first_name, last_name)
    VALUES (${student}::uuid, ${tenant}::uuid, ${school}::uuid, 'J106-1',
      'Synthetic', 'Learner')`;
  await sql.$executeRaw`INSERT INTO public.academic_years
    (id, tenant_id, name, start_date, end_date, is_current, status)
    VALUES (${year}::uuid, ${tenant}::uuid, '2026', '2026-01-01', '2026-12-31',
      true, 'active')`;

  await sql.$disconnect();

  const { AppModule } =
    jest.requireActual<typeof import('../app.module')>('../app.module');
  const module = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(SearchService)
    .useValue({})
    .compile();
  app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
  store = app.get(PrismaService);
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  process.env = { ...saved };
});

const bearer = () =>
  `Bearer ${sign(
    {
      sub: preparer,
      role: 'authenticated',
      email: 'j106@example.test',
      session_id: session,
    },
    SECRET,
    {
      algorithm: 'HS256',
      audience: 'authenticated',
      issuer: `${testEnvironment.SUPABASE_URL}/auth/v1`,
      expiresIn: 600,
    },
  )}`;

const body = {
  invoice_number: 'J106-ROUTE-1',
  student_id: student,
  academic_year_id: year,
  issue_date: '2026-12-22',
  due_date: '2026-12-31',
  status: 'pending',
  client_request_id: invoice,
  items: [
    {
      description: 'Tuition',
      quantity: 2,
      unit_price: '50.05',
      amount: '100.10',
    },
    { description: 'Library', amount: '25.20' },
  ],
};

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const post = () =>
  request(server())
    .post('/api/v1/finance/invoices')
    .set('Authorization', bearer())
    .send(body);
const read = () =>
  request(server())
    .get(`/api/v1/finance/invoices/${invoice}`)
    .set('Authorization', bearer());
const stored = async () => ({
  invoices: await store.invoices.count({ where: { tenant_id: tenant } }),
  lines: await store.invoice_items.count({ where: { tenant_id: tenant } }),
});

it('J106 the invoice route writes one invoice with its two lines and reads them back for a stored finance role', async () => {
  await request(server())
    .post('/api/v1/finance/invoices')
    .send(body)
    .expect(401);
  expect(await stored()).toEqual({ invoices: 0, lines: 0 });

  // The wire carries exact decimal text inside the response envelope.
  const invoiceOnWire = {
    id: invoice,
    organization_id: school,
    currency: 'KES',
    total_amount: '125.3',
    balance: '125.3',
    status: 'pending',
  };
  const linesOnWire = [
    { description: 'Library', quantity: 1, amount: '25.2' },
    { description: 'Tuition', quantity: 2, amount: '100.1' },
  ];
  const byDescription = (response: request.Response) =>
    (
      response.body as { data: { invoiceItems: { description: string }[] } }
    ).data.invoiceItems
      .slice()
      .sort((x, y) => x.description.localeCompare(y.description));

  const created = await post();
  expect([created.status, created.body]).toMatchObject([
    201,
    { success: true, data: invoiceOnWire },
  ]);
  expect(byDescription(created)).toMatchObject(linesOnWire);
  expect(await stored()).toEqual({ invoices: 1, lines: 2 });

  const found = await read();
  expect([found.status, found.body]).toMatchObject([
    200,
    { success: true, data: invoiceOnWire },
  ]);
  expect(byDescription(found)).toMatchObject(linesOnWire);

  await post().expect(201);
  expect(await stored()).toEqual({ invoices: 1, lines: 2 });

  // Admission is the stored record: without it the same token is refused.
  await store.$executeRaw`DELETE FROM public.user_roles
    WHERE tenant_id = ${tenant}::uuid AND user_id = ${preparer}::uuid`;
  await post().expect(403);
  await read().expect(403);
  expect(await stored()).toEqual({ invoices: 1, lines: 2 });
});
