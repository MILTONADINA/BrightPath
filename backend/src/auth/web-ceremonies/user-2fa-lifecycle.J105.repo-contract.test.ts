// INV-VERIFY-024-TOPOLOGY: the outcome is a property of the composed
// application (which writer, if any, the second-factor routes reach), so the
// complete AppModule is booted with its global guards.
/**
 * J105 (governed user_2fa lifecycle). Decision on record: public.user_2fa gets
 * no writer. The identity provider owns second factors (feature 05 FR-012) and
 * the legacy table stays quarantined.
 *
 * Real: AppModule with every module and global guard, PrismaService over a real
 * PostgreSQL (PGlite) holding the whole migration chain, the sign-in, session,
 * token-validation and ceremony code, and the sessions it stores. Double: only
 * the identity provider's HTTP API, at the fetch boundary.
 */
import { createHmac, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../app-setup';
import { PrismaService } from '../../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../../search/search.service';

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

jest.setTimeout(240_000);

const PROVIDER = 'https://identity.j105.example';
const ORIGIN = 'https://portal.brightpath.example';
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const JWT_SECRET = 'j105-test-user-jwt-secret-32-characters';
const USER = '40000000-0000-4000-8000-000000000001';
const TENANT = '40000000-0000-4000-8000-000000000002';
const PROVIDER_SESSION = '40000000-0000-4000-8000-000000000003';
const PROVIDER_FACTOR = '40000000-0000-4000-8000-000000000004';
const EMAIL = 'staff@j105.example';
const PASSWORD = 'p'.repeat(24);
const CODE = '123456';
const TOTP_SEED = 'J105PROVIDERSEEDCANARY';
const LEGACY_SEED = 'J105LEGACYSEEDCANARY';

const env = {
  NODE_ENV: 'test',
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'test',
  BFF_SESSION_KEYS: 'test',
  BFF_HANDLE_KEY_TEST: Buffer.alloc(32, 11).toString('base64url'),
  BFF_ENCRYPTION_KEY_TEST: Buffer.alloc(32, 12).toString('base64url'),
  BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 13).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '3600',
  BFF_SETUP_LINK_SECONDS: '3600',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
  // The attempt budgets refuse everyone until their limits are configured.
  AUTH_LOGIN_IDENTIFIER_LIMIT: '10',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '600',
  AUTH_CEREMONY_IDENTIFIER_LIMIT: '10',
  AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_CEREMONY_HASH_KEY: Buffer.alloc(32, 14).toString('base64url'),
  AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: '10',
  AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '60',
  AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '900',
  AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '600',
  AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '900',
  SUPABASE_URL: PROVIDER,
  SUPABASE_ANON_KEY: 'a'.repeat(32),
  SUPABASE_SERVICE_ROLE_KEY: 'j105-test-service-role',
  SUPABASE_JWT_SECRET: JWT_SECRET,
  AUTH_JWKS_VALIDATION: 'dual',
  AUTH_HOOK_SECRET: 'j105-test-hook-secret',
  ENCRYPTION_KEY: 'j105-test-encryption-key-32-characters',
  EVENT_FEED_CURSOR_SECRET: 'e'.repeat(48),
  FRONTEND_URL: 'http://localhost:8080',
  CRON_SECRET: 'c'.repeat(48),
};

/**
 * A provider access token for the signed-in person at [aal]. Signed with
 * node:crypto: production keeps one JWT library boundary, and the census that
 * holds it reads this file.
 */
