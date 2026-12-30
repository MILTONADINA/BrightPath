// INV-VERIFY-024-TOPOLOGY: admission is a property of the composed application
// (its global guards included), so the complete AppModule is booted and no guard
// is overridden.
/**
 * Roadmap P1 item 6 (statements): list-for-statements and one learner's
 * statement, over the whole application, for a person whose grant the product's
 * own chain wrote.
 *
 * Chain: the operator bootstrap (the CLI's function; its principal is the
 * install-time input), tenant provisioning (which creates the school), the
 * operator's administrator invitation, acceptance, the administrator's own
 * invitation of a second person, POST access/role-grants (finance_preparer),
 * then the academic setup and learner onboarding routes. No grant, role,
 * tenant, school or learner row is seeded, and every id on the path comes from
 * a previous answer.
 *
 * Real: AppModule with every guard; PrismaService over a real PostgreSQL
 * (PGlite) holding the whole migration chain. Doubled: only the identity
 * provider's HTTP API at the fetch boundary, and the search engine.
 *
 * Seeded rows, none of them authority: the operator's account and profile, and
 * what no route on dev lets this chain write: the tenant's billing row, the
 * school's institution level, one grade level, and one invoice (the fee routes
 * need a class enrolment that only role-label routes create).
 */
import {
  createHmac,
  createHash,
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
import { provisioningBinding } from '../domain-persistence/tenant-provisioning-elevation.helper';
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

const STATEMENT_VIEW = 'BP-STATEMENT-VIEW-001';
const PROVIDER = 'https://identity.p1item6.example';
const ORIGIN = 'https://portal.brightpath.example';
const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const secret = () => randomBytes(32).toString('base64url');
const JWT_SECRET = secret();

type Account = { id: string; email: string; password: string };
const person = (name: string): Account => ({
  id: randomUUID(),
  email: `${name}@p1item6.example`,
  password: `Aa9-${randomUUID()}`,
});
/** The machine operator: the one account that exists before the product. */
const OPERATOR = person('operator');
const ADMIN_EMAIL = 'first.admin@p1item6.example';
const FINANCE_EMAIL = 'finance@p1item6.example';
/** The provider's accounts; the others are created through its admin API. */
const ACCOUNTS: Account[] = [OPERATOR];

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
const bearers = new Map<string, Account>();
let addAccount: (who: Account) => Promise<void>;

async function providers(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  const url = String(input instanceof Request ? input.url : input);
  const body = JSON.parse(
    typeof init?.body === 'string' ? init.body : '{}',
  ) as Record<string, string>;
  if (!url.startsWith(`${PROVIDER}/auth/v1/`))
    throw new Error('unexpected network call');
  const path = url.slice(`${PROVIDER}/auth/v1`.length);
  const method = init?.method ?? 'GET';
  const caller = bearers.get(
    new Headers(init?.headers).get('authorization')?.slice(7) ?? '',
  );
  const issue = (
    who: Account,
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
    const who = {
      id: body.id ?? randomUUID(),
      email: body.email,
      password: body.password,
    };
    await addAccount(who);
    return Response.json({ id: who.id, email: who.email });
  }
  const admin = /^\/admin\/users\/([0-9a-f-]+)$/.exec(path);
  if (admin) {
    const who = ACCOUNTS.find((a) => a.id === admin[1]);
    if (!who) return new Response(null, { status: 404 });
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
      if (response.status < 300) keep(response);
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
/** Asserts the status and shows the refusal body when it differs. */
function expectStatus(response: request.Response, status: number) {
  expect([
    response.status,
    response.status === status ? null : response.body,
  ]).toEqual([status, null]);
}

describe('P1 item 6: statements over the whole application', () => {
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

    // A throwaway signed staging root for the rows this chain uses.
    root = mkdtempSync(join(tmpdir(), 'bp-p1-item-6-'));
    const keys = generateKeyPairSync('ed25519');
    const policy = join(root, 'boot-policy.json');
    writeFileSync(
      policy,
      JSON.stringify({
        schema: 'bp.boot-policy.staging.v1',
        environment_id: 'p1-item-6',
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
    const admitted = [
      'BP-TENANT-PROVISION-001',
      'BP-INVITATION-ISSUE-001',
      'BP-INVITATION-ACCEPT-001',
      'BP-GRANT-ISSUE-001',
      'BP-ACADEMIC-CALENDAR-001',
      'BP-ACADEMIC-COHORT-001',
      'BP-ENROLMENT-CREATE-001',
      'BP-LEARNER-ONBOARD-001',
      'BP-STATEMENT-VIEW-001',
    ];
    const payload = {
      schema: 'bp.profile-manifest.v1',
      profile_id: 'p1-item-6',
      environment_id: 'p1-item-6',
      admitted_requirements: admitted,
      cells: Object.fromEntries(
        admitted.map((id) => [id, { '005': 'APPLIES' }]),
      ),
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
      RELEASE_ENVIRONMENT_ID: 'p1-item-6',
    });
    jest.spyOn(global, 'fetch').mockImplementation(providers);

    // The provider holds an account; the product's trigger or routes do the rest.
    const insertAuthUser = (who: Account) =>
      db.prisma
        .$executeRaw`INSERT INTO auth.users (id, email, email_confirmed_at)
        VALUES (${who.id}::uuid, ${who.email}, now())`;
    addAccount = async (who) => {
      ACCOUNTS.push(who);
      await insertAuthUser(who);
    };
    await insertAuthUser(OPERATOR);
    // The one identity row the bootstrap CLI needs: it grants to a profile.
    await db.prisma.profiles.upsert({
      where: { id: OPERATOR.id },
      create: { id: OPERATOR.id, status: 'active', email: OPERATOR.email },
      update: { tenant_id: null, status: 'active', email: OPERATOR.email },
    });

    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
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

  const anonymous = (path: string, body: object) =>
    request(server()).post(`/api/v1/${path}`).set(BROWSER).send(body);

  /** Accept a one-time invitation link as a new person, then sign in. */
  async function accept(issued: request.Response, email: string) {
    expectStatus(issued, 201);
    const link = new URL(data<{ setup_link: string }>(issued).setup_link);
    const who = { email, password: `Aa9-${randomUUID()}` };
    const done = await anonymous('auth/web-session/setup/complete', {
      token: new URLSearchParams(link.hash.slice(1)).get('t'),
      contact_email: email,
      new_password: who.password,
      intent_id: randomUUID(),
    });
    expectStatus(done, 200);
    const session = browser(server);
    expectStatus(await session.login(who), 200);
    return { who, session };
  }

  /** Enrol and verify a second factor, then return a step-up for a purpose. */
  async function secondFactor(
    session: ReturnType<typeof browser>,
    password: string,
  ) {
    const enrolled = await session.post('auth/web-session/mfa/enroll', {
      intent_id: randomUUID(),
    });
    expectStatus(enrolled, 200);
    const { factor_ref, otpauth_uri } = data<{
      factor_ref: string;
      otpauth_uri: string;
    }>(enrolled);
    const seed = new URL(otpauth_uri).searchParams.get('secret') ?? '';
    let used = stepNow();
    expectStatus(
      await session.post('auth/web-session/mfa/verify', {
        factor_ref,
        code: totp(seed, used),
      }),
      200,
    );
    return async (purpose: string, binding: object = {}) => {
      used = await freshStep(used);
      expectStatus(
        await session.post('auth/web-session/elevate', {
          purpose,
          password,
          factor_ref,
          code: totp(seed, used),
          ...binding,
        }),
        200,
      );
    };
  }

  const capabilityIds = async (session: ReturnType<typeof browser>) => {
    const response = await session.get(
      'me/capabilities?surface=portal&limit=100',
    );
    expectStatus(response, 200);
    return data<{ items: Array<{ operation_id: string }> }>(response).items.map(
      (item) => item.operation_id,
    );
  };

  it('FR-033 (BP-STATEMENT-VIEW-001): the finance preparer the school administrator granted lists the learner and reads the statement', async () => {
    await expect(
      bootstrapFirstPlatformOperator(asPrisma(db.prisma), {
        principalId: OPERATOR.id,
        reason: 'p1 item 6 first operator',
      }),
    ).resolves.toMatchObject({ ok: true });

    // ---- The operator provisions the tenant and its school.
    const operator = browser(server);
    expectStatus(await operator.login(OPERATOR), 200);
    const operatorStepUp = await secondFactor(operator, OPERATOR.password);
    const provision = {
      owner_contact_email: ADMIN_EMAIL,
      country_code: 'KE',
      institution_type: 'primary',
      institution_name: 'Item Six School',
      legal_ack: true,
      topology: 'STANDALONE' as const,
      intent_id: randomUUID(),
    };
    const binding = provisioningBinding(provision);
    await operatorStepUp('PLATFORM_TENANT_LIFECYCLE', {
      idempotency_key: binding.idempotencyKey,
      evidence_digest: binding.evidenceDigest,
    });
    const provisioned = await operator.post(
      'platform/tenants/provision',
      provision,
    );
    expectStatus(provisioned, 201);
    const aggregate = data<{ tenant_id: string; organization_ids: string[] }>(
      provisioned,
    );
    const school = aggregate.organization_ids[0];
    // Billing, not authority: provisioning leaves the tenant unbilled and the
    // real SubscriptionGuard reads this row (the offer chain is another item).
    await db.prisma.tenant_subscription.create({
      data: { tenant_id: aggregate.tenant_id, status: 'active' },
    });

    // School data, not authority. Operator provisioning leaves the school's
    // institution level unset ("never guess one") and creates no grade level;
    // the routes that write either admit a role label only (RolesGuard), which
    // a grant holder does not have. Without them no cohort can be published.
    await db.prisma.schools.updateMany({
      where: { tenant_id: aggregate.tenant_id, organization_id: school },
      data: { level: 'primary' },
    });
    const gradeLevel = await db.prisma.grade_levels.create({
      data: {
        tenant_id: aggregate.tenant_id,
        organization_id: school,
        name: 'Grade One',
        code: 'G1',
        level: 1,
        education_level: 'primary',
        is_active: true,
      },
      select: { code: true },
    });

    // ---- The operator invites the first school administrator.
    const invitation = {
      intent_id: randomUUID(),
      leaf_school_id: school,
      contact_email: ADMIN_EMAIL,
    };
    const operation = 'identity.platform_administrator.invitation_issue';
    const digest = (value: unknown) =>
      `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
    await operatorStepUp('PLATFORM_ROLE_GRANT', {
      idempotency_key: digest([operation, invitation.intent_id]),
      evidence_digest: digest({
        operation,
        tenant_id: aggregate.tenant_id,
        ...invitation,
      }),
    });
    const ownerInvitation = await operator.post(
      `platform/tenants/${aggregate.tenant_id}/administrator-invitations`,
      invitation,
    );

    // ---- The administrator accepts and invites a second person.
    const admin = await accept(ownerInvitation, ADMIN_EMAIL);
    const adminStepUp = await secondFactor(admin.session, admin.who.password);
    await adminStepUp('ROLE_GRANT');
    const invited = await admin.session.post('identity/invitations', {
      intent_id: randomUUID(),
      organization_id: school,
      contact_email: FINANCE_EMAIL,
      capability_ceiling_ref: 'ceiling:teacher',
    });
    const finance = await accept(invited, FINANCE_EMAIL);

    // ---- The administrator grants the finance role to that person.
    const listed = await admin.session.get('access/role-grants?limit=100');
    expectStatus(listed, 200);
    const invitee = data<{
      data: Array<{ principal_id: string; role: string }>;
    }>(listed).data.find((grant) => grant.role === 'teacher');
    await adminStepUp('ROLE_GRANT');
    expectStatus(
      await admin.session.post('access/role-grants', {
        intent_id: randomUUID(),
        principal_id: invitee?.principal_id,
        role: 'finance_preparer',
        organization_id: school,
      }),
      201,
    );

    // ---- The administrator sets up the year and onboards one learner.
    const created = async (path: string, body: object, status = 201) => {
      const response = await admin.session.post(path, {
        intent_id: randomUUID(),
        ...body,
      });
      expectStatus(response, status);
      return data<{ id: string }>(response);
    };
    const year = await created('academic/calendar-years', {
      name: 'Year 2026 to 2027',
      start_date: '2026-01-05',
      end_date: '2027-12-17',
    });
    const calendar = await created('academic/calendars', {
      academic_year_id: year.id,
      terms: [
        {
          term_no: 1,
          label: 'Term 1',
          starts_on: '2026-01-05',
          ends_on: '2027-12-17',
        },
      ],
    });
    const published = await created(
      `academic/calendars/${calendar.id}/publish`,
      {},
    );
    const cohort = await created('academic/cohorts', {
      calendar_version_id: published.id,
      name: 'Class One',
      level_code: gradeLevel.code,
      capacity: 30,
    });
    const policy = await created('enrolment-prerequisite-policies', {
      organization_id: school,
      prerequisite_kinds: ['EXISTING_LEARNER_RECORD'],
    });
    await created(`enrolment-prerequisite-policies/${policy.id}/publish`, {
      organization_id: school,
    });
    const onboarded = await admin.session.post(
      `schools/${school}/learner-onboarding`,
      {
        intent_id: randomUUID(),
        mode: 'commit',
        learner_number: 'ADM-2026-0001',
        first_name: 'Amina',
        last_name: 'Otieno',
        cohort_version_id: cohort.id,
        effective_from: '2026-01-05',
      },
    );
    expectStatus(onboarded, 200);
    const learner = data<{ learner_id: string }>(onboarded).learner_id;

    // One invoice for that learner: money the statement has to answer.
    await db.prisma.invoices.create({
      data: {
        tenant_id: aggregate.tenant_id,
        organization_id: school,
        student_id: learner,
        academic_year_id: year.id,
        invoice_number: 'INV-2026-0001',
        issue_date: new Date('2026-02-02'),
        due_date: new Date('2026-03-02'),
        subtotal: '1500.50',
        total_amount: '1500.50',
        balance: '1500.50',
        currency: 'KES',
        status: 'pending',
        created_by: invitee?.principal_id ?? '',
      },
    });

    // ---- The finance preparer: capability, learner list, statement.
    expect(await capabilityIds(finance.session)).toContain(STATEMENT_VIEW);
    const list = await finance.session.get(
      'finance/students/list-for-statements',
    );
    expectStatus(list, 200);
    const listedLearners = data<{ data: Array<{ id: string }> }>(list).data;
    expect(listedLearners).toMatchObject([
      {
        id: learner,
        admission_number: 'ADM-2026-0001',
        profiles: { full_name: 'Amina Otieno' },
      },
    ]);
    const statement = await finance.session.get(
      `finance/students/${listedLearners[0].id}/statement`,
    );
    expectStatus(statement, 200);
    const answered = data<{ data: object; meta: object }>(statement);
    expect(answered).toMatchObject({
      data: {
        invoices: [
          {
            student_id: learner,
            invoice_number: 'INV-2026-0001',
            currency: 'KES',
            total_amount: '1500.50',
            amount_paid: '0.00',
          },
        ],
        payments: [],
        summary: {
          totalInvoiced: '1500.50',
          totalPaid: '0.00',
          totalOutstanding: '1500.50',
          byCurrency: [
            {
              currency: 'KES',
              totalInvoiced: '1500.50',
              totalPaid: '0.00',
              totalOutstanding: '1500.50',
            },
          ],
        },
      },
      meta: { invoiceCount: 1, authorization: { scope: 'school' } },
    });
    // ---- Refusal: signed in, grants of its own, none with the statement view.
    expect(await capabilityIds(admin.session)).not.toContain(STATEMENT_VIEW);
    for (const path of [
      'finance/students/list-for-statements',
      `finance/students/${learner}/statement`,
    ]) {
      const refused = await admin.session.get(path);
      expectStatus(refused, 403);
      expect(refused.body).toMatchObject({
        data: null,
        error: { code: 'OPERATION.NOT_PERMITTED' },
      });
    }
  });
});
