// INV-VERIFY-024-TOPOLOGY: admission is a property of the composed application,
// so the complete AppModule is booted and no guard is overridden.
/**
 * BP-ACADEMIC-COHORT-001 (FR-005), journey J046: a school administrator who
 * holds only a stored grant supersedes a cohort over the whole application.
 *
 * Real: AppModule with every module and guard; PrismaService over PostgreSQL in
 * PGlite with the whole migration chain; BFF sign-in, second factor, step-up,
 * the operator invitation route, acceptance, grant, calendar and cohort code.
 * Doubled: the identity and mail providers' HTTP APIs at the fetch boundary and
 * the external search engine. The operator bootstrap is the helper the
 * install-time CLI runs.
 *
 * Seeded rows, none of them a grant or a role label: the tenant, its billing
 * row, two schools (with level 'primary'), one grade level, four accounts.
 * The school level and the grade level are seeded because no route on the grant
 * chain writes either; see the b1229-proof-j046 report.
 *
 * B1231-AC2 (J046 to J048) continues on the same application: the teacher is
 * invited, accepts and is hired through product routes, so the assignment's
 * staff record is not seeded.
 */
import {
  createHash,
  createHmac,
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  sign,
} from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { mkdtempSync } from '../../test/temp-root';
import { configureApp } from '../app-setup';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalJson } from '../release-authority/staging-boot-policy.loader';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../search/search.service';

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

jest.setTimeout(300_000);

const PROVIDER = 'https://identity.j046.example';
const MAIL = 'https://api.resend.com/emails';
const ORIGIN = 'https://portal.brightpath.example';
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const secret = () => randomBytes(32).toString('base64url');
const JWT_SECRET = secret();
const TENANT = randomUUID();
const SCHOOL = randomUUID();
const SIBLING = randomUUID();
const LEVEL_CODE = 'G4';

const account = (name: string) => ({
  id: randomUUID(),
  email: `${name}@j046.example`,
  password: `Aa9-${randomUUID()}`,
});
type Account = ReturnType<typeof account>;
const OPERATOR = account('operator');
const ADMIN = account('administrator');
const BYSTANDER = account('bystander');
const TEACHER = account('teacher');
const ACCOUNTS = [OPERATOR, ADMIN, BYSTANDER, TEACHER];

const env = () => ({
  NODE_ENV: 'test',
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'test',
  BFF_SESSION_KEYS: 'test',
  BFF_HANDLE_KEY_TEST: secret(),
  BFF_ENCRYPTION_KEY_TEST: secret(),
  BFF_SUBJECT_REFERENCE_KEY: secret(),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '3600',
  BFF_SETUP_LINK_SECONDS: '3600',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '5',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
  AUTH_LOGIN_IDENTIFIER_LIMIT: '20',
  AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '120',
  AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '600',
  AUTH_CEREMONY_IDENTIFIER_LIMIT: '20',
  AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
  AUTH_CEREMONY_HASH_KEY: secret(),
  AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: '20',
  AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
  AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: '120',
  AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: '900',
  AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: '600',
  AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: '900',
  SUPABASE_URL: PROVIDER,
  SUPABASE_ANON_KEY: secret(),
  SUPABASE_SERVICE_ROLE_KEY: secret(),
  SUPABASE_JWT_SECRET: JWT_SECRET,
  AUTH_JWKS_VALIDATION: 'dual',
  AUTH_HOOK_SECRET: secret(),
  ENCRYPTION_KEY: secret(),
  EVENT_FEED_CURSOR_SECRET: secret() + secret(),
  FRONTEND_URL: ORIGIN,
  CRON_SECRET: secret() + secret(),
  EMAIL_TRANSPORT: 'resend',
  RESEND_API_KEY: secret(),
  MAIL_FROM: 'noreply@j046.example',
  SYSTEM_EMAIL_ENABLED: 'true',
  SYSTEM_EMAIL_NAMESPACE: 'bp-j046',
  SYSTEM_EMAIL_PROVIDER_ACCOUNT: 'j046',
  SYSTEM_EMAIL_SENDER: 'noreply@j046.example',
  SYSTEM_EMAIL_APPROVED_ORIGINS: ORIGIN,
  SYSTEM_EMAIL_TEMPLATE_VERSIONS:
    'identity-link-v1,signup-resume-link-v1,signup-verification-code-v1,onboarding-verification-code-v1',
  SYSTEM_EMAIL_MAX_PAYLOAD_BYTES: '8192',
  SYSTEM_EMAIL_FINGERPRINT_KEY: secret(),
  SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS: '3600',
  SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK: '5',
  SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK: '5',
  SYSTEM_EMAIL_MAX_SIGNUP_RESUME_LINK: '5',
  SYSTEM_EMAIL_MAX_SIGNUP_VERIFICATION_CODE: '5',
  SYSTEM_EMAIL_MAX_ONBOARDING_VERIFICATION_CODE: '5',
});

