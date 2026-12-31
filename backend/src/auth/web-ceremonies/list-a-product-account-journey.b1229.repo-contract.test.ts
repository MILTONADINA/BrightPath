// INV-VERIFY-024-TOPOLOGY: admission is a property of the composed application,
// so the complete AppModule is booted and no guard is overridden.
/**
 * b1229 (P1-8, P1-13, P7-48): a list-A journey on accounts made through the
 * product (docs/evidence/b1229-journeys-accounts/JOURNEY.md).
 *
 * Real: AppModule with every guard, PrismaService over PGlite holding the whole
 * migration chain. Doubled: the identity and mail providers' HTTP APIs and the
 * search engine. No role label and no grant is seeded. Seeded, none of it
 * authority: the operator's sign-in account and profile, the tenant, its billing
 * row and its school.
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
import { mkdtempSync } from '../../../test/temp-root';
import { configureApp } from '../../app-setup';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { issuePlatformAdministratorInvitation } from '../../identity/platform-administrator-invitation.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { canonicalJson } from '../../release-authority/staging-boot-policy.loader';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../../search/search.service';
import { bootstrapFirstPlatformOperator } from '../role-grants/platform-operator-bootstrap.helper';
import { roleGrantInvitationPorts } from '../role-grants/role-grant-invitation.ports';

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

jest.setTimeout(240_000);

const PROVIDER = 'https://identity.p1item2.example';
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
const TENANT = '50000000-0000-4000-8000-000000000001';
const SCHOOL = '50000000-0000-4000-8000-000000000002';
const OPERATOR = '50000000-0000-4000-8000-000000000003';

/** The provider's accounts, created only by its admin call (the product's). */
const ACCOUNTS: Array<{ id: string; email: string; password: string }> = [];
let createAccount: (a: { id: string; email: string }) => Promise<void>;

