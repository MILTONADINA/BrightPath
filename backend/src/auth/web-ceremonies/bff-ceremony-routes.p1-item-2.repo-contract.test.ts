// INV-VERIFY-024-TOPOLOGY: admission is a property of the composed application
// (its global guards, the login budget guard included), so the complete
// AppModule is booted and no guard is overridden.
/**
 * Roadmap P1 item 2: recovery, TOTP step-up and invitation acceptance through
 * the BFF, over the whole application.
 *
 * Real: AppModule with every module, global and route guard; PrismaService over
 * a real PostgreSQL (PGlite) holding the whole migration chain; sign-in,
 * session, ceremony, grant and mail-rendering code. Doubled: only the two
 * providers' HTTP APIs at the fetch boundary (identity and mail), and the
 * external search engine. The identity double checks a TOTP code against the
 * secret it issued and does NOT refuse a replay: the product must.
 *
 * Seeded rows, none of them a grant: the tenant, its billing row, its school,
 * three accounts, and (for the invitation) a second-factor proof for the inviting operator.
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
const IDENTIFIER_LIMIT = 3;

/** The provider's accounts: id, address and current password. */
const account = (n: number, name: string) => ({
  id: `50000000-0000-4000-8000-00000000001${n}`,
  email: `${name}@p1item2.example`,
  password: `Aa9-${randomUUID()}`,
});
const RECOVERING = account(1, 'recovering');
const HOLDER = account(2, 'factor.holder');
const INVITEE = account(3, 'invitee');
const ACCOUNTS = [RECOVERING, HOLDER, INVITEE];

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
  AUTH_CEREMONY_IDENTIFIER_LIMIT: String(IDENTIFIER_LIMIT),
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
const wrongCode = (code: string) =>
  String((Number(code) + 1) % 1_000_000).padStart(6, '0');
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