const part = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

function tokens(who: Account, sessionId: string, aal: 'aal1' | 'aal2') {
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({
    sub: who.id,
    email: who.email,
    role: 'authenticated',
    session_id: sessionId,
    aal,
    aud: 'authenticated',
    iss: `${PROVIDER}/auth/v1`,
    iat: now,
    exp: now + 600,
  })}`;
  const signature = createHmac('sha256', JWT_SECRET)
    .update(body)
    .digest('base64url');
  return {
    token_type: 'bearer',
    access_token: `${body}.${signature}`,
    refresh_token: randomUUID(),
  };
}

// RFC 6238 (SHA-1, 30 s, 6 digits), as an authenticator app computes it.
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const stepNow = () => Math.floor(Date.now() / 30_000);
function totp(seed: string, step: number): string {
  let bits = '';
  for (const c of seed) bits += BASE32.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', key).update(counter).digest();
  const offset = mac[mac.length - 1] & 0xf;
  const value = (mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(value).padStart(6, '0');
}
/** A code is single-use per step, so the next proof waits for the next step. */
async function freshStep(used: number): Promise<number> {
  while (stepNow() <= used) await new Promise((done) => setTimeout(done, 500));
  return stepNow();
}

const factors = new Map<string, { userId: string; seed: string }>();
const bearers = new Map<string, Account>();

function providers(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  const url = String(input instanceof Request ? input.url : input);
  const raw = typeof init?.body === 'string' ? init.body : '{}';
  const body = JSON.parse(raw) as Record<string, string>;
  const reply = (value: object) => Promise.resolve(Response.json(value));
  const status = (code: number) =>
    Promise.resolve(new Response(null, { status: code }));
  if (url === MAIL) return reply({ id: randomUUID() });
  if (!url.startsWith(`${PROVIDER}/auth/v1/`))
    return Promise.reject(new Error('unexpected network call'));
  const path = url.slice(`${PROVIDER}/auth/v1`.length);
  const bearer =
    new Headers(init?.headers).get('authorization')?.slice(7) ?? '';
  const caller = bearers.get(bearer);
  const issue = (who: Account, aal: 'aal1' | 'aal2', sessionId: string) => {
    const issued = tokens(who, sessionId, aal);
    bearers.set(issued.access_token, who);
    return reply(issued);
  };
  if (path === '/token?grant_type=password') {
    const who = ACCOUNTS.find(
      (a) => a.email === body.email && a.password === body.password,
    );
    return who ? issue(who, 'aal1', randomUUID()) : status(400);
  }
  if (path.startsWith('/logout')) return status(204);
  const admin = /^\/admin\/users\/([0-9a-f-]+)$/.exec(path);
  if (admin) {
    const who = ACCOUNTS.find((a) => a.id === admin[1]);
    return who ? reply({ id: who.id, email: who.email }) : status(404);
  }
  if (!caller) return status(401);
  if (path === '/user') return reply({ id: caller.id, email: caller.email });
  if (path === '/factors') {
    const id = randomUUID();
    const seed = Array.from(randomBytes(32), (b) => BASE32[b % 32]).join('');
    factors.set(id, { userId: caller.id, seed });
    return reply({
      id,
      type: 'totp',
      totp: { uri: `otpauth://totp/BrightPath:${caller.id}?secret=${seed}` },
    });
  }
  const step = /^\/factors\/([0-9a-f-]+)\/(challenge|verify)$/.exec(path);
  const factor = step ? factors.get(step[1]) : undefined;
  if (step && factor && factor.userId === caller.id) {
    if (step[2] === 'challenge') return reply({ id: randomUUID() });
    const now = stepNow();
    if (
      ![totp(factor.seed, now), totp(factor.seed, now - 1)].includes(body.code)
    )
      return status(422);
    const claims = JSON.parse(
      Buffer.from(bearer.split('.')[1], 'base64url').toString('utf8'),
    ) as { session_id: string };
    return issue(caller, 'aal2', claims.session_id);
  }
  return Promise.reject(new Error(`unexpected provider path ${path}`));
}

