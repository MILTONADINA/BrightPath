// INV-VERIFY-024-TOPOLOGY: admission is a property of the composed application
// (its global guards included), so the complete AppModule is booted and no
// guard is overridden.
/**
 * J175 / J196, FR-035-AC-1/AC-6: one publication over HTTP by people whose
 * every grant the product's own chain wrote: operator bootstrap (the CLI),
 * the operator's administrator invitation, acceptance, the school
 * administrator's staff invitations, acceptance, and the administrator's
 * capability grants through POST access/schools/:organizationId/capabilities.
 * Sign-in, the second factor and each step-up are the product's browser routes.
 *
 * Real: AppModule with every module, global and route guard; PrismaService over
 * a real PostgreSQL (PGlite) holding the whole migration chain. No product
 * module registers FinanceGovernanceController yet, so the test adds the real
 * controller and service beside AppModule. Doubled: only the identity
 * provider's HTTP API at the fetch boundary, and the external search engine.
 *
 * Seeded rows, none of them a grant: the tenant, its billing row, its school,
 * the accounts, and the one finance role label of the person who is refused.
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
import { SCHOOL_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { runBootstrapCli } from '../cli/bootstrap-platform-operator';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalJson } from '../release-authority/staging-boot-policy.loader';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SearchService } from '../search/search.service';
import { FinanceGovernanceController } from './finance-governance.controller';
import { FinanceGovernanceService } from './finance-governance.service';

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

jest.setTimeout(240_000);

const PROVIDER = 'https://identity.finance-proof.example';
const ORIGIN = 'https://portal.brightpath.example';
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const DAY = 86_400_000;
const secret = () => randomBytes(32).toString('base64url');
const JWT_SECRET = secret();

const TENANT = randomUUID();
const SCHOOL = randomUUID();

/** The provider's accounts: id, address and password, generated per run. */
const account = (name: string) => ({
  id: randomUUID(),
  email: `${name}@finance-proof.example`,
  password: `Aa9-${randomUUID()}`,
});
type Account = ReturnType<typeof account>;
const OPERATOR = account('operator');
const ADMINISTRATOR = account('administrator');
const LABELLED = account('labelled');
const STAFF = {
  J175: [account('fund.drafter'), account('fund.approver')],
  J196: [account('provider.drafter'), account('provider.approver')],
};
const SCHOOL_PEOPLE = [ADMINISTRATOR, LABELLED, ...STAFF.J175, ...STAFF.J196];
const ACCOUNTS = [OPERATOR, ...SCHOOL_PEOPLE];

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
  AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '120',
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
  MAIL_FROM: 'noreply@finance-proof.example',
  SYSTEM_EMAIL_ENABLED: 'true',
  SYSTEM_EMAIL_NAMESPACE: 'bp-finance-proof',
  SYSTEM_EMAIL_PROVIDER_ACCOUNT: 'finance-proof',
  SYSTEM_EMAIL_SENDER: 'noreply@finance-proof.example',
  SYSTEM_EMAIL_APPROVED_ORIGINS: ORIGIN,
  SYSTEM_EMAIL_TEMPLATE_VERSIONS:
    'identity-link-v1,signup-resume-link-v1,signup-verification-code-v1,onboarding-verification-code-v1',
  SYSTEM_EMAIL_MAX_PAYLOAD_BYTES: '8192',
  SYSTEM_EMAIL_FINGERPRINT_KEY: secret(),
  SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS: '3600',
  SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK: '20',
  SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK: '20',
  SYSTEM_EMAIL_MAX_SIGNUP_RESUME_LINK: '20',
  SYSTEM_EMAIL_MAX_SIGNUP_VERIFICATION_CODE: '20',
  SYSTEM_EMAIL_MAX_ONBOARDING_VERIFICATION_CODE: '20',
});

const part = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

/** A provider access token. */
function accessToken(
  who: Account,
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

// ---- RFC 6238 (SHA-1, 30 s, 6 digits), as an authenticator app computes it.
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function totp(seed: string, offset = 0): string {
  let bits = '';
  for (const c of seed) bits += BASE32.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + offset));
  const mac = createHmac('sha1', key).update(counter).digest();
  const at = mac[mac.length - 1] & 0xf;
  const value = (mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000;
  return String(value).padStart(6, '0');
}

// ---- The identity provider's HTTP API (sign-in, account read, TOTP factor).
const bearers = new Map<string, Account>();
const factors = new Map<string, { userId: string; seed: string }>();

function providers(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  return Promise.resolve(answerProvider(input, init));
}