function accessToken(aal: 'aal1' | 'aal2'): string {
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({
    sub: USER,
    email: EMAIL,
    role: 'authenticated',
    session_id: PROVIDER_SESSION,
    aal,
    aud: 'authenticated',
    iss: `${PROVIDER}/auth/v1`,
    iat: now,
    exp: now + 600,
  })}`;
  const mac = createHmac('sha256', JWT_SECRET).update(body).digest('base64url');
  return `${body}.${mac}`;
}

const tokens = (aal: 'aal1' | 'aal2') => ({
  token_type: 'bearer',
  access_token: accessToken(aal),
  refresh_token: `refresh-${aal}`,
});

/** The identity provider: it alone keeps the factor and checks the code. */
const providerCalls: string[] = [];
async function provider(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  if (typeof input !== 'string' || !input.startsWith(`${PROVIDER}/auth/v1/`))
    throw new Error('unexpected network call');
  const path = input.slice(`${PROVIDER}/auth/v1`.length);
  const body = JSON.parse(
    typeof init?.body === 'string' ? init.body : '{}',
  ) as Record<string, unknown>;
  providerCalls.push(`${init?.method ?? 'GET'} ${path}`);
  if (path === '/token?grant_type=password')
    return body.email === EMAIL && body.password === PASSWORD
      ? Response.json(tokens('aal1'))
      : new Response(null, { status: 400 });
  if (path === '/factors')
    return Response.json({
      id: PROVIDER_FACTOR,
      type: 'totp',
      totp: { uri: `otpauth://totp/BrightPath:staff?secret=${TOTP_SEED}` },
    });
  if (path === `/factors/${PROVIDER_FACTOR}/challenge`)
    return Response.json({ id: randomUUID() });
  if (path === `/factors/${PROVIDER_FACTOR}/verify`)
    return body.code === CODE
      ? Response.json(tokens('aal2'))
      : new Response(null, { status: 422 });
  throw new Error(`unexpected provider path ${path}`);
}

