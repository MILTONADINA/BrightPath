// INV-VERIFY-024-TOPOLOGY: admission is a property of the composed application
// (session, two-step, release and grant guards), so AppModule is booted whole.
/**
 * Feature 96 FR-016 (BP-INVOICE-ISSUE-001): a fee run over HTTP is admitted by
 * the stored role grant alone, and only at the grant's school.
 *
 * Real: AppModule with every guard, PrismaService over a real PostgreSQL
 * (PGlite) holding the whole migration chain, sign-in and two-step. Supplied:
 * the release admission a staging boot policy would sign, and the identity
 * provider's HTTP API at the fetch boundary.
 */
import { createHmac, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { buildFinanceReleaseAdmission } from '../finance-collection/applicability/finance-collection-release-admission.helper';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../search/search.service';
import {
  publishLink,
  seedCohort,
  seedFeeVersion,
  seedMembership,
  seedSchool,
  seedStudent,
  seedTenant,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

jest.setTimeout(240_000);

const PROVIDER = 'https://identity.fees.example';
const ORIGIN = 'https://portal.brightpath.example';
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const JWT_SECRET = 'j'.repeat(40);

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
  SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(32),
  SUPABASE_JWT_SECRET: JWT_SECRET,
  AUTH_JWKS_VALIDATION: 'dual',
  AUTH_HOOK_SECRET: 'h'.repeat(32),
  ENCRYPTION_KEY: 'k'.repeat(40),
  EVENT_FEED_CURSOR_SECRET: 'e'.repeat(48),
  FRONTEND_URL: 'http://localhost:8080',
  CRON_SECRET: 'c'.repeat(48),
};

const person = (label: string) => ({
  id: randomUUID(),
  email: `${label}@fees.example`,
  providerSession: randomUUID(),
  factor: randomUUID(),
});
type Person = ReturnType<typeof person>;

const PEOPLE = { here: person('here'), sibling: person('sibling') };

/**
 * HS256 with node:crypto: production keeps one JWT library boundary, and the
 * census that holds it reads this file.
 */
function hs256(claims: object): string {
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({
    ...claims,
    aud: 'authenticated',
    iss: `${PROVIDER}/auth/v1`,
    iat: now,
    exp: now + 600,
  })}`;
  const mac = createHmac('sha256', JWT_SECRET).update(body).digest('base64url');
  return `${body}.${mac}`;
}

/** The claims of the bearer the application sends back to the provider. */
function claimsOf(bearer: string): { sub?: string } {
  const payload = bearer.split('.')[1] ?? 'e30';
  return JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
    sub?: string;
  };
}

const tokens = (who: Person, aal: 'aal1' | 'aal2') => ({
  token_type: 'bearer',
  refresh_token: `refresh-${who.id}-${aal}`,
  access_token: hs256({
    sub: who.id,
    email: who.email,
    role: 'authenticated',
    session_id: who.providerSession,
    aal,
  }),
});

/** The identity provider: password sign-in and one second factor each. */
async function provider(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  if (typeof input !== 'string' || !input.startsWith(`${PROVIDER}/auth/v1/`))
    throw new Error('unexpected network call');
  const path = input.slice(`${PROVIDER}/auth/v1`.length);
  const body = JSON.parse(
    typeof init?.body === 'string' ? init.body : '{}',
  ) as { email?: string };
  const people = Object.values(PEOPLE);
  if (path === '/token?grant_type=password') {
    const who = people.find((p) => p.email === body.email);
    return who
      ? Response.json(tokens(who, 'aal1'))
      : new Response(null, { status: 400 });
  }
  const bearer = new Headers(init?.headers).get('authorization') ?? '';
  const who = people.find((p) => p.id === claimsOf(bearer).sub);
  if (!who) throw new Error(`unexpected provider caller on ${path}`);
  if (path === '/factors')
    return Response.json({
      id: who.factor,
      type: 'totp',
      totp: { uri: `otpauth://totp/BrightPath:staff?secret=${'S'.repeat(16)}` },
    });
  if (path === `/factors/${who.factor}/challenge`)
    return Response.json({ id: randomUUID() });
  if (path === `/factors/${who.factor}/verify`)
    return Response.json(tokens(who, 'aal2'));
  throw new Error(`unexpected provider path ${path}`);
}