describe('P1 item 2: the BFF ceremony routes over the whole application', () => {
  const saved = { ...process.env };
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let root: string;
  const server = () => app.getHttpServer() as Parameters<typeof request>[0];

  beforeAll(async () => {
    const repo = resolve(__dirname, '../../../..');
    process.env.MIGRATIONS_DIR = resolve(repo, 'supabase/migrations');
    process.env.PGLITE_REPLAY_MODULE = resolve(
      repo,
      'scripts/lib/pglite-whole-chain-replay.mjs',
    );
    db = await startReleaseAuthorityDb('boot-sign-in');
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.INVITATION_CAPTURE_ENABLED;

    // A throwaway signed staging root that admits invitation acceptance.
    root = mkdtempSync(join(tmpdir(), 'bp-p1-item-2-'));
    const keys = generateKeyPairSync('ed25519');
    const policy = join(root, 'boot-policy.json');
    writeFileSync(
      policy,
      JSON.stringify({
        schema: 'bp.boot-policy.staging.v1',
        environment_id: 'p1-item-2',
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
      profile_id: 'p1-item-2',
      environment_id: 'p1-item-2',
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
      RELEASE_ENVIRONMENT_ID: 'p1-item-2',
    });
    jest.spyOn(global, 'fetch').mockImplementation(providers);

    await db.prisma.tenants.create({
      data: {
        id: TENANT,
        name: 'Item Two School',
        type: 'school',
        slug: 'item-two-school',
        country_code: 'KE',
        status: 'active',
      },
    });
    // The real SubscriptionGuard reads the provisioned tenant's billing row.
    await db.prisma.tenant_subscription.create({
      data: { tenant_id: TENANT, status: 'active' },
    });
    // One transaction: a school organization must hold exactly one profile.
    await db.prisma.$transaction(async (tx) => {
      await tx.organizations.create({
        data: {
          id: SCHOOL,
          tenant_id: TENANT,
          name: 'Item Two School',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          name: 'Item Two School',
          type: 'school',
          level: null,
        },
      });
    });
    for (const who of ACCOUNTS) {
      await db.prisma
        .$executeRaw`INSERT INTO auth.users (id, email, email_confirmed_at)
          VALUES (${who.id}::uuid, ${who.email}, now())`;
      await db.prisma.profiles.upsert({
        where: { id: who.id },
        create: {
          id: who.id,
          tenant_id: TENANT,
          status: 'active',
          email: who.email,
        },
        update: { tenant_id: TENANT, status: 'active', email: who.email },
      });
      await db.prisma.public_users.create({
        data: {
          id: who.id,
          tenant_id: TENANT,
          email: who.email,
          first_name: 'Item',
          last_name: 'Two',
        },
      });
    }

    const { AppModule } =
      jest.requireActual<typeof import('../../app.module')>('../../app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      // The same PrismaService class over the embedded server (one connection).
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

  const anonymous = (path: string, body: object) =>
    request(server()).post(`/api/v1/${path}`).set(BROWSER).send(body);
  const start = (email: string) =>
    anonymous('auth/web-session/recovery/start', { email });
  const complete = (token: string, password: string) =>
    anonymous('auth/web-session/recovery/complete', {
      token,
      new_password: password,
      intent_id: randomUUID(),
    });

  async function mailedToken(to: string): Promise<string> {
    for (let tries = 0; tries < 200; tries += 1) {
      const mail = mails.find((m) => m.to.includes(to));
      const token = mail && /#token=([^\s"<]+)/.exec(mail.text)?.[1];
      if (token) return token;
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error('no recovery mail arrived');
  }

  it('recovery: start then complete for a stored account; an unknown account answers alike', async () => {
    const before = browser(server);
    expect((await before.login(RECOVERING)).status).toBe(200);
    const oldPassword = RECOVERING.password;

    const unknown = await start('nobody@p1item2.example');
    const known = await start(RECOVERING.email);

    expect(unknown.status).toBe(202);
    expect(known.status).toBe(202);
    expect(data(known)).toEqual(data(unknown));
    const token = await mailedToken(RECOVERING.email);
    expect(mails).toHaveLength(1);

    const newPassword = `Bb8-${randomUUID()}`;
    const done = await complete(token, newPassword);
    expect(done.status).toBe(200);
    expect(RECOVERING.password).toBe(newPassword);

    // The earlier session is gone, the old password is dead, the new one works.
    expect((await before.get('auth/web-session/mfa/factors')).status).toBe(401);
    await new Promise((wait) => setTimeout(wait, 1_100));
    expect(
      (await browser(server).login({ ...RECOVERING, password: oldPassword }))
        .status,
    ).toBe(401);
    expect((await browser(server).login(RECOVERING)).status).toBe(200);

    const reused = await complete(token, `Cc7-${randomUUID()}`);
    const made = await complete('x'.repeat(43), `Cc7-${randomUUID()}`);
    expect(reused.status).toBe(400);
    expect(made.status).toBe(400);
    expect(answer(reused)).toEqual(answer(made));
    expect(RECOVERING.password).toBe(newPassword);
  });

  it('recovery: the login budget guard counts each identifier, known or not', async () => {
    const statuses: number[] = [];
    for (let i = 0; i <= IDENTIFIER_LIMIT; i += 1)
      statuses.push((await start('counted@p1item2.example')).status);
    expect(statuses).toEqual([202, 202, 202, 429]);
    // Another identifier from the same address is still served. The second
    // send puts six starts in one second: the case must not lean on the
    // 5-per-second route throttle having drained before it began.
    expect((await start('other@p1item2.example')).status).toBe(202);
    expect((await start('other@p1item2.example')).status).toBe(202);
  });

  it('second factor: enroll, verify, challenge and elevate; a wrong and a replayed code are refused', async () => {
    const holder = browser(server);
    expect((await holder.login(HOLDER)).status).toBe(200);
    const enrolled = await holder.post('auth/web-session/mfa/enroll', {
      intent_id: randomUUID(),
    });
    expect(enrolled.status).toBe(200);
    const { factor_ref, otpauth_uri } = data<{
      factor_ref: string;
      otpauth_uri: string;
    }>(enrolled);
    const seed = new URL(otpauth_uri).searchParams.get('secret')!;

    let step = stepNow();
    const verified = await holder.post('auth/web-session/mfa/verify', {
      factor_ref,
      code: totp(seed, step),
    });
    expect(verified.status).toBe(200);
    expect(data(verified)).toMatchObject({ status: 'ACTIVATED' });

    const challenge = (code: string) =>
      holder.post('auth/web-session/mfa/challenge', { factor_ref, code });
    step = await freshStep(step);
    const code = totp(seed, step);
    expect(answer(await challenge(wrongCode(code)))).toEqual({
      status: 401,
      code: 'AUTH.MFA.VERIFICATION_FAILED',
    });
    expect((await challenge(code)).status).toBe(200);
    expect(answer(await challenge(code))).toEqual({
      status: 401,
      code: 'AUTH.MFA.VERIFICATION_FAILED',
    });

    const elevate = (value: string) =>
      holder.post('auth/web-session/elevate', {
        purpose: 'ROLE_GRANT',
        password: HOLDER.password,
        factor_ref,
        code: value,
      });
    step = await freshStep(step);
    const fresh = totp(seed, step);
    expect(answer(await elevate(wrongCode(fresh)))).toEqual({
      status: 401,
      code: 'AUTH.MFA.VERIFICATION_FAILED',
    });
    const elevated = await elevate(fresh);
    expect(elevated.status).toBe(200);
    expect(data(elevated)).toMatchObject({ purpose: 'ROLE_GRANT' });
    expect(answer(await elevate(fresh))).toEqual({
      status: 401,
      code: 'AUTH.MFA.VERIFICATION_FAILED',
    });

    expect(
      await db.prisma.session_elevations.count({
        where: { tenant_id: TENANT, user_id: HOLDER.id, revoked_at: null },
      }),
    ).toBe(1);
  });

  it('invitations/accept with the BFF session cookie and its CSRF contract', async () => {
    await db.prisma
      .$executeRaw`INSERT INTO auth.users (id, email, email_confirmed_at)
        VALUES (${OPERATOR}::uuid, 'operator@p1item2.example', now())`;
    await db.prisma.profiles.upsert({
      where: { id: OPERATOR },
      create: {
        id: OPERATOR,
        status: 'active',
        email: 'operator@p1item2.example',
      },
      update: {
        tenant_id: null,
        status: 'active',
        email: 'operator@p1item2.example',
      },
    });
    await expect(
      bootstrapFirstPlatformOperator(asPrisma(db.prisma), {
        principalId: OPERATOR,
        reason: 'p1 item 2 first operator',
      }),
    ).resolves.toMatchObject({ ok: true });
    // The product helper the operator route calls (the route itself is proven
    // in identity-invitation-accept.route.b1229.spec.ts).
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
        contact_email: INVITEE.email,
      },
    );
    const invitee = browser(server);
    expect((await invitee.login(INVITEE)).status).toBe(200);
    const body = { token: links[0], intent_id: randomUUID() };
    const grants = () =>
      db.prisma.access_grants.findMany({
        where: { tenant_id: TENANT, principal_id: INVITEE.id },
        select: { role: true, organization_id: true },
        take: 10,
      });

    const forged = await invitee.post('identity/invitations/accept', body, {
      'X-BP-CSRF': 'A'.repeat(43),
    });
    const foreign = await invitee.post('identity/invitations/accept', body, {
      Origin: 'https://elsewhere.example',
    });
    expect([forged.status, foreign.status]).toEqual([403, 403]);
    expect(await grants()).toEqual([]);

    const accepted = await invitee.post('identity/invitations/accept', body);

    expect({ status: accepted.status, body: accepted.body }).toMatchObject({
      status: 200,
    });
    expect(await grants()).toEqual([
      { role: 'school_administrator', organization_id: SCHOOL },
    ]);
  });
});
