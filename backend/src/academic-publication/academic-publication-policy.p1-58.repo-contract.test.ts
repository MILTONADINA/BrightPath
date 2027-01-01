// INV-VERIFY-024-TOPOLOGY: admission is a property of the composed application
// (its global guards, the school capability guard included), so the complete
// AppModule is booted and no guard is overridden.
/**
 * Roadmap P1 item 58, publication policy screen (/academic/assessment-policies):
 * the reads the screen makes, POST policy draft and then sign, over the whole
 * application, by the school administrator whose grant the product's own chain
 * wrote (operator bootstrap, administrator invitation, acceptance).
 *
 * Real: AppModule with every module, global and route guard; PrismaService over
 * a real PostgreSQL (PGlite) holding the whole migration chain; sign-in,
 * session, grant and policy code. Doubled: only the identity provider's HTTP API
 * at the fetch boundary, and the external search engine.
 *
 * Seeded rows, none of them a grant: the tenant, its billing row, its school and
 * four accounts (operator, two invitees, a member with no grant). Every id is
 * generated per run; the school and draft ids on the path come from real answers.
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
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import { AcademicPublicationPolicyController } from './academic-publication-policy.controller';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { issuePlatformAdministratorInvitation } from '../identity/platform-administrator-invitation.helper';
import { ApproverGrantsService } from '../approver-grants/approver-grants.service';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalJson } from '../release-authority/staging-boot-policy.loader';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../search/search.service';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

jest.setTimeout(240_000);

const PROVIDER = 'https://identity.p158.example';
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
/** The capability id the policy routes themselves declare. */
const [POLICY] = Reflect.getMetadata(
  SCHOOL_CAPABILITY_KEY,
  AcademicPublicationPolicyController,
) as string[];
const DECLARED = 'academic-publication/policy';

/** The provider's accounts: id, address and password, generated per run. */
const account = (name: string) => ({
  id: randomUUID(),
  email: `${name}@p158.example`,
  password: `Aa9-${randomUUID()}`,
});
const OPERATOR = account('operator');
const INVITEE = account('administrator');
const MEMBER = account('member');
const APPROVER = account('approver');
const ACCOUNTS = [INVITEE, APPROVER, MEMBER];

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
  MAIL_FROM: 'noreply@p158.example',
  // The system-email boundary, as staging/gen-staging-bff-env.sh sets it.
  SYSTEM_EMAIL_ENABLED: 'true',
  SYSTEM_EMAIL_NAMESPACE: 'bp-p1-58',
  SYSTEM_EMAIL_PROVIDER_ACCOUNT: 'p1-58',
  SYSTEM_EMAIL_SENDER: 'noreply@p158.example',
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
// ---- The identity provider's HTTP API (sign-in, account read, TOTP factor).
const bearers = new Map<string, (typeof ACCOUNTS)[number]>();
const factors = new Map<string, { userId: string; seed: string }>();

async function providers(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith(`${PROVIDER}/auth/v1/`))
    throw new Error('unexpected network call');
  const path = url.slice(`${PROVIDER}/auth/v1`.length);
  const body = JSON.parse(
    typeof init?.body === 'string' ? init.body : '{}',
  ) as Record<string, string>;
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
    return who
      ? Response.json({ id: who.id, email: who.email })
      : new Response(null, { status: 404 });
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