/** One browser: its session cookie and CSRF token. */
function browser(server: () => Parameters<typeof request>[0]) {
  let cookie = '';
  let csrf = '';
  const headers = () => ({ ...BROWSER, Cookie: cookie, 'X-BP-CSRF': csrf });
  const keep = (response: request.Response) => {
    if (response.status >= 300) return;
    const set = response.get('Set-Cookie')?.[0].split(';')[0];
    if (set) cookie = set;
    const token = (response.body as { data?: { csrfToken?: string } }).data
      ?.csrfToken;
    if (token) csrf = token;
  };
  return {
    async post(path: string, body: object, extra: Record<string, string> = {}) {
      const response = await request(server())
        .post(`/api/v1/${path}`)
        .set({ ...headers(), ...extra })
        .send(body);
      keep(response);
      return response;
    },
    get: (path: string, extra: Record<string, string> = {}) =>
      request(server())
        .get(`/api/v1/${path}`)
        .set({ ...headers(), ...extra }),
    async login(who: Account) {
      const response = await request(server())
        .post('/api/v1/auth/web-session/login')
        .set(BROWSER)
        .send({ email: who.email, password: who.password });
      keep(response);
      return response;
    },
  };
}
type Browser = ReturnType<typeof browser>;

/** The answer's data, or a failure that shows what the route said. */
function expectData<T>(response: request.Response, status: number): T {
  expect({ status: response.status, body: response.body }).toMatchObject({
    status,
  });
  return (response.body as { data: T }).data;
}

interface Cohort {
  id: string;
  cohort_key: string;
  version_no: number;
  calendar_version_id: string;
  name: string;
  level_code: string;
  capacity: number;
  status: string;
}

interface Capabilities {
  release_state: string;
  items: { operation_id: string }[];
  meta: { has_more: boolean };
}