const env = () => ({
  NODE_ENV: 'test',
  // The 5-per-second route throttle is not under test here. Lifted so the 429
  // asserted below is only ever the login budget guard's, whatever ran before.
  THROTTLE_SHORT: '1000',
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
  BFF_VERIFICATION_LIMIT: '3',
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
  MAIL_FROM: 'noreply@p1item2.example',
  // The system-email boundary, as staging/gen-staging-bff-env.sh sets it.
  SYSTEM_EMAIL_ENABLED: 'true',
  SYSTEM_EMAIL_NAMESPACE: 'bp-p1-item-2',
  SYSTEM_EMAIL_PROVIDER_ACCOUNT: 'p1-item-2',
  SYSTEM_EMAIL_SENDER: 'noreply@p1item2.example',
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

/** A provider access token; signed with node:crypto (one JWT library only). */
function accessToken(
  who: { id: string; email: string },
  sessionId: string,
  aal: 'aal1' | 'aal2',
): string {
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
  return `${body}.${createHmac('sha256', JWT_SECRET).update(body).digest('base64url')}`;
}

const tokens = (
  who: { id: string; email: string },
  sessionId: string,
  aal: 'aal1' | 'aal2',
) => ({
  token_type: 'bearer',
  access_token: accessToken(who, sessionId, aal),
  refresh_token: randomUUID(),
});

// ---- RFC 6238 (SHA-1, 30 s, 6 digits), as an authenticator app computes it.
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const stepNow = () => Math.floor(Date.now() / 30_000);
function totp(seed: string, step = stepNow()): string {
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

// ---- The providers' HTTP APIs.
const factors = new Map<string, { userId: string; seed: string }>();
const bearers = new Map<string, (typeof ACCOUNTS)[number]>();
const mails: Array<{ to: string[]; text: string }> = [];

async function providers(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  const url = String(input instanceof Request ? input.url : input);
  const body = JSON.parse(
    typeof init?.body === 'string' ? init.body : '{}',
  ) as Record<string, string>;
  if (url === MAIL) {
    mails.push(body as unknown as (typeof mails)[number]);
    return Response.json({ id: randomUUID() });
  }
  if (!url.startsWith(`${PROVIDER}/auth/v1/`))
    throw new Error('unexpected network call');
  const path = url.slice(`${PROVIDER}/auth/v1`.length);
  const method = init?.method ?? 'GET';
  const caller = bearers.get(
    new Headers(init?.headers).get('authorization')?.slice(7) ?? '',
  );
  const issue = (
    who: (typeof ACCOUNTS)[number],
    aal: 'aal1' | 'aal2',
    sessionId: string = randomUUID(),
  ) => {
    const issued = tokens(who, sessionId, aal);
    bearers.set(issued.access_token, who);
    return Response.json(issued);
  };
  if (path === '/token?grant_type=password') {
    const who = ACCOUNTS.find(
      (a) => a.email === body.email && a.password === body.password,
    );
    return who ? issue(who, 'aal1') : new Response(null, { status: 400 });
  }
  if (path.startsWith('/logout')) return new Response(null, { status: 204 });
  if (path === '/admin/users' && method === 'POST') {
    const made = {
      id: body.id ?? randomUUID(),
      email: body.email,
      password: body.password,
    };
    ACCOUNTS.push(made);
    await createAccount(made);
    return Response.json({ id: made.id, email: made.email });
  }
  const admin = /^\/admin\/users\/([0-9a-f-]+)$/.exec(path);
  if (admin) {
    const who = ACCOUNTS.find((a) => a.id === admin[1]);
    if (!who) return new Response(null, { status: 404 });
    if (method === 'PUT') who.password = body.password;
    return Response.json({ id: who.id, email: who.email });
  }
  if (!caller) return new Response(null, { status: 401 });
  if (path === '/user')
    return Response.json({ id: caller.id, email: caller.email });
  if (path === '/factors') {
    const id = randomUUID();
    const seed = Array.from(randomBytes(32), (b) => BASE32[b % 32]).join('');
    factors.set(id, { userId: caller.id, seed });
    return Response.json({
      id,
      type: 'totp',
      totp: { uri: `otpauth://totp/BrightPath:${caller.id}?secret=${seed}` },
    });
  }
  const step = /^\/factors\/([0-9a-f-]+)\/(challenge|verify)$/.exec(path);
  const factor = step ? factors.get(step[1]) : undefined;
  if (step && factor && factor.userId === caller.id) {
    if (step[2] === 'challenge') return Response.json({ id: randomUUID() });
    if (body.code !== totp(factor.seed))
      return new Response(null, { status: 422 });
    // The second factor raises the same provider session to aal2.
    const claims = JSON.parse(
      Buffer.from(
        String(new Headers(init?.headers).get('authorization')).split('.')[1],
        'base64url',
      ).toString('utf8'),
    ) as { session_id: string };
    return issue(caller, 'aal2', claims.session_id);
  }
  throw new Error(`unexpected provider path ${path}`);
}

/** One browser: its session cookie and CSRF token. */
function browser(server: () => Parameters<typeof request>[0]) {
  let cookie = '';
  let csrf = '';
  const headers = () => ({ ...BROWSER, Cookie: cookie, 'X-BP-CSRF': csrf });
  const keep = (response: request.Response) => {
    const set = response.get('Set-Cookie')?.[0].split(';')[0];
    if (set) cookie = set;
    const token = (response.body as { data?: { csrfToken?: string } }).data
      ?.csrfToken;
    if (token) csrf = token;
  };
  return {
    headers,
    async post(path: string, body: object, over: object = {}) {
      const response = await request(server())
        .post(`/api/v1/${path}`)
        .set({ ...headers(), ...over })
        .send(body);
      if (response.status === 200) keep(response);
      return response;
    },
    get: (path: string) =>
      request(server()).get(`/api/v1/${path}`).set(headers()),
    async login(who: { email: string; password: string }) {
      const response = await request(server())
        .post('/api/v1/auth/web-session/login')
        .set(BROWSER)
        .send({ email: who.email, password: who.password });
      if (response.status === 200) keep(response);
      return response;
    },
  };
}

const data = <T>(response: request.Response): T =>
  (response.body as { data: T }).data;
const answer = (response: request.Response) => ({
  status: response.status,
  code: (response.body as { error?: { code?: string } }).error?.code,
});

describe('b1229 list-A journey on product-made accounts', () => {
  const saved = { ...process.env };
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let root: string;
  const server = () => app.getHttpServer() as Parameters<typeof request>[0];
  type Browser = ReturnType<typeof browser>;

  beforeAll(async () => {
    const repo = resolve(__dirname, '../../../..');
    process.env.MIGRATIONS_DIR = resolve(repo, 'supabase/migrations');
    process.env.PGLITE_REPLAY_MODULE = resolve(
      repo,
      'scripts/lib/pglite-whole-chain-replay.mjs',
    );
    db = await startReleaseAuthorityDb('boot-sign-in');
    createAccount = async (a) => {
      await db.prisma
        .$executeRaw`INSERT INTO auth.users (id, email, email_confirmed_at)
          VALUES (${a.id}::uuid, ${a.email}, now())`;
    };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.INVITATION_CAPTURE_ENABLED;

    root = mkdtempSync(join(tmpdir(), 'bp-b1229-journey-'));
    const keys = generateKeyPairSync('ed25519');
    const policy = join(root, 'boot-policy.json');
    writeFileSync(
      policy,
      JSON.stringify({
        schema: 'bp.boot-policy.staging.v1',
        environment_id: 'b1229-journey',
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
      profile_id: 'b1229-journey',
      environment_id: 'b1229-journey',
      admitted_requirements: [
        'BP-INVITATION-ISSUE-001',
        'BP-INVITATION-ACCEPT-001',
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
      RELEASE_ENVIRONMENT_ID: 'b1229-journey',
    });
    jest.spyOn(global, 'fetch').mockImplementation(providers);

    await db.prisma.tenants.create({
      data: {
        id: TENANT,
        name: 'Journey School',
        type: 'school',
        slug: 'journey-school',
        country_code: 'KE',
        status: 'active',
      },
    });
    await db.prisma.tenant_subscription.create({
      data: { tenant_id: TENANT, status: 'active' },
    });
    await db.prisma.$transaction(async (tx) => {
      await tx.organizations.create({
        data: {
          id: SCHOOL,
          tenant_id: TENANT,
          name: 'Journey School',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          name: 'Journey School',
          type: 'school',
          level: null,
        },
      });
    });
    await createAccount({ id: OPERATOR, email: 'operator@b1229.example' });
    await db.prisma.profiles.upsert({
      where: { id: OPERATOR },
      create: {
        id: OPERATOR,
        status: 'active',
        email: 'operator@b1229.example',
      },
      update: { tenant_id: null, status: 'active' },
    });

    const { AppModule } =
      jest.requireActual<typeof import('../../app.module')>('../../app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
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
    if (root) rmSync(root, { recursive: true, force: true });
  });

  const setup = (token: string, email: string, password: string) =>
    request(server())
      .post('/api/v1/auth/web-session/setup/complete')
      .set(BROWSER)
      .send({
        token,
        contact_email: email,
        new_password: password,
        intent_id: randomUUID(),
      });

  const grantsOf = (subject: string) =>
    db.prisma.access_grants.findMany({
      where: { tenant_id: TENANT, principal_id: subject },
      select: { id: true, role: true, organization_id: true },
      orderBy: { role: 'asc' },
      take: 10,
    });

  async function mailedToken(to: string): Promise<string> {
    for (let tries = 0; tries < 200; tries += 1) {
      const mail = mails.find((m) => m.to.includes(to));
      const token = mail && /#t(?:oken)?=([^\s"<&]+)/.exec(mail.text)?.[1];
      if (token) return token;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error('no invitation mail arrived');
  }

  /** Signs in, then enrols and verifies a second factor, all over the BFF. */
  async function signedIn(who: { email: string; password: string }) {
    const session = browser(server);
    expect((await session.login(who)).status).toBe(200);
    const enrolled = await session.post('auth/web-session/mfa/enroll', {
      intent_id: randomUUID(),
    });
    expect(enrolled.status).toBe(200);
    const { factor_ref, otpauth_uri } = data<{
      factor_ref: string;
      otpauth_uri: string;
    }>(enrolled);
    const seed = new URL(otpauth_uri).searchParams.get('secret')!;
    const step = stepNow();
    const verified = await session.post('auth/web-session/mfa/verify', {
      factor_ref,
      code: totp(seed, step),
    });
    expect(verified.status).toBe(200);
    return { session, factor_ref, seed, step };
  }

  const admin = {
    email: 'admin@b1229.example',
    password: `Aa9-${randomUUID()}`,
  };
  const teacher = {
    email: 'teacher@b1229.example',
    password: `Bb8-${randomUUID()}`,
  };
  const idOf = (email: string) => ACCOUNTS.find((a) => a.email === email)!.id;
  let held: {
    session: Browser;
    factor_ref: string;
    seed: string;
    step: number;
  };
  let teacherSession: Browser;

  it('JA-1: the operator invites the administrator, who invites the teacher; both accounts are product-made', async () => {
    await expect(
      bootstrapFirstPlatformOperator(asPrisma(db.prisma), {
        principalId: OPERATOR,
        reason: 'b1229 journey operator',
      }),
    ).resolves.toMatchObject({ ok: true });
    const links: string[] = [];
    await issuePlatformAdministratorInvitation(
      {
        prisma: db.prisma,
        ports: {
          ...roleGrantInvitationPorts(db.prisma),
          deliver: (a) => {
            links.push(a.token);
            return Promise.resolve('sent' as const);
          },
        },
      },
      { principalId: OPERATOR, impersonated: false, aal2: true },
      TENANT,
      {
        intent_id: randomUUID(),
        leaf_school_id: SCHOOL,
        contact_email: admin.email,
      },
    );
    expect((await setup(links[0], admin.email, admin.password)).status).toBe(
      200,
    );

    // JA-2: sign in and a second factor, over the BFF.
    held = await signedIn(admin);
    const invitation = () => ({
      intent_id: randomUUID(),
      organization_id: SCHOOL,
      contact_email: teacher.email,
      capability_ceiling_ref: 'ceiling:teacher',
    });
    // Without step-up the invitation is refused.
    const early = await held.session.post('identity/invitations', invitation());
    expect(answer(early)).toEqual({
      status: 403,
      code: 'AUTH.ELEVATION.REQUIRED',
    });
    held.step = await freshStep(held.step);
    const elevated = await held.session.post('auth/web-session/elevate', {
      purpose: 'ROLE_GRANT',
      password: admin.password,
      factor_ref: held.factor_ref,
      code: totp(held.seed, held.step),
    });
    expect(elevated.status).toBe(200);
    const invited = await held.session.post(
      'identity/invitations',
      invitation(),
    );
    expect(invited.status).toBe(201);
    const link = data<{ setup_link?: string }>(invited).setup_link;
    const token = link
      ? new URLSearchParams(new URL(link).hash.slice(1)).get('t')!
      : await mailedToken(teacher.email);
    expect((await setup(token, teacher.email, teacher.password)).status).toBe(
      200,
    );

    expect((await grantsOf(idOf(admin.email))).map((g) => g.role)).toEqual([
      'school_administrator',
    ]);
    expect((await grantsOf(idOf(teacher.email))).map((g) => g.role)).toEqual([
      'teacher',
    ]);
    expect(
      await db.prisma.user_roles.count({
        where: { user_id: { in: ACCOUNTS.map((a) => a.id) } },
      }),
    ).toBe(0);
  });

  it('JA-3: the administrator chooses the teacher from the people list and filters the grants by them', async () => {
    const listed = await held.session.get(
      `access/role-grants/candidates?schoolId=${SCHOOL}&page=1&limit=25`,
    );
    expect({ status: listed.status, body: listed.body }).toMatchObject({
      status: 200,
    });
    const people = data<{ data: Array<{ id: string }> }>(listed).data;
    const chosen = people.find((p) => p.id === idOf(teacher.email));
    expect(chosen).toBeDefined();

    const filtered = await held.session.get(
      `access/role-grants?page=1&limit=25&status=active&principalId=${chosen!.id}`,
    );
    expect({ status: filtered.status, body: filtered.body }).toMatchObject({
      status: 200,
      body: { data: { data: [{ principal_id: chosen!.id, role: 'teacher' }] } },
    });
  });

  it('JA-6: the teacher, even after step-up, sees no person and no grant and cannot issue one', async () => {
    const own = await signedIn(teacher);
    teacherSession = own.session;
    const elevated = await teacherSession.post('auth/web-session/elevate', {
      purpose: 'ROLE_GRANT',
      password: teacher.password,
      factor_ref: own.factor_ref,
      code: totp(own.seed, await freshStep(own.step)),
    });
    expect(elevated.status).toBe(200);
    const listed = await teacherSession.get(
      `access/role-grants/candidates?schoolId=${SCHOOL}&page=1&limit=25`,
    );
    const grants = await teacherSession.get(
      'access/role-grants?page=1&limit=25&status=active',
    );
    // Both reads answer with an empty list: the scope predicate admits nothing.
    for (const response of [listed, grants])
      expect(data(response)).toMatchObject({ data: [], meta: { total: 0 } });
    // Not a self-grant and past step-up: refused for want of authority alone.
    const issued = await teacherSession.post('access/role-grants', {
      ...issueBody(),
      principal_id: idOf(admin.email),
    });
    expect(answer(issued)).toEqual({
      status: 403,
      code: 'ACCESS.GRANT.CEILING_EXCEEDED',
    });
    expect(await grantsOf(idOf(teacher.email))).toHaveLength(1);
  });

  const issueBody = () => ({
    intent_id: randomUUID(),
    principal_id: idOf(teacher.email),
    organization_id: SCHOOL,
    role: 'finance_preparer',
    effective_from: new Date(Date.now() + 60_000).toISOString(),
  });

  it('JA-4: the administrator grants and then revokes a school role', async () => {
    const body = issueBody();
    const issued = await held.session.post('access/role-grants', body, {
      'Idempotency-Key': body.intent_id,
    });
    expect({ status: issued.status, body: issued.body }).toMatchObject({
      status: 201,
    });
    const id = data<{ id: string }>(issued).id;
    expect((await grantsOf(idOf(teacher.email))).map((g) => g.role)).toEqual([
      'finance_preparer',
      'teacher',
    ]);

    const intent = randomUUID();
    const revoked = await held.session.post(
      `access/role-grants/${id}/revocations`,
      { intent_id: intent },
      { 'Idempotency-Key': intent },
    );
    expect({ status: revoked.status, body: revoked.body }).toMatchObject({
      status: 201,
    });
    expect(data(revoked)).toMatchObject({ state: 'REVOKED' });
  });

  // PROVISIONAL (finding F1 in the report): the named-person revoke resolves the
  // target by profiles.organization_id, which the invitation chain never writes,
  // so a product-made account cannot be chosen. Deny-by-default is kept.
  it("JA-5: ending a product-made person's sessions is refused today and their session stays", async () => {
    const target = await db.prisma.profiles.findUnique({
      where: { id: idOf(teacher.email) },
      select: { organization_id: true },
    });
    expect(target).toEqual({ organization_id: null });
    held.step = await freshStep(held.step);
    const ended = await held.session.post(
      `security/sessions/${idOf(teacher.email)}/revoke-all`,
      {},
    );
    // The target guard's refusal, not a release or routing one.
    expect(ended.status).toBe(404);
    expect(ended.body).toMatchObject({
      error: { message: 'User not found' },
    });
    const after = await teacherSession.get('auth/web-session/mfa/factors');
    expect(after.status).toBe(200);
  });
});