describe('J105: second factors belong to the identity provider', () => {
  const saved = { ...process.env };
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let cookie = '';
  let csrf = '';

  beforeAll(async () => {
    const root = resolve(__dirname, '../../../..');
    process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
    process.env.PGLITE_REPLAY_MODULE = resolve(
      root,
      'scripts/lib/pglite-whole-chain-replay.mjs',
    );
    db = await startReleaseAuthorityDb('boot-sign-in');
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    Object.assign(process.env, env);
    jest.spyOn(global, 'fetch').mockImplementation(provider);

    await db.prisma.tenants.create({
      data: {
        id: TENANT,
        name: 'J105 School',
        type: 'school',
        slug: 'j105-school',
        country_code: 'KE',
        status: 'active',
      },
    });
    await db.prisma
      .$executeRaw`INSERT INTO auth.users (id, email) VALUES (${USER}::uuid, ${EMAIL})`;
    await db.prisma.profiles.upsert({
      where: { id: USER },
      create: { id: USER, tenant_id: TENANT, status: 'active' },
      update: { tenant_id: TENANT, status: 'active' },
    });
    await db.prisma.public_users.create({
      data: {
        id: USER,
        tenant_id: TENANT,
        email: EMAIL,
        first_name: 'Factor',
        last_name: 'Owner',
      },
    });
    // A legacy row that claims an enabled factor. It must count for nothing.
    await db.prisma.user_2fa.create({
      data: {
        user_id: USER,
        method: 'totp',
        secret: LEGACY_SEED,
        backup_codes: ['legacy-code'],
        is_enabled: true,
        verified_at: new Date(),
      },
    });

    const { AppModule } =
      jest.requireActual<typeof import('../../app.module')>(
        '../../app.module',
      );
    const module = await Test.createTestingModule({ imports: [AppModule] })
      // The same real PrismaService class over the same database: the
      // embedded server takes one connection at a time.
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
      // The external search engine: nothing on this journey reads it.
      .overrideProvider(SearchService)
      .useValue({})
      .compile();
    app = module.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
    jest.restoreAllMocks();
    process.env = saved;
  });

  const http = () => request(app.getHttpServer());
  const signedIn = () => ({ ...BROWSER, Cookie: cookie, 'X-BP-CSRF': csrf });
  /** The payload inside the application's response envelope. */
  const data = <T>(response: request.Response): T =>
    (response.body as { data: T }).data;
  function keep(response: request.Response) {
    cookie = response.get('Set-Cookie')?.[0].split(';')[0] ?? '';
    csrf = data<{ csrfToken: string }>(response).csrfToken;
  }
  const legacyRows = () =>
    db.prisma.user_2fa.findMany({
      take: 10,
      select: { user_id: true, secret: true, backup_codes: true },
    });

  it('J105: a second factor is enrolled and verified at the identity provider, and public.user_2fa gets no writer', async () => {
    const before = await legacyRows();
    const login = await http()
      .post('/api/v1/auth/web-session/login')
      .set(BROWSER)
      .send({ email: EMAIL, password: PASSWORD });
    expect(login.status).toBe(200);
    keep(login);

    const none = await http()
      .get('/api/v1/auth/web-session/mfa/factors')
      .set(signedIn());
    expect(none.status).toBe(200);
    // The legacy row says "enabled"; the application sees no factor.
    expect(data(none)).toEqual([]);

    const enrolled = await http()
      .post('/api/v1/auth/web-session/mfa/enroll')
      .set(signedIn())
      .send({ intent_id: randomUUID() });
    expect(enrolled.status).toBe(200);
    const { factor_ref: factorRef, otpauth_uri: uri } = data<{
      factor_ref: string;
      otpauth_uri: string;
    }>(enrolled);
    expect(uri).toContain(TOTP_SEED);

    const verified = await http()
      .post('/api/v1/auth/web-session/mfa/verify')
      .set(signedIn())
      .send({ factor_ref: factorRef, code: CODE });
    expect(verified.status).toBe(200);
    expect(data(verified)).toMatchObject({ status: 'ACTIVATED' });
    keep(verified);

    const listed = await http()
      .get('/api/v1/auth/web-session/mfa/factors')
      .set(signedIn());
    expect(listed.status).toBe(200);
    expect(data(listed)).toEqual([{ factor_ref: factorRef }]);

    expect(providerCalls).toEqual(
      expect.arrayContaining([
        'POST /factors',
        `POST /factors/${PROVIDER_FACTOR}/verify`,
      ]),
    );
    const bindings = await db.prisma.mfa_factor_bindings.findMany({
      take: 10,
      where: { user_id: USER },
    });
    expect(bindings).toHaveLength(1);
    expect(bindings[0]).toMatchObject({
      status: 'ACTIVE',
      provider_factor_id: PROVIDER_FACTOR,
    });
    // BrightPath keeps a reference to the provider's factor, never the seed.
    // Column by column: one column is a BigInt, which JSON cannot carry.
    expect(Object.values(bindings[0]).map(String).join(' ')).not.toContain(
      TOTP_SEED,
    );
    expect(await legacyRows()).toEqual(before);
    expect(await db.prisma.user_mfa.count()).toBe(0);
    expect(await db.prisma.backup_codes.count()).toBe(0);
    // The fifth quarantined table has no Prisma model, so it is read directly.
    expect(
      await db.prisma
        .$queryRaw`SELECT count(*)::int AS n FROM public.mfa_backup_codes`,
    ).toEqual([{ n: 0 }]);
  });

  it('J105 refusal: once the stored session is ended, the same caller cannot enrol and the provider is not asked', async () => {
    const out = await http()
      .post('/api/v1/auth/web-session/logout')
      .set(signedIn())
      .send({});
    expect(out.status).toBeLessThan(300);
    const asked = providerCalls.filter((call) => call === 'POST /factors');

    const refused = await http()
      .post('/api/v1/auth/web-session/mfa/enroll')
      .set(signedIn())
      .send({ intent_id: randomUUID() });

    expect(refused.status).toBe(401);
    expect(providerCalls.filter((call) => call === 'POST /factors')).toEqual(
      asked,
    );
    expect(await db.prisma.mfa_factor_bindings.count()).toBe(1);
  });
});