describe('BP-ACADEMIC-COHORT-001 (FR-005, J046): cohort supersede over the whole application', () => {
  const saved = { ...process.env };
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let root: string;
  const server = () => app.getHttpServer() as Parameters<typeof request>[0];

  let adminBrowser: Browser;
  let adminFactor: Awaited<ReturnType<typeof signInWithSecondFactor>>;
  let bystanderBrowser: Browser;
  let superseded: Cohort;
  let replacement: Cohort;

  async function signInWithSecondFactor(who: Account) {
    const session = browser(server);
    expectData(await session.login(who), 200);
    const enrolled = expectData<{ factor_ref: string; otpauth_uri: string }>(
      await session.post('auth/web-session/mfa/enroll', {
        intent_id: randomUUID(),
      }),
      200,
    );
    const seed = new URL(enrolled.otpauth_uri).searchParams.get('secret') ?? '';
    const step = stepNow();
    expectData(
      await session.post('auth/web-session/mfa/verify', {
        factor_ref: enrolled.factor_ref,
        code: totp(seed, step),
      }),
      200,
    );
    return { session, factorRef: enrolled.factor_ref, seed, step };
  }

  /** Operator bootstrap, invitation route, acceptance: the chain that writes the grant. */
  async function firstSchoolAdministrator(): Promise<Browser> {
    await expect(
      bootstrapFirstPlatformOperator(asPrisma(db.prisma), {
        principalId: OPERATOR.id,
        reason: 'J046 proof first operator',
      }),
    ).resolves.toMatchObject({ ok: true });
    const operator = await signInWithSecondFactor(OPERATOR);
    const intent = {
      intent_id: randomUUID(),
      leaf_school_id: SCHOOL,
      contact_email: ADMIN.email,
    };
    const operation = 'identity.platform_administrator.invitation_issue';
    const digest = (value: unknown) =>
      `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
    const step = await freshStep(operator.step);
    expectData(
      await operator.session.post('auth/web-session/elevate', {
        purpose: 'PLATFORM_ROLE_GRANT',
        password: OPERATOR.password,
        factor_ref: operator.factorRef,
        code: totp(operator.seed, step),
        idempotency_key: digest([operation, intent.intent_id]),
        evidence_digest: digest({ operation, tenant_id: TENANT, ...intent }),
      }),
      200,
    );
    const invitation = expectData<{ setup_link?: string }>(
      await operator.session.post(
        `platform/tenants/${TENANT}/administrator-invitations`,
        intent,
      ),
      201,
    );
    const fragment = new URL(invitation.setup_link ?? '').hash.slice(1);
    const token = new URLSearchParams(fragment).get('t');

    const invitee = browser(server);
    expectData(await invitee.login(ADMIN), 200);
    expectData(
      await invitee.post('identity/invitations/accept', {
        token,
        intent_id: randomUUID(),
      }),
      200,
    );
    // The school's administrator role carries a second-factor rule.
    adminFactor = await signInWithSecondFactor(ADMIN);
    return adminFactor.session;
  }

  beforeAll(async () => {
    const repo = resolve(__dirname, '../../..');
    process.env.MIGRATIONS_DIR = resolve(repo, 'supabase/migrations');
    process.env.PGLITE_REPLAY_MODULE = resolve(
      repo,
      'scripts/lib/pglite-whole-chain-replay.mjs',
    );
    db = await startReleaseAuthorityDb('boot-sign-in');
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.INVITATION_CAPTURE_ENABLED;

    // A throwaway signed staging root for the requirements on this path.
    root = mkdtempSync(join(tmpdir(), 'bp-j046-'));
    const keys = generateKeyPairSync('ed25519');
    const policy = join(root, 'boot-policy.json');
    writeFileSync(
      policy,
      JSON.stringify({
        schema: 'bp.boot-policy.staging.v1',
        environment_id: 'j046',
        keys: [
          {
            kid: 'root',
            alg: 'Ed25519',
            public_key_spki_b64: keys.publicKey
              .export({ type: 'spki', format: 'der' })
              .toString('base64'),
          },
        ],
      }),
    );
    const payload = {
      schema: 'bp.profile-manifest.v1',
      profile_id: 'j046',
      environment_id: 'j046',
      admitted_requirements: [
        'BP-INVITATION-ISSUE-001',
        'BP-INVITATION-ACCEPT-001',
        'BP-ACADEMIC-CALENDAR-001',
        'BP-ACADEMIC-COHORT-001',
        'BP-ACADEMIC-ASSIGNMENT-001',
      ],
      cells: { 'BP-INVITATION-ACCEPT-001': { '005': 'APPLIES' } },
      not_after: new Date(Date.now() + 3_600_000).toISOString(),
    };
    const manifest = join(root, 'profile-manifest.json');
    writeFileSync(
      manifest,
      JSON.stringify({
        payload,
        kid: 'root',
        signature_b64: sign(
          null,
          Buffer.from(canonicalJson(payload)),
          keys.privateKey,
        ).toString('base64'),
      }),
    );
    Object.assign(process.env, env(), {
      RELEASE_BOOT_POLICY_FILE: policy,
      RELEASE_BOOT_POLICY_SHA256: createHash('sha256')
        .update(readFileSync(policy))
        .digest('hex'),
      RELEASE_PROFILE_MANIFEST_FILE: manifest,
      RELEASE_ENVIRONMENT_ID: 'j046',
    });
    jest.spyOn(global, 'fetch').mockImplementation(providers);

    await db.prisma.tenants.create({
      data: {
        id: TENANT,
        name: 'J046 School',
        type: 'school',
        slug: 'j046-school',
        country_code: 'KE',
        status: 'active',
      },
    });
    await db.prisma.tenant_subscription.create({
      data: { tenant_id: TENANT, status: 'active' },
    });
    // One transaction: a school organization must hold exactly one profile.
    for (const [id, name] of [
      [SCHOOL, 'J046 School'],
      [SIBLING, 'J046 Sibling School'],
    ])
      await db.prisma.$transaction(async (tx) => {
        await tx.organizations.create({
          data: {
            id,
            tenant_id: TENANT,
            name,
            type: 'school',
            is_active: true,
          },
        });
        await tx.schools.create({
          data: {
            tenant_id: TENANT,
            organization_id: id,
            name,
            type: 'school',
            level: 'primary',
          },
        });
      });
    await db.prisma.grade_levels.create({
      data: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        name: 'Grade 4',
        code: LEVEL_CODE,
        level: 4,
        education_level: 'primary',
        is_active: true,
      },
    });
    for (const who of ACCOUNTS) {
      // The operator is a platform principal: no tenant.
      const tenant_id = who === OPERATOR ? null : TENANT;
      await db.prisma
        .$executeRaw`INSERT INTO auth.users (id, email, email_confirmed_at)
          VALUES (${who.id}::uuid, ${who.email}, now())`;
      await db.prisma.profiles.upsert({
        where: { id: who.id },
        create: { id: who.id, tenant_id, status: 'active', email: who.email },
        update: { tenant_id, status: 'active', email: who.email },
      });
      if (tenant_id)
        await db.prisma.public_users.create({
          data: {
            id: who.id,
            tenant_id,
            email: who.email,
            first_name: 'J046',
            last_name: 'Proof',
          },
        });
    }

    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      // The same PrismaService class over the embedded server.
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
      .overrideProvider(SearchService)
      .useValue({})
      .compile();
    app = module.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();

    adminBrowser = await firstSchoolAdministrator();
    bystanderBrowser = browser(server);
    expectData(await bystanderBrowser.login(BYSTANDER), 200);
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
    jest.restoreAllMocks();
    process.env = saved;
    if (root) rmSync(root, { recursive: true, force: true });
  });

  const capabilities = async (who: Browser) => {
    const answer = expectData<Capabilities>(
      await who.get('me/capabilities?surface=portal&limit=100'),
      200,
    );
    expect(answer.meta.has_more).toBe(false);
    return answer.items.map((item) => item.operation_id);
  };

  const historyOf = async (cohortKey: string) =>
    expectData<Cohort[]>(
      await adminBrowser.get(`academic/cohorts/${cohortKey}/versions`),
      200,
    );

  it('BP-ACADEMIC-COHORT-001: the grant is the only admission record, and /me/capabilities emits the id', async () => {
    const [grants, labels] = await Promise.all([
      db.prisma.access_grants.findMany({
        where: { tenant_id: TENANT, principal_id: ADMIN.id },
        select: { role: true, organization_id: true },
        take: 10,
      }),
      db.prisma.user_roles.findMany({
        where: { user_id: ADMIN.id },
        select: { id: true },
        take: 10,
      }),
    ]);
    expect(grants).toEqual([
      { role: 'school_administrator', organization_id: SCHOOL },
    ]);
    expect(labels).toEqual([]);
    expect(await capabilities(adminBrowser)).toContain(
      'BP-ACADEMIC-COHORT-001',
    );
    expect(await capabilities(bystanderBrowser)).not.toContain(
      'BP-ACADEMIC-COHORT-001',
    );
  });

  it('BP-ACADEMIC-COHORT-001: supersede answers the next version and keeps the previous one as superseded', async () => {
    const year = expectData<{ id: string }>(
      await adminBrowser.post('academic/calendar-years', {
        intent_id: randomUUID(),
        name: '2027',
        start_date: '2027-01-01',
        end_date: '2027-12-31',
      }),
      201,
    );
    const draft = expectData<{ id: string }>(
      await adminBrowser.post('academic/calendars', {
        intent_id: randomUUID(),
        academic_year_id: year.id,
        terms: [
          {
            term_no: 1,
            label: 'Term 1',
            starts_on: '2027-01-06',
            ends_on: '2027-04-02',
          },
        ],
      }),
      201,
    );
    const period = expectData<{ id: string; status: string }>(
      await adminBrowser.post(`academic/calendars/${draft.id}/publish`, {
        intent_id: randomUUID(),
      }),
      201,
    );
    expect(period.status).toBe('published');
    superseded = expectData<Cohort>(
      await adminBrowser.post('academic/cohorts', {
        intent_id: randomUUID(),
        calendar_version_id: period.id,
        name: 'Grade 4 East',
        level_code: LEVEL_CODE,
        capacity: 30,
      }),
      201,
    );

    replacement = expectData<Cohort>(
      await adminBrowser.post(
        `academic/cohorts/${superseded.cohort_key}/supersede`,
        {
          intent_id: randomUUID(),
          calendar_version_id: superseded.calendar_version_id,
          name: 'Grade 4 East (enlarged)',
          level_code: superseded.level_code,
          capacity: 35,
          base_version_no: superseded.version_no,
        },
      ),
      201,
    );

    expect(replacement).toMatchObject({
      cohort_key: superseded.cohort_key,
      version_no: superseded.version_no + 1,
      calendar_version_id: period.id,
      name: 'Grade 4 East (enlarged)',
      capacity: 35,
      status: 'published',
    });
    expect(replacement.id).not.toBe(superseded.id);
    expect(await historyOf(superseded.cohort_key)).toMatchObject([
      { id: replacement.id, status: 'published', capacity: 35 },
      {
        id: superseded.id,
        status: 'superseded',
        name: 'Grade 4 East',
        capacity: 30,
      },
    ]);
  });

  it('BP-ACADEMIC-COHORT-001: a signed-in person without the grant is refused and nothing changes', async () => {
    const before = await historyOf(superseded.cohort_key);
    const refused = await bystanderBrowser.post(
      `academic/cohorts/${superseded.cohort_key}/supersede`,
      {
        intent_id: randomUUID(),
        calendar_version_id: replacement.calendar_version_id,
        name: 'Taken over',
        level_code: replacement.level_code,
        capacity: 1,
        base_version_no: replacement.version_no,
      },
    );

    expect({ status: refused.status, body: refused.body }).toMatchObject({
      status: 403,
      body: {
        error: {
          // The code this guard answers today (the status fallback).
          code: 'FORBIDDEN',
          message: 'The capability for this operation is not granted.',
        },
      },
    });
    expect(await historyOf(superseded.cohort_key)).toEqual(before);
  });

  interface Assignment {
    id: string;
    assignment_key: string;
    version_no: number;
    staff_id: string;
    cohort_version_id: string;
    effective_to: string | null;
    status: string;
  }
  interface Page<T> {
    data: T[];
  }

  /** The admin invites a teacher, the teacher accepts: a live staff role grant. */
  async function teacherWithStaffRole(): Promise<void> {
    const step = await freshStep(adminFactor.step);
    expectData(
      await adminBrowser.post('auth/web-session/elevate', {
        purpose: 'ROLE_GRANT',
        password: ADMIN.password,
        factor_ref: adminFactor.factorRef,
        code: totp(adminFactor.seed, step),
      }),
      200,
    );
    const invitation = expectData<{ setup_link?: string }>(
      await adminBrowser.post('identity/invitations', {
        intent_id: randomUUID(),
        organization_id: SCHOOL,
        contact_email: TEACHER.email,
        capability_ceiling_ref: 'ceiling:teacher',
      }),
      201,
    );
    const fragment = new URL(invitation.setup_link ?? '').hash.slice(1);
    const invitee = browser(server);
    expectData(await invitee.login(TEACHER), 200);
    expectData(
      await invitee.post('identity/invitations/accept', {
        token: new URLSearchParams(fragment).get('t'),
        intent_id: randomUUID(),
      }),
      200,
    );
  }

  const assignmentHistory = async (key: string) =>
    expectData<Assignment[]>(
      await adminBrowser.get(`academic/assignments/${key}/versions`),
      200,
    );

  let assignment: Assignment;

  it('BP-ACADEMIC-ASSIGNMENT-001 B1231-AC2: the grant-only administrator hires, assigns, supersedes and ends from server answers', async () => {
    // What the screens read to show themselves and to name the school.
    const shown = [
      'BP-ACADEMIC-CALENDAR-001',
      'BP-ACADEMIC-ASSIGNMENT-001',
      'BP-EMPLOYMENT-HIRE-001',
    ];
    expect(await capabilities(adminBrowser)).toEqual(
      expect.arrayContaining(shown),
    );
    const outsider = await capabilities(bystanderBrowser);
    expect(shown.filter((id) => outsider.includes(id))).toEqual([]);
    expect(
      expectData<{ grant_schools: string[] }>(
        await adminBrowser.get('auth/roles'),
        200,
      ).grant_schools,
    ).toEqual([SCHOOL]);
    await teacherWithStaffRole();
    const candidates = expectData<{
      items: { userId: string; displayName: string }[];
    }>(await adminBrowser.get(`schools/${SCHOOL}/staff-candidates`), 200);
    expect(candidates.items.map((c) => c.userId)).toEqual([TEACHER.id]);
    const hired = expectData<{ staffId: string }>(
      await adminBrowser.post(
        `schools/${SCHOOL}/staff-records`,
        { userId: candidates.items[0].userId },
        { 'Idempotency-Key': randomUUID() },
      ),
      201,
    );

    // The screen's two lists: the ids below come from their answers.
    const staff = expectData<Page<{ id: string }>>(
      await adminBrowser.get('academic/assignments/staff-choices'),
      200,
    );
    expect(staff.data.map((s) => s.id)).toEqual([hired.staffId]);
    const cohorts = expectData<Page<Cohort>>(
      await adminBrowser.get('academic/cohorts'),
      200,
    );
    const cohort = cohorts.data.find((c) => c.id === replacement.id);
    expect(cohort).toBeDefined();

    const first = expectData<Assignment>(
      await adminBrowser.post('academic/assignments', {
        intent_id: randomUUID(),
        staff_id: staff.data[0].id,
        cohort_version_id: cohort!.id,
        subject_code: 'MATH',
        effective_from: '2027-01-06',
      }),
      201,
    );
    assignment = expectData<Assignment>(
      await adminBrowser.post(
        `academic/assignments/${first.assignment_key}/supersede`,
        {
          intent_id: randomUUID(),
          base_version_no: first.version_no,
          cohort_version_id: first.cohort_version_id,
          subject_code: 'ENG',
          effective_from: '2027-02-01',
        },
      ),
      201,
    );
    expect(assignment).toMatchObject({
      assignment_key: first.assignment_key,
      version_no: first.version_no + 1,
    });
    const ended = expectData<Assignment>(
      await adminBrowser.post(
        `academic/assignments/${assignment.assignment_key}/end`,
        {
          intent_id: randomUUID(),
          base_version_no: assignment.version_no,
          effective_to: '2027-03-31',
        },
      ),
      201,
    );
    expect(ended).toMatchObject({
      version_no: assignment.version_no + 1,
      effective_to: '2027-03-31',
    });
    assignment = ended;
    expect(
      await db.prisma.user_roles.count({ where: { user_id: ADMIN.id } }),
    ).toBe(0);
  });

  it('B1231-AC2: every screen read and write refuses a person without the grant, another school and a support session', async () => {
    const reads = [
      'academic/calendar-years',
      `academic/calendars?academic_year_id=${randomUUID()}`,
      `academic/calendars/${replacement.calendar_version_id}/validation`,
      'academic/cohorts',
      'academic/assignments',
      'academic/assignments/staff-choices',
    ];
    const writes = [
      'academic/calendars',
      `academic/calendars/${replacement.calendar_version_id}/publish`,
      'academic/cohorts',
      `academic/cohorts/${superseded.cohort_key}/supersede`,
      'academic/assignments',
      `academic/assignments/${assignment.assignment_key}/supersede`,
      `academic/assignments/${assignment.assignment_key}/end`,
    ];
    const support = {
      'X-Impersonation-Token': `impersonation_${randomUUID()}`,
    };
    const stored = async () => [
      await historyOf(superseded.cohort_key),
      await assignmentHistory(assignment.assignment_key),
      await db.prisma.audit_logs.count({ where: { tenant_id: TENANT } }),
    ];
    const before = await stored();
    const named = (path: string) =>
      `${path}${path.includes('?') ? '&' : '?'}organization_id=${SIBLING}`;

    // The hire entry's two routes: the school is in the path.
    const hire = (school: string) => ({
      read: `schools/${school}/staff-candidates`,
      write: `schools/${school}/staff-records`,
    });
    const act = () => ({
      body: { userId: TEACHER.id },
      headers: { 'Idempotency-Key': randomUUID() },
    });
    const hired = async () =>
      db.prisma.staff.count({ where: { tenant_id: TENANT } });
    const staffBefore = await hired();
    const hireRefusals: [string, request.Response][] = [
      ['read, no grant', await bystanderBrowser.get(hire(SCHOOL).read)],
      ['read, sibling school', await adminBrowser.get(hire(SIBLING).read)],
      ['read, support', await adminBrowser.get(hire(SCHOOL).read, support)],
    ];
    for (const [name, who, school, extra] of [
      ['write, no grant', bystanderBrowser, SCHOOL, {}],
      ['write, sibling school', adminBrowser, SIBLING, {}],
      ['write, support', adminBrowser, SCHOOL, support],
    ] as const) {
      const { body, headers } = act();
      hireRefusals.push([
        name,
        await who.post(hire(school).write, body, { ...headers, ...extra }),
      ]);
    }
    for (const [name, response] of hireRefusals)
      expect([name, response.status]).toEqual([name, 403]);
    expect(await hired()).toBe(staffBefore);
    // The support header is refused for what it is, not as an unknown token.
    for (const response of [
      await adminBrowser.get('academic/cohorts', support),
      await adminBrowser.post('academic/cohorts', {}, support),
    ])
      expect(response.body).toMatchObject({
        error: { message: 'Browser support credentials are not accepted' },
      });

    const answers: Record<string, number[]> = {};
    for (const path of reads)
      answers[`GET ${path}`] = [
        (await bystanderBrowser.get(path)).status,
        (await adminBrowser.get(named(path))).status,
        (await adminBrowser.get(path, support)).status,
      ];
    for (const path of writes) {
      const body = { intent_id: randomUUID() };
      answers[`POST ${path}`] = [
        (await bystanderBrowser.post(path, body)).status,
        (await adminBrowser.post(path, { ...body, organization_id: SIBLING }))
          .status,
        (await adminBrowser.post(path, body, support)).status,
      ];
    }

    for (const [route, statuses] of Object.entries(answers))
      expect([route, statuses]).toEqual([route, [403, 404, 403]]);
    expect(await stored()).toEqual(before);
  });
});