describe('BP-INVOICE-ISSUE-001 fee run admission by stored grant', () => {
  const saved = { ...process.env };
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let school: SeededSchool;
  let versionId = '';
  let learner = '';
  const headers = new Map<string, Record<string, string>>();
  const http = () => request(app.getHttpServer());

  /** An account whose only authority is one school role grant. */
  async function preparer(who: Person, at: SeededSchool) {
    await db.prisma
      .$executeRaw`INSERT INTO auth.users (id, email) VALUES (${who.id}::uuid, ${who.email})`;
    await db.prisma.profiles.upsert({
      where: { id: who.id },
      create: { id: who.id, tenant_id: at.tenantId, status: 'active' },
      update: { tenant_id: at.tenantId, status: 'active' },
    });
    await db.prisma.public_users.create({
      data: {
        id: who.id,
        tenant_id: at.tenantId,
        email: who.email,
        first_name: 'Finance',
        last_name: 'Preparer',
      },
    });
    await db.prisma.access_grants.create({
      data: {
        tenant_id: at.tenantId,
        scope_kind: 'SCHOOL',
        organization_id: at.schoolId,
        principal_id: who.id,
        role: 'finance_preparer',
        operations: [...ROLE_CAPABILITIES.finance_preparer],
        mfa_condition: 'NONE',
        effective_from: new Date(Date.now() - 60_000),
        status: 'ACTIVE',
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'd'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });
  }

  function keep(who: Person, response: request.Response) {
    const { data } = response.body as { data: { csrfToken: string } };
    headers.set(who.id, {
      ...BROWSER,
      Cookie: response.get('Set-Cookie')?.[0].split(';')[0] ?? '',
      'X-BP-CSRF': data.csrfToken,
    });
  }

  async function signIn(who: Person) {
    const login = await http()
      .post('/api/v1/auth/web-session/login')
      .set(BROWSER)
      .send({ email: who.email, password: 'p'.repeat(24) });
    expect(login.status).toBe(200);
    keep(who, login);
    const mfa = (path: string, body: object) =>
      http()
        .post(`/api/v1/auth/web-session/mfa/${path}`)
        .set(headers.get(who.id) ?? BROWSER)
        .send(body);
    const enrolled = await mfa('enroll', { intent_id: randomUUID() });
    expect(enrolled.status).toBe(200);
    const { data } = enrolled.body as { data: { factor_ref: string } };
    const verified = await mfa('verify', {
      factor_ref: data.factor_ref,
      code: '123456',
    });
    expect(verified.status).toBe(200);
    keep(who, verified);
  }

  const run = (who: Person) => {
    const intent = randomUUID();
    return http()
      .post('/api/v1/finance/obligation-batches')
      .set(headers.get(who.id) ?? BROWSER)
      .set('Idempotency-Key', intent)
      .send({ fee_policy_version_id: versionId, intent_id: intent });
  };

  beforeAll(async () => {
    const root = resolve(__dirname, '../../..');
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

    const prisma = db.prisma;
    const tenantId = await seedTenant(prisma);
    await prisma.tenant_subscription.create({
      data: { tenant_id: tenantId, status: 'active' },
    });
    school = await seedSchool(prisma, tenantId);
    const sibling = await seedSchool(prisma, tenantId);
    const cohort = await seedCohort(prisma, school);
    await publishLink(prisma, school, cohort);
    learner = await seedStudent(prisma, school);
    await seedMembership(prisma, school, learner, cohort);
    versionId = await seedFeeVersion(prisma, school);
    await preparer(PEOPLE.here, school);
    await preparer(PEOPLE.sibling, sibling);

    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(SearchService)
      .useValue({})
      .overrideProvider(RELEASE_ADMISSION_SET)
      .useValue({
        ...EMPTY_RELEASE_ADMISSION,
        finance: buildFinanceReleaseAdmission(['BP-INVOICE-ISSUE-001'], {
          'BP-INVOICE-ISSUE-001': { '005': 'APPLIES' },
        }),
      })
      .compile();
    app = module.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
    await signIn(PEOPLE.here);
    await signIn(PEOPLE.sibling);
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
    jest.restoreAllMocks();
    process.env = saved;
  });

  it('BP-INVOICE-ISSUE-001: a preparer holding only the role grant runs the fees of that school', async () => {
    await expect(
      db.prisma.user_roles.count({
        where: { user_id: { in: [PEOPLE.here.id, PEOPLE.sibling.id] } },
      }),
    ).resolves.toBe(0);
    const response = await run(PEOPLE.here);
    expect(response.status).toBe(201);
    const billed = await db.prisma.finance_obligation_batch_items.findMany({
      where: { tenant_id: school.tenantId },
      select: { student_id: true },
      take: 10,
    });
    expect(billed).toEqual([{ student_id: learner }]);
  });

  it('BP-INVOICE-ISSUE-001: the same role at a sibling school does not find this version', async () => {
    const response = await run(PEOPLE.sibling);
    expect(response.status).toBe(404);
  });
});