describe('P1 58: publication policy screen over the whole application', () => {
  const saved = { ...process.env };
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let root: string;
  const server = () => app.getHttpServer() as Parameters<typeof request>[0];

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

    // A throwaway signed staging root that admits invitation acceptance.
    root = mkdtempSync(join(tmpdir(), 'bp-p1-58-'));
    const keys = generateKeyPairSync('ed25519');
    const policy = join(root, 'boot-policy.json');
    writeFileSync(
      policy,
      JSON.stringify({
        schema: 'bp.boot-policy.staging.v1',
        environment_id: 'p1-58',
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
      profile_id: 'p1-58',
      environment_id: 'p1-58',
      admitted_requirements: [
        'BP-INVITATION-ISSUE-001',
        'BP-INVITATION-ACCEPT-001',
        POLICY,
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
      RELEASE_ENVIRONMENT_ID: 'p1-58',
    });
    jest.spyOn(global, 'fetch').mockImplementation(providers);

    await db.prisma.tenants.create({
      data: {
        id: TENANT,
        name: 'Item Fifty Eight School',
        type: 'school',
        slug: 'item-fifty-eight-school',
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
          name: 'Item Fifty Eight School',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          name: 'Item Fifty Eight School',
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
          last_name: 'Policy',
        },
      });
    }

    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      // The same PrismaService class over the embedded server (one connection).
      .overrideProvider(PrismaService)
      .useValue(
        // Keep the single PGlite socket usable after a duplicate reservation.
        // PostgreSQL decides uniqueness; translate only an actual skipped
        // insert to Prisma's unique violation, as in the interceptor fixture.
        db.prisma.$extends({
          query: {
            idempotency_keys: {
              async create({ args }) {
                const [row] =
                  await db.prisma.idempotency_keys.createManyAndReturn({
                    data: args.data,
                    skipDuplicates: true,
                  });
                if (!row)
                  throw Object.assign(new Error('Duplicate reservation'), {
                    code: 'P2002',
                  });
                return row;
              },
            },
          },
        }),
      )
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

  type Browser = ReturnType<typeof browser>;

  const grantsOf = (principal: string) =>
    db.prisma.access_grants.findMany({
      where: { tenant_id: TENANT, principal_id: principal },
      select: { role: true, organization_id: true },
      take: 10,
    });

  /** The capability ids the server answers for this signed-in person. */
  async function capabilitiesOf(who: Browser): Promise<string[]> {
    const response = await who.get('me/capabilities?surface=portal&limit=100');
    expect(response.status).toBe(200);
    const { items, meta } = data<{
      items: Array<{ operation_id: string }>;
      meta: { complete: boolean };
    }>(response);
    expect(meta.complete).toBe(true);
    return items.map((item) => item.operation_id);
  }

  /** The school the screen selects: GET auth/roles, `grant_schools`. */
  async function schoolsOf(who: Browser): Promise<string[]> {
    const response = await who.get('auth/roles');
    expect(response.status).toBe(200);
    return data<{ grant_schools: string[] }>(response).grant_schools;
  }

  /** The screen's prefill, sent back as the draft body (no client default). */
  async function templateBody(who: Browser) {
    const response = await who.get(`${DECLARED}/template`);
    expect(response.status).toBe(200);
    const { template, ...body } = data<
      { template: boolean } & Record<string, boolean | number | null>
    >(response);
    expect(template).toBe(true);
    return body;
  }

  const current = async (who: Browser) => {
    const response = await who.get(`${DECLARED}/current`);
    expect(response.status).toBe(200);
    return data<{ policy: { id: string; signed_by: string } | null }>(response)
      .policy;
  };

  let signer: Browser;
  let nominationId: string;
  async function inviteAdministrator(person: typeof INVITEE) {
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
      { principalId: OPERATOR.id, impersonated: false, aal2: true },
      TENANT,
      {
        intent_id: randomUUID(),
        leaf_school_id: SCHOOL,
        contact_email: person.email,
      },
    );

    const administrator = browser(server);
    expect((await administrator.login(person)).status).toBe(200);
    expect(await capabilitiesOf(administrator)).not.toContain(POLICY);
    const accepted = await administrator.post('identity/invitations/accept', {
      token: links[0],
      intent_id: randomUUID(),
    });
    expect(accepted.status).toBe(200);

    expect(await grantsOf(person.id)).toEqual([
      { role: 'school_administrator', organization_id: SCHOOL },
    ]);
    // The school requires two-step sign-in of its administrator: enrol and
    // verify an authenticator over the product's own routes.
    const enrolled = await administrator.post('auth/web-session/mfa/enroll', {
      intent_id: randomUUID(),
    });
    expect(enrolled.status).toBe(200);
    const { factor_ref, otpauth_uri } = data<{
      factor_ref: string;
      otpauth_uri: string;
    }>(enrolled);
    const seed = new URL(otpauth_uri).searchParams.get('secret')!;
    const verified = await administrator.post('auth/web-session/mfa/verify', {
      factor_ref,
      code: totp(seed),
    });
    expect(verified.status).toBe(200);
    expect(await capabilitiesOf(administrator)).toContain(POLICY);
    expect(await schoolsOf(administrator)).toEqual([SCHOOL]);
    return administrator;
  }

  let administrator: Browser;
  let member: Browser;
  let draftId: string;

  it('BP-ASSESSMENT-POLICY-001: the invited administrator holds the capability the server projects', async () => {
    await db.prisma
      .$executeRaw`INSERT INTO auth.users (id, email, email_confirmed_at)
        VALUES (${OPERATOR.id}::uuid, ${OPERATOR.email}, now())`;
    const operatorProfile = {
      tenant_id: null,
      status: 'active',
      email: OPERATOR.email,
    };
    await db.prisma.profiles.upsert({
      where: { id: OPERATOR.id },
      create: { id: OPERATOR.id, ...operatorProfile },
      update: operatorProfile,
    });
    await expect(
      bootstrapFirstPlatformOperator(asPrisma(db.prisma), {
        principalId: OPERATOR.id,
        reason: 'p1 58 first operator',
      }),
    ).resolves.toMatchObject({ ok: true });
    expect(await grantsOf(INVITEE.id)).toEqual([]);
    // The product helper the operator route calls (the route itself is proven
    // in identity-invitation-accept.route.b1229.spec.ts). The operator's second
    // factor is session state, not authority.
    administrator = await inviteAdministrator(INVITEE);
    signer = await inviteAdministrator(APPROVER);
    const nomination = await new ApproverGrantsService(db.prisma).issue(
      {
        tenantId: TENANT,
        principalId: INVITEE.id,
        impersonated: false,
        mfaVerified: true,
      },
      {
        organizationId: SCHOOL,
        family: 'academic.publication_policy',
        personId: APPROVER.id,
        intentId: randomUUID(),
        reason: 'Review publication policy',
        effectiveTo: new Date(Date.now() + 86400000),
      },
    );
    nominationId = nomination.id;
  });

  it('BP-ASSESSMENT-POLICY-001: the screen reads answer 200 and a POSTed draft is unsigned, not current', async () => {
    const [school] = await schoolsOf(administrator);
    const grading = await administrator.get(
      `academic/assessment-policies?organization_id=${school}&limit=25`,
    );
    expect(grading.status).toBe(200);
    expect(data<{ items: unknown[] }>(grading).items).toEqual([]);
    expect(await current(administrator)).toBeNull();

    const body = await templateBody(administrator);
    const drafted = await administrator.post(`${DECLARED}/drafts`, body, {
      'Idempotency-Key': randomUUID(),
    });
    expect(drafted.status).toBe(201);
    expect(data(drafted)).toMatchObject({
      ...body,
      version: 1,
      signed_at: null,
      signed_by: null,
    });
    draftId = data<{ id: string }>(drafted).id;
    expect(await current(administrator)).toBeNull();
  });

  it('BP-ASSESSMENT-POLICY-001: a signed-in person without the grant is refused and nothing changes', async () => {
    member = browser(server);
    expect((await member.login(MEMBER)).status).toBe(200);
    expect(await grantsOf(MEMBER.id)).toEqual([]);
    expect(await capabilitiesOf(member)).not.toContain(POLICY);
    const rows = () =>
      db.prisma.academic_publication_policies.findMany({
        where: { tenant_id: TENANT },
        select: { id: true, signed_at: true },
        take: 10,
      });
    const before = await rows();

    const refused = [
      await member.get(`${DECLARED}/current`),
      await member.get(`${DECLARED}/template`),
      await member.get(
        `academic/assessment-policies?organization_id=${(await schoolsOf(administrator))[0]}&limit=25`,
      ),
      await member.post(
        `${DECLARED}/drafts`,
        await templateBody(administrator),
        { 'Idempotency-Key': randomUUID() },
      ),
      await member.post(
        `${DECLARED}/drafts/${draftId}/sign`,
        {},
        { 'Idempotency-Key': randomUUID() },
      ),
    ];

    expect(refused.map(answer)).toEqual(
      refused.map(() => ({ status: 403, code: 'FORBIDDEN' })),
    );
    expect(await rows()).toEqual(before);
  });

  it("BP-ASSESSMENT-POLICY-001: the administrator signs the server's draft id and it becomes current", async () => {
    const refused = await administrator.post(
      `${DECLARED}/drafts/${draftId}/sign`,
      {},
      { 'Idempotency-Key': randomUUID() },
    );
    expect(refused.status).toBe(409);
    expect((await signer.get(`${DECLARED}/drafts/open`)).status).toBe(200);
    const headers = { 'Idempotency-Key': randomUUID() };
    const sign = () =>
      signer.post(`${DECLARED}/drafts/${draftId}/sign`, {}, headers);
    const signed = await sign();
    expect(signed.status).toBe(201);
    expect(data(signed)).toMatchObject({
      id: draftId,
      signed_by: APPROVER.id,
      superseded_at: null,
    });
    expect(data<{ signed_at: string | null }>(signed).signed_at).not.toBeNull();
    expect(await current(administrator)).toMatchObject({
      id: draftId,
      signed_by: APPROVER.id,
    });
    const repeated = await sign();
    expect(answer(repeated)).toEqual(answer(signed));
    expect(data(repeated)).toEqual(data(signed));
    await new ApproverGrantsService(db.prisma).revoke(
      {
        tenantId: TENANT,
        principalId: INVITEE.id,
        impersonated: false,
        mfaVerified: true,
      },
      {
        organizationId: SCHOOL,
        family: 'academic.publication_policy',
        grantId: nominationId,
        intentId: randomUUID(),
        reason: 'End the review assignment',
      },
    );
    const revoked = await sign();
    expect(answer(revoked)).toEqual({
      status: 403,
      code: 'APPROVER_NOT_NAMED_YET',
    });
    expect(revoked.status).toBe(403);
    expect(revoked.text).not.toContain('bulk_grade_draft_enabled');
  });
});