function answerProvider(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Response {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith(`${PROVIDER}/auth/v1/`))
    throw new Error('unexpected network call');
  const path = url.slice(`${PROVIDER}/auth/v1`.length);
  const body = JSON.parse(
    typeof init?.body === 'string' ? init.body : '{}',
  ) as Record<string, string>;
  const bearer =
    new Headers(init?.headers).get('authorization')?.slice(7) ?? '';
  const caller = bearers.get(bearer);
  const issue = (
    who: Account,
    aal: 'aal1' | 'aal2',
    sessionId: string = randomUUID(),
  ) => {
    const token = accessToken(who, sessionId, aal);
    bearers.set(token, who);
    return Response.json({
      token_type: 'bearer',
      access_token: token,
      refresh_token: randomUUID(),
    });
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
    if (![-1, 0, 1].some((o) => body.code === totp(factor.seed, o)))
      return new Response(null, { status: 422 });
    // The second factor raises the same provider session to aal2.
    const claims = JSON.parse(
      Buffer.from(bearer.split('.')[1], 'base64url').toString('utf8'),
    ) as { session_id: string };
    return issue(caller, 'aal2', claims.session_id);
  }
  throw new Error(`unexpected provider path ${path}`);
}

const data = <T>(response: request.Response): T =>
  (response.body as { data: T }).data;
const answer = (response: request.Response) => {
  const { error } = response.body as {
    error?: { code?: string; message?: string };
  };
  return {
    status: response.status,
    code: error?.code,
    message: error?.message,
  };
};
/** The body of a call that must have succeeded, with the refusal shown if not. */
function ok<T>(response: request.Response, status = 200): T {
  expect({
    status: response.status,
    ...(response.status === status ? {} : { body: response.body as object }),
  }).toEqual({ status });
  return data<T>(response);
}

/** One browser: its session cookie, CSRF token and authenticator. */
function browser(server: () => Parameters<typeof request>[0], who: Account) {
  let cookie = '';
  let csrf = '';
  let factorRef = '';
  let seed = '';
  let usedStep = 0;
  const step = () => Math.floor(Date.now() / 30_000);
  const headers = () => ({ ...BROWSER, Cookie: cookie, 'X-BP-CSRF': csrf });
  const keep = (response: request.Response) => {
    const set = response.get('Set-Cookie')?.[0].split(';')[0];
    if (set) cookie = set;
    const token = (response.body as { data?: { csrfToken?: string } }).data
      ?.csrfToken;
    if (token) csrf = token;
  };
  const post = async (path: string, body: object) => {
    const response = await request(server())
      .post(`/api/v1/${path}`)
      .set({ ...headers(), 'Idempotency-Key': randomUUID() })
      .send(body);
    if (response.status === 200) keep(response);
    return response;
  };
  const get = (path: string) =>
    request(server()).get(`/api/v1/${path}`).set(headers());
  return {
    post,
    get,
    async login() {
      const response = await request(server())
        .post('/api/v1/auth/web-session/login')
        .set(BROWSER)
        .send({ email: who.email, password: who.password });
      ok(response);
      keep(response);
    },
    /** The person's id as the server answers it for this session. */
    async userId(): Promise<string> {
      return ok<{ principal: { userId: string } }>(
        await get('auth/web-session/status'),
      ).principal.userId;
    },
    async enrolSecondFactor() {
      const enrolled = ok<{ factor_ref: string; otpauth_uri: string }>(
        await post('auth/web-session/mfa/enroll', { intent_id: randomUUID() }),
      );
      factorRef = enrolled.factor_ref;
      seed = new URL(enrolled.otpauth_uri).searchParams.get('secret')!;
      ok(
        await post('auth/web-session/mfa/verify', {
          factor_ref: factorRef,
          code: totp(seed),
        }),
      );
      usedStep = step();
    },
    /** Password plus authenticator, for one purpose (feature 42 FR-014). */
    async stepUp(purpose: string, bound: object = {}) {
      // A factor is spent once per time step: wait for the next one.
      while (step() <= usedStep)
        await new Promise((done) => setTimeout(done, 500));
      ok(
        await post('auth/web-session/elevate', {
          purpose,
          password: who.password,
          factor_ref: factorRef,
          code: totp(seed),
          ...bound,
        }),
      );
    },
  };
}
type Browser = ReturnType<typeof browser>;

const linkToken = (setupLink: string) =>
  new URLSearchParams(new URL(setupLink).hash.slice(1)).get('t')!;
const inMinutes = (minutes: number) =>
  new Date(Date.now() + minutes * 60_000).toISOString();

const ITEMS = {
  J175: {
    title:
      'J175 FR-035-AC-1/AC-6 publishes a restricted fund through the route for a grant-only holder',
    families: ['FUND', 'FUND_POLICY'],
    content: {
      purpose_ref: 'school-purpose-1',
      currency: 'KES',
      custody_ref: 'school-custody-1',
      retirement_rule_ref: 'school-retirement-1',
    },
  },
  J196: {
    title:
      'J196 FR-035-AC-1/AC-6 publishes a provider operation decision through the route for a grant-only holder',
    families: ['PROVIDER', 'PROVIDER_POLICY'],
    content: {
      operation: 'PROMPT',
      provider: 'stripe',
      product_version: 'school-version-1',
      account_ref: 'school-account-1',
      environment: 'SANDBOX',
      country: 'KE',
      currency: 'KES',
      custody_ref: 'school-custody-2',
      retirement_rule_ref: 'school-retirement-2',
      evidence_state: 'CLEAR',
    },
  },
} as const;
const NO_GRANT = {
  status: 403,
  code: 'OPERATION.NOT_PERMITTED',
  message: 'An institution-named grant is required.',
};

describe('finance governance publication by holders the product chain admitted', () => {
  const saved = { ...process.env };
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let root: string;
  let administrator: Browser;
  let labelled: Browser;
  /** The school the server answers for the administrator's grant. */
  let school: string;
  const server = () => app.getHttpServer() as Parameters<typeof request>[0];

  const grantsOf = (principal: string) =>
    db.prisma.access_grants.findMany({
      where: { tenant_id: TENANT, principal_id: principal },
      select: { role: true, operations: true, granted_by: true },
      take: 20,
    });

  async function bootstrapOperator() {
    const lines: string[] = [];
    const code = await runBootstrapCli(
      [
        '--principal',
        OPERATOR.id,
        '--reason',
        'finance proof first operator',
        '--i-understand-local-only',
      ],
      {
        createClient: () => ({
          client: asPrisma(db.prisma),
          close: () => Promise.resolve(),
        }),
        out: (line) => lines.push(line),
        err: (line) => lines.push(line),
      },
    );
    expect({ code, lines }).toMatchObject({ code: 0 });
  }

  /** Operator invitation over its route, then the invitee accepts. */
  async function inviteAdministrator(): Promise<Browser> {
    const operator = browser(server, OPERATOR);
    await operator.login();
    await operator.enrolSecondFactor();
    const body = {
      intent_id: randomUUID(),
      leaf_school_id: SCHOOL,
      contact_email: ADMINISTRATOR.email,
    };
    // INV-SEC-268: the step-up is bound to this exact invitation.
    const operation = 'identity.platform_administrator.invitation_issue';
    const digest = (value: unknown) =>
      `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
    await operator.stepUp('PLATFORM_ROLE_GRANT', {
      idempotency_key: digest([operation, body.intent_id]),
      evidence_digest: digest({ operation, tenant_id: TENANT, ...body }),
    });
    const issued = ok<{ setup_link: string }>(
      await operator.post(
        `platform/tenants/${TENANT}/administrator-invitations`,
        body,
      ),
      201,
    );
    const invitee = browser(server, ADMINISTRATOR);
    await invitee.login();
    ok(
      await invitee.post('identity/invitations/accept', {
        token: linkToken(issued.setup_link),
        intent_id: randomUUID(),
      }),
    );
    return invitee;
  }

  /** The administrator invites a staff member, who accepts. */
  async function appoint(who: Account): Promise<Browser> {
    const issued = ok<{ setup_link: string }>(
      await administrator.post('identity/invitations', {
        intent_id: randomUUID(),
        organization_id: school,
        contact_email: who.email,
        capability_ceiling_ref: 'ceiling:teacher',
      }),
      201,
    );
    const invitee = browser(server, who);
    await invitee.login();
    ok(
      await invitee.post('identity/invitations/accept', {
        token: linkToken(issued.setup_link),
        intent_id: randomUUID(),
      }),
    );
    return invitee;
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

    // A throwaway signed staging root that admits the two invitation rows.
    root = mkdtempSync(join(tmpdir(), 'bp-finance-proof-'));
    const keys = generateKeyPairSync('ed25519');
    const policy = join(root, 'boot-policy.json');
    writeFileSync(
      policy,
      JSON.stringify({
        schema: 'bp.boot-policy.staging.v1',
        environment_id: 'finance-proof',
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
      profile_id: 'finance-proof',
      environment_id: 'finance-proof',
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
      RELEASE_ENVIRONMENT_ID: 'finance-proof',
    });
    jest.spyOn(global, 'fetch').mockImplementation(providers);

    await db.prisma.tenants.create({
      data: {
        id: TENANT,
        name: 'Finance Proof School',
        type: 'school',
        slug: 'finance-proof-school',
        country_code: 'KE',
        currency: 'KES',
        status: 'active',
      },
    });
    await db.prisma.tenant_subscription.create({
      data: { tenant_id: TENANT, status: 'active' },
    });
    // One transaction: a school organization must hold exactly one profile.
    await db.prisma.$transaction(async (tx) => {
      await tx.organizations.create({
        data: {
          id: SCHOOL,
          tenant_id: TENANT,
          name: 'Finance Proof School',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          name: 'Finance Proof School',
          type: 'school',
          level: null,
        },
      });
    });
    for (const who of ACCOUNTS) {
      // The operator belongs to no tenant and no school directory.
      const tenantId = who === OPERATOR ? null : TENANT;
      await db.prisma
        .$executeRaw`INSERT INTO auth.users (id, email, email_confirmed_at)
          VALUES (${who.id}::uuid, ${who.email}, now())`;
      const profile = {
        tenant_id: tenantId,
        status: 'active',
        email: who.email,
      };
      await db.prisma.profiles.upsert({
        where: { id: who.id },
        create: { id: who.id, ...profile },
        update: profile,
      });
      if (tenantId)
        await db.prisma.public_users.create({
          data: {
            id: who.id,
            tenant_id: tenantId,
            email: who.email,
            first_name: 'Finance',
            last_name: 'Proof',
          },
        });
    }
    // The refused person: a finance role label and no grant of any kind.
    await db.prisma.user_roles.create({
      data: {
        user_id: LABELLED.id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        role: 'finance',
      },
    });

    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [FinanceGovernanceController],
      providers: [FinanceGovernanceService],
    })
      // The same PrismaService class over the embedded server (one connection).
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
      .overrideProvider(SearchService)
      .useValue({})
      .compile();
    app = module.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();

    await bootstrapOperator();
    expect(await grantsOf(ADMINISTRATOR.id)).toEqual([]);
    administrator = await inviteAdministrator();
    // The school requires two-step sign-in of its administrator.
    await administrator.enrolSecondFactor();
    const roles = ok<{ grant_schools: string[] }>(
      await administrator.get('auth/roles'),
    );
    expect(roles.grant_schools).toEqual([SCHOOL]);
    [school] = roles.grant_schools;
    // One role-grant step-up covers the invitations and capability grants.
    await administrator.stepUp('ROLE_GRANT');
    labelled = browser(server, LABELLED);
    await labelled.login();
    // A role label admits nobody, proved second factor or not.
    await labelled.enrolSecondFactor();
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
    jest.restoreAllMocks();
    process.env = saved;
    if (root) rmSync(root, { recursive: true, force: true });
  });

  async function publishes(item: 'J175' | 'J196') {
    const { families, content } = ITEMS[item];
    const [family, policyFamily] = families;
    const [drafterAccount, approverAccount] = STAFF[item];
    const drafter = await appoint(drafterAccount);
    const approver = await appoint(approverAccount);
    const drafterId = await drafter.userId();
    const approverId = await approver.userId();

    const draftBody = (kind: string, subject: string, value: object) => ({
      organization_id: school,
      family: kind,
      subject_ref: subject,
      content: value,
      intent_id: randomUUID(),
    });
    const policyBody = () =>
      draftBody(policyFamily, 'policy', { rules: [content] });
    const draftAs = (who: Browser) =>
      who.post('finance/governance/drafts', policyBody());

    // Neither a role label nor school membership admits.
    expect(answer(await draftAs(labelled))).toEqual(NO_GRANT);
    expect(answer(await draftAs(drafter))).toEqual(NO_GRANT);

    // The ids the administrator may grant come from the product's catalogue.
    const idsOf = (duty: 'draft' | 'publish') => {
      const prefixes = families.map((kind) => kind.toLowerCase());
      return Object.keys(SCHOOL_CAPABILITIES)
        .filter((id) =>
          prefixes.some((k) => id === `finance.governance.${k}.${duty}`),
        )
        .sort();
    };
    const issue = async (personId: string, duty: 'draft' | 'publish') => {
      expect(idsOf(duty)).toHaveLength(2);
      for (const capability of idsOf(duty)) {
        const granted = await administrator.post(
          `access/schools/${school}/capabilities`,
          {
            intent_id: randomUUID(),
            capability,
            person_id: personId,
            effective_to: new Date(Date.now() + DAY).toISOString(),
            reason: 'Appointed by the head of school',
          },
        );
        ok(granted, 201);
      }
    };
    await issue(drafterId, 'draft');
    await issue(approverId, 'publish');
    for (const id of [drafterId, approverId]) {
      const stored = await grantsOf(id);
      expect(stored.map((grant) => grant.role).sort()).toEqual([
        null,
        null,
        'teacher',
      ]);
      const administratorId = await administrator.userId();
      expect(stored.every((g) => g.granted_by === administratorId)).toBe(true);
    }

    expect(answer(await draftAs(drafter))).toMatchObject({
      status: 403,
      code: 'SECURITY.STEP_UP.REQUIRED',
    });
    await drafter.enrolSecondFactor();
    await approver.enrolSecondFactor();

    type Draft = { id: string };
    type Version = {
      id: string;
      version: number;
      policy_version_id: string | null;
      fund_id: string | null;
      provider_decision_id: string | null;
    };
    const publication = (draft: Draft, from: string, to: string) => ({
      organization_id: school,
      intent_id: randomUUID(),
      draft_id: draft.id,
      expected_previous_id: null,
      event_kind: 'PUBLISH',
      effective_from: from,
      effective_to: to,
      reason: 'school-reason-1',
      evidence_ref: 'school-evidence-1',
      provenance_ref: 'school-provenance-1',
    });
    const policyDraft = ok<Draft>(await draftAs(drafter), 201);
    const policy = ok<Version>(
      await approver.post(
        'finance/governance/publications',
        publication(policyDraft, inMinutes(1), inMinutes(2880)),
      ),
      201,
    );
    const draft = ok<Draft>(
      await drafter.post(
        'finance/governance/drafts',
        draftBody(family, `${family.toLowerCase()}-1`, content),
      ),
      201,
    );
    const version = ok<Version>(
      await approver.post(
        'finance/governance/publications',
        publication(draft, inMinutes(2), inMinutes(1440)),
      ),
      201,
    );
    expect(version.policy_version_id).toBe(policy.id);

    const listed = ok<{ data: Draft[] }>(
      await drafter.get('finance/governance/drafts'),
    ).data.map((row) => row.id);
    expect(listed).toEqual(expect.arrayContaining([policyDraft.id, draft.id]));
    expect((await labelled.get('finance/governance/drafts')).status).toBe(403);
    expect(
      await db.prisma.user_roles.count({
        where: { user_id: { in: [drafterId, approverId] } },
      }),
    ).toBe(0);

    if (item === 'J175') {
      const rows = await db.prisma.restricted_funds.findMany({
        where: { tenant_id: TENANT },
        take: 2,
      });
      expect(rows).toEqual([
        expect.objectContaining({
          id: version.fund_id,
          organization_id: school,
          created_by: approverId,
          governance_version_id: version.id,
          currency: 'KES',
          purpose_ref: ITEMS.J175.content.purpose_ref,
          status: 'ACTIVE',
        }),
      ]);
    } else {
      const rows = await db.prisma.provider_operation_decisions.findMany({
        where: { tenant_id: TENANT },
        take: 2,
      });
      const published = ITEMS.J196.content;
      expect(rows).toEqual([
        expect.objectContaining({
          id: version.provider_decision_id,
          organization_id: school,
          created_by: approverId,
          governance_version_id: version.id,
          currency: 'KES',
          operation: published.operation,
          provider: published.provider,
          product_version: published.product_version,
          account_ref: published.account_ref,
          environment: published.environment,
          country: published.country,
          family: 'MONEY',
        }),
      ]);
    }

    // What the server says each holder now holds is what was granted.
    for (const [holder, duty] of [
      [drafter, 'draft'],
      [approver, 'publish'],
    ] as const) {
      const projected = ok<{ items: Array<{ operation_id: string }> }>(
        await holder.get('me/capabilities?surface=portal&limit=100'),
      ).items.map((entry) => entry.operation_id);
      expect(
        projected.filter((id) => id.startsWith('finance.governance')).sort(),
      ).toEqual(idsOf(duty));
    }
    process.stdout.write(
      `${item} route publication: PASS 201 version=${version.version}\n`,
    );
  }

  it(ITEMS.J175.title, () => publishes('J175'));
  it(ITEMS.J196.title, () => publishes('J196'));
});
