/**
 * b1229 / roadmap P1 item 2: invitation ACCEPTANCE over the real routes and
 * the whole AppModule guard chain, for people who hold `access_grants` rows
 * only (US-21.3, BP-INVITATION-ACCEPT-001 / BP-INVITATION-ACCEPT-AC-001,
 * OWNER-INVITE-001, OWNER-GRANT-001):
 *
 *   POST /api/v1/auth/web-session/setup/complete   (new invitee)
 *   POST /api/v1/identity/invitations/accept       (invitee who has an account)
 *
 * Real: AppModule, every global and route guard (SupabaseGuard included), the
 * DTO pipe, the web-ceremony runtime, the operator bootstrap, the invitation
 * and grant helpers, and the staging admission resolution (over throwaway
 * signed manifests).
 * Doubled: the identity provider's admin HTTP call and the database (one
 * predicate-evaluating in-memory store, including the BFF session functions).
 *
 * The chain: the platform operator (no tenant; grant written by
 * bootstrapFirstPlatformOperator, the function the bootstrap CLI calls) invites
 * the first administrators over the platform route; they invite over
 * POST /api/v1/identity/invitations. No grant or role is seeded for anyone.
 * Seeded, none of it authority: the operator's profile, the tenant, its billing
 * row, its schools, and session state (the operator's BFF session, second
 * factor and invitation-bound step-up; each administrator's second factor and
 * re-authentication proof).
 */
import 'reflect-metadata';
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sign as signJwt } from 'jsonwebtoken';
import request from 'supertest';
import { mkdtempSync } from '../../test/temp-root';
import { configureApp } from '../app-setup';
import { BFF_COOKIE } from '../auth/bff-http-policy.helper';
import {
  grantStoreFake,
  matches,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  table,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { table as researchTable } from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import {
  WEB_CEREMONIES_RUNTIME,
  type WebCeremoniesRuntime,
} from '../auth/web-ceremonies/web-ceremonies.runtime';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalJson } from '../release-authority/staging-boot-policy.loader';
import { SearchService } from '../search/search.service';

jest.setTimeout(180_000);

const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockImplementation((options) =>
    configForRoot({ ...options, ignoreEnvFile: true }),
  );

const PORTAL = 'https://portal.brightpath.example';
const PROVIDER = 'https://test.supabase.co';
const JWT_SECRET = 'b1229-test-user-jwt-secret-32-characters';
const PASSWORD = `Zq7!${randomUUID()}`;
const ADMIN_EMAIL = 'first.admin@school.example';
const TEACHER_EMAIL = 'teacher@school.example';
const OPERATOR_EMAIL = 'operator@brightpath.example';
const savedEnv = { ...process.env };

/** The one generic refusal every unusable invitation answers (FR-026). */
const REFUSED = {
  status: 409,
  body: { error: { code: 'IDENTITY.INVITATION.REFUSED' } },
};

type Row = Record<string, unknown>;
type Write = { where: Row; data: Row };

/** Adds the write verbs the acceptance chain uses to a predicate table. */
function writable(t: ReturnType<typeof table>) {
  const updateMany = async ({ where, data }: Write) => {
    const hits = t.rows.filter((r) => matches(r, where));
    hits.forEach((r) => Object.assign(r, data));
    return { count: hits.length };
  };
  return Object.assign(t, {
    updateMany,
    upsert: async (a: { where: Row; create: Row; update: Row }) => {
      const hit = t.rows.find((r) => matches(r, a.where));
      if (hit) return Object.assign(hit, a.update);
      // Column defaults the chain relies on.
      const row = {
        must_change_password: false,
        updated_at: null,
        ...a.create,
      };
      t.rows.push(row);
      return row;
    },
  });
}

function world() {
  const base = grantStoreFake();
  base.profiles.rows.length = 0;
  // The operator's identity row only; the bootstrap writes the authority.
  base.profiles.rows.push({
    id: OPERATOR,
    tenant_id: null,
    status: 'active',
    archived_at: null,
    email: OPERATOR_EMAIL,
  } as never);
  const publicUsers = table([], [['id'], ['email']]);
  const insertUsers = publicUsers.createMany;
  publicUsers.createMany = jest.fn(
    (a: { data: Row | Row[]; skipDuplicates?: boolean }) =>
      insertUsers({
        ...a,
        data: [a.data]
          .flat()
          .map((d) => ({ status: 'active', deleted_at: null, ...d })),
      }),
  );
  /** The provider's own accounts (auth.users), filled by its admin call. */
  const accounts: Array<{ id: string; email: string }> = [];
  /** Subjects whose current session passed the provider's second factor. */
  const elevated = new Set<unknown>();
  const tables = {
    access_grants: base.access_grants,
    access_grant_revocations: base.access_grant_revocations,
    access_grant_events: base.access_grant_events,
    platform_grant_revocations: base.platform_grant_revocations,
    control_plane_audit_facts: base.control_plane_audit_facts,
    audit_logs: base.audit_logs,
    organizations: base.organizations,
    profiles: writable(base.profiles),
    public_users: publicUsers,
    identity_invitations: writable(
      table(
        [],
        [['token_hash'], ['tenant_id', 'issued_by', 'issue_intent_id']],
      ),
    ),
    tenants: table(
      [
        {
          id: TENANT_A,
          status: 'active',
          is_active: true,
          subscription_status: 'active',
        },
      ],
      [],
    ),
    // The provisioned school's billing row: the real SubscriptionGuard reads it.
    tenant_subscription: table(
      [{ tenant_id: TENANT_A, status: 'active', current_period_end: null }],
      [],
    ),
    user_roles: table([], []),
    session_elevations: writable(table([], [])),
    mfa_factor_bindings: table(
      [
        {
          id: randomUUID(),
          user_id: OPERATOR,
          status: 'ACTIVE',
          provider_factor_id: 'totp-factor',
          factor_version: 1,
          last_verified_step: null,
        },
      ],
      [],
    ),
    user_sessions: table([], []),
    session_reauth_proofs: table([], []),
  };
  // Every other model is empty: nothing is found, and nothing admits anyone.
  const empty = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    count: async () => 0,
    create: async ({ data }: { data: Row }) => ({ id: randomUUID(), ...data }),
    createMany: async () => ({ count: 0 }),
    update: async ({ data }: { data: Row }) => data,
    updateMany: async () => ({ count: 0 }),
    upsert: async ({ create }: { create: Row }) => create,
    deleteMany: async () => ({ count: 0 }),
  };
  /** The BFF session rows the SQL session functions own, by handle digest. */
  const bffSessions = new Map<unknown, Row>();
  const raw = async (query: unknown, ...rest: unknown[]) => {
    const sql = query as { sql?: string; values?: unknown[] };
    const text = sql.sql ?? (query as string[]).join(' ');
    const values = sql.values ?? rest;
    if (text.includes('bff_create_session')) {
      const [, userId, id, scope, tenantId, digest, envelope, idle, end] =
        values;
      bffSessions.set(digest, {
        id,
        user_id: userId,
        scope,
        tenant_id: tenantId,
        generation: 0,
        handle_hash: digest,
        state: 'ACTIVE',
        credential_envelope: envelope,
        idle_expires_at: idle,
        absolute_expires_at: end,
      });
      return [{ ok: true }];
    }
    if (text.includes('bff_read_session'))
      return [bffSessions.get(values[0])].filter(Boolean);
    if (text.includes('FROM public.profiles WHERE id'))
      return tables.profiles.rows
        .filter((p) => p.id === values[0])
        .map((p) => ({ id: p.id }));
    if (text.includes('auth.users')) {
      if (text.includes('email_confirmed_at'))
        return accounts
          .filter((a) => values.includes(a.id))
          .map((a) => ({ email: a.email }));
      if (text.includes('AS present'))
        return accounts
          .filter((a) => values[0] === a.email && values[1] !== a.id)
          .map(() => ({ present: true }));
      return accounts
        .filter((a) => values.includes(a.email))
        .map((a) => ({ id: a.id }));
    }
    if (
      text.includes('auth_mfa_elevations') &&
      values.some((v) => elevated.has(v))
    )
      return [
        {
          factor_id: 'totp-factor',
          elevated_at: new Date(),
          principal_epoch: 0,
          has_verified_factor: true,
        },
      ];
    if (text.includes('auth.sessions')) return [{ not_after: null }];
    // The durable request limiters: each hit is inside its budget.
    if (text.includes('limiter_lock'))
      return [{ count: 1, blocked_until: null }];
    return [];
  };
  const store: object = new Proxy(
    {
      ...tables,
      $connect: async () => undefined,
      $disconnect: async () => undefined,
      $executeRaw: async () => 0,
      $queryRaw: raw,
      // Like Prisma, a throw inside the callback rolls every table back.
      $transaction: async (work: (tx: object) => Promise<unknown>) => {
        const all = Object.values(tables).map((t) => t.rows);
        const before = all.map((rows) => rows.map((r) => ({ ...r })));
        try {
          return await work(store);
        } catch (error) {
          all.forEach((rows, i) => rows.splice(0, rows.length, ...before[i]));
          throw error;
        }
      },
    },
    {
      get: (target, key) =>
        key === 'then' ? undefined : (Reflect.get(target, key) ?? empty),
    },
  );
  return { store, tables, accounts, elevated };
}

describe('b1229 invitation acceptance over the real routes and guard chain', () => {
  const { store, tables, accounts, elevated } = world();
  let app: INestApplication;
  /** Same store, but its manifest leaves cell 005 of acceptance PENDING. */
  let pendingApp: INestApplication;
  let root: string;
  let operator: { handle: string; csrf: string; sessionId: string };

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'bp-b1229-root-'));
    const keys = generateKeyPairSync('ed25519');
    const policy = join(root, 'boot-policy.json');
    writeFileSync(
      policy,
      JSON.stringify({
        schema: 'bp.boot-policy.staging.v1',
        environment_id: 'b1229-local',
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
    const manifestFile = (name: string, cells: object) => {
      const payload = {
        schema: 'bp.profile-manifest.v1',
        profile_id: 'b1229-profile',
        environment_id: 'b1229-local',
        admitted_requirements: [
          'BP-INVITATION-ISSUE-001',
          'BP-INVITATION-ACCEPT-001',
        ],
        cells,
        not_after: new Date(Date.now() + 3_600_000).toISOString(),
      };
      const file = join(root, name);
      writeFileSync(
        file,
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
      return file;
    };
    const manifest = manifestFile('profile-manifest.json', {
      'BP-INVITATION-ACCEPT-001': { '005': 'APPLIES' },
    });
    const pendingManifest = manifestFile('pending-manifest.json', {});
    Object.assign(process.env, {
      NODE_ENV: 'test',
      RELEASE_BOOT_POLICY_FILE: policy,
      RELEASE_BOOT_POLICY_SHA256: createHash('sha256')
        .update(readFileSync(policy))
        .digest('hex'),
      RELEASE_PROFILE_MANIFEST_FILE: manifest,
      RELEASE_ENVIRONMENT_ID: 'b1229-local',
      BFF_WEB_SESSION_ENABLED: 'true',
      BFF_CEREMONIES_ENABLED: 'true',
      BFF_IDLE_TIMEOUT_SECONDS: '1800',
      BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
      BFF_SESSION_ACTIVE_KEY_ID: 'test',
      BFF_SESSION_KEYS: 'test',
      BFF_HANDLE_KEY_TEST: Buffer.alloc(32, 11).toString('base64url'),
      BFF_ENCRYPTION_KEY_TEST: Buffer.alloc(32, 12).toString('base64url'),
      BFF_PORTAL_ORIGIN: PORTAL,
      SUPABASE_URL: PROVIDER,
      SUPABASE_ANON_KEY: 'b1229-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'b1229-service-role-key',
      SUPABASE_JWT_SECRET: JWT_SECRET,
      AUTH_JWKS_VALIDATION: 'dual',
      AUTH_HOOK_SECRET: 'b1229-test-hook-secret',
      AUTH_CEREMONY_HASH_KEY: Buffer.alloc(32, 13).toString('base64url'),
      DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
      ENCRYPTION_KEY: 'b1229-test-encryption-key-32-characters',
      EVENT_FEED_CURSOR_SECRET: randomUUID(),
      FRONTEND_URL: PORTAL,
      CRON_SECRET: 'c'.repeat(48),
      // Ceremony lifetimes and budgets, as staging/gen-staging-bff-env.sh sets them.
      BFF_INVITATION_EXPIRY_SECONDS: '259200',
      BFF_SETUP_LINK_SECONDS: '259200',
      BFF_CEREMONY_ISSUE_LIMIT: '3',
      BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
      BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
      BFF_VERIFICATION_LIMIT: '3',
      BFF_VERIFICATION_WINDOW_SECONDS: '900',
      // Ceremony budgets, the planning values of deploy/selfhost/.env.example.
      AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
      AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
      AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
      AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
      AUTH_CEREMONY_IDENTIFIER_LIMIT: '5',
      AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
      AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
    });
    delete process.env.INVITATION_CAPTURE_ENABLED;
    resetPurposeKeysForTest();

    // Only the provider's account creation leaves the process.
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.startsWith(`${PROVIDER}/auth/v1/admin/users`))
        throw new Error('unexpected outbound call');
      const body = JSON.parse(String(init?.body)) as {
        id?: string;
        email: string;
      };
      const account = { id: body.id ?? randomUUID(), email: body.email };
      accounts.push(account);
      return Response.json(account);
    });

    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    const boot = async () => {
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(PrismaService)
        .useValue(store)
        .overrideProvider(SearchService)
        .useValue({})
        .compile();
      const booted = moduleRef.createNestApplication({
        rawBody: true,
        logger: false,
      });
      configureApp(booted, { skipCors: true });
      await booted.init();
      return booted;
    };
    app = await boot();
    process.env.RELEASE_PROFILE_MANIFEST_FILE = pendingManifest;
    pendingApp = await boot();

    await expect(
      bootstrapFirstPlatformOperator(asPrisma(store), {
        principalId: OPERATOR,
        reason: 'b1229 first operator',
      }),
    ).resolves.toMatchObject({ ok: true, principalId: OPERATOR });
    // Session state: a signed-in portal session with a proven second factor.
    elevated.add(OPERATOR);
    const { context } = app.get<WebCeremoniesRuntime>(WEB_CEREMONIES_RUNTIME);
    const session = await (
      context.store as import('../auth/bff-session.store').BffSessionStore
    ).create(
      randomUUID(),
      { userId: OPERATOR, scope: 'identity', tenantId: null },
      {
        accessToken: accessToken(OPERATOR, OPERATOR_EMAIL),
        refreshToken: 'b1229-refresh',
      },
      new Date(Date.now() + 1_800_000),
      new Date(Date.now() + 3_600_000),
    );
    operator = {
      handle: session.handle,
      csrf: (
        context.policy as import('../auth/bff-http-policy.helper').BffHttpPolicy
      ).csrfToken(session.handle),
      sessionId: session.binding.sessionId,
    };
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    await pendingApp?.close();
    jest.restoreAllMocks();
    for (const key of Object.keys(process.env))
      if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
    resetPurposeKeysForTest();
    if (root) rmSync(root, { recursive: true, force: true });
  });

  type Http = Parameters<typeof request>[0];
  const server = (on = app) => on.getHttpServer() as Http;

  function accessToken(subject: string, email: unknown): string {
    return signJwt(
      {
        sub: subject,
        email,
        role: 'authenticated',
        aud: 'authenticated',
        iss: `${PROVIDER}/auth/v1`,
        session_id: `session-${subject}`,
      },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '10m' },
    );
  }

  const bearer = (subject: string) =>
    `Bearer ${accessToken(
      subject,
      tables.profiles.rows.find((p) => p.id === subject)?.email,
    )}`;

  const SAME_ORIGIN = {
    Origin: PORTAL,
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Dest': 'empty',
  };

  const setup = (token: string, email: string, on = app) =>
    request(server(on))
      .post('/api/v1/auth/web-session/setup/complete')
      .set(SAME_ORIGIN)
      .send({
        token,
        contact_email: email,
        new_password: PASSWORD,
        intent_id: randomUUID(),
      });

  const accept = (subject: string, token: string, on = app) =>
    request(server(on))
      .post('/api/v1/identity/invitations/accept')
      .set('Authorization', bearer(subject))
      .send({ token, intent_id: randomUUID() });

  const grantsOf = (subject: string) =>
    tables.access_grants.rows.filter((g) => g.principal_id === subject);

  /** Issue over the product route as a grant-only school administrator. */
  async function issue(admin: string, school: string, email: string, on = app) {
    const response = await request(server(on))
      .post('/api/v1/identity/invitations')
      .set('Authorization', bearer(admin))
      .send({
        intent_id: randomUUID(),
        organization_id: school,
        contact_email: email,
        capability_ceiling_ref: 'ceiling:teacher',
      });
    expect({ status: response.status, body: response.body }).toMatchObject({
      status: 201,
    });
    return invitationOf(response.body);
  }

  function invitationOf(body: unknown) {
    const { data } = body as { data: { id: string; setup_link: string } };
    const fragment = new URL(data.setup_link).hash.slice(1);
    return { id: data.id, token: new URLSearchParams(fragment).get('t')! };
  }

  /** The operator route, with the step-up bound to exactly this request. */
  async function operatorInvites(school: string, email: string) {
    const intent = {
      intent_id: randomUUID(),
      leaf_school_id: school,
      contact_email: email,
    };
    const operation = 'identity.platform_administrator.invitation_issue';
    const digest = (value: unknown) =>
      `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
    await new SessionElevationStore(asPrisma(store)).grant(
      {
        tenantId: null,
        userId: OPERATOR,
        sessionId: operator.sessionId,
        sessionGeneration: 0,
      },
      'PLATFORM_ROLE_GRANT',
      { id: 'totp-factor', version: 1 },
      'PASSWORD_TOTP',
      Date.now(),
      {
        idempotencyKey: digest([operation, intent.intent_id]),
        evidenceDigest: digest({ operation, tenant_id: TENANT_A, ...intent }),
      },
    );
    const response = await request(server())
      .post(`/api/v1/platform/tenants/${TENANT_A}/administrator-invitations`)
      .set({
        ...SAME_ORIGIN,
        Cookie: `${BFF_COOKIE}=${operator.handle}`,
        'X-BP-CSRF': operator.csrf,
      })
      .send(intent);
    expect({ status: response.status, body: response.body }).toMatchObject({
      status: 201,
    });
    return invitationOf(response.body);
  }

  async function firstAdministrator(school: string, email: string) {
    const invitation = await operatorInvites(school, email);
    await setup(invitation.token, email).expect(200);
    const id = accounts.find((a) => a.email === email)!.id;
    // Session state an administrator brings: the second factor the school's
    // MFA rule requires, and the reauthentication ceremony's row.
    elevated.add(id);
    tables.session_reauth_proofs.rows.push({
      tenant_id: TENANT_A,
      user_id: id,
      session_id: `session-${id}`,
      authenticated_at: new Date(),
      method: 'password',
    });
    return id;
  }

  let admin: string;
  let teacher: string;
  let secondAdmin: string;

  it('setup/complete admits a new invitee: one grant, invitation consumed, no role label', async () => {
    admin = await firstAdministrator(SCHOOL_A, ADMIN_EMAIL);
    expect(grantsOf(admin)).toEqual([
      expect.objectContaining({
        role: 'school_administrator',
        organization_id: SCHOOL_A,
      }),
    ]);

    const invitation = await issue(admin, SCHOOL_A, TEACHER_EMAIL);
    await setup(invitation.token, TEACHER_EMAIL).expect(200);

    teacher = accounts.find((a) => a.email === TEACHER_EMAIL)!.id;
    expect(grantsOf(teacher)).toEqual([
      expect.objectContaining({
        role: 'teacher',
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        intent_id: invitation.id,
        granted_by: admin,
      }),
    ]);
    expect(
      tables.identity_invitations.rows.find((r) => r.id === invitation.id),
    ).toMatchObject({ state: 'consumed', consumed_by_subject: teacher });
    expect(tables.user_roles.rows).toEqual([]);
  });

  it('invitations/accept admits a signed-in invitee who already has an account', async () => {
    // A second school of the same tenant invites the teacher.
    secondAdmin = await firstAdministrator(
      SCHOOL_A2,
      'second.admin@school.example',
    );
    const invitation = await issue(secondAdmin, SCHOOL_A2, TEACHER_EMAIL);
    // Setup answers opaquely and binds nothing for an existing account.
    await setup(invitation.token, TEACHER_EMAIL).expect(200);
    expect(grantsOf(teacher)).toHaveLength(1);

    const response = await accept(teacher, invitation.token);

    expect({ status: response.status, body: response.body }).toMatchObject({
      status: 200,
    });
    expect(grantsOf(teacher)).toEqual([
      expect.objectContaining({ organization_id: SCHOOL_A }),
      expect.objectContaining({
        role: 'teacher',
        organization_id: SCHOOL_A2,
        intent_id: invitation.id,
        granted_by: secondAdmin,
      }),
    ]);
    expect(tables.user_roles.rows).toEqual([]);
  });

  it('refuses another signed-in subject holding the same link and writes no grant', async () => {
    const invitation = await issue(
      admin,
      SCHOOL_A,
      'someone.else@school.example',
    );
    // The second administrator holds nothing at the inviting school, so no
    // duplicate-grant rule stands in for the contact check.
    expect(
      grantsOf(secondAdmin).filter((g) => g.organization_id === SCHOOL_A),
    ).toEqual([]);
    const before = tables.access_grants.rows.length;

    const response = await accept(secondAdmin, invitation.token);

    expect({ status: response.status, body: response.body }).toMatchObject(
      REFUSED,
    );
    expect(tables.access_grants.rows).toHaveLength(before);
    expect(
      tables.identity_invitations.rows.find((r) => r.id === invitation.id),
    ).toMatchObject({ state: 'pending' });
  });

  it('refuses both doors alike while acceptance has a PENDING cell, then admits the same link', async () => {
    const email = 'pending@school.example';
    const invitation = await issue(admin, SCHOOL_A, email, pendingApp);
    const before = {
      grants: tables.access_grants.rows.length,
      accounts: accounts.length,
    };

    const viaSetup = await setup(invitation.token, email, pendingApp);
    const viaAccept = await accept(teacher, invitation.token, pendingApp);

    expect(viaAccept.status).toBe(404);
    expect(viaSetup.status).toBe(404);
    const refusal = (body: unknown) =>
      (body as { error: { code: string; message: string } }).error;
    expect(refusal(viaAccept.body).code).toBe('RELEASE.OPERATION.DISABLED');
    expect(refusal(viaSetup.body)).toMatchObject({
      code: refusal(viaAccept.body).code,
      message: refusal(viaAccept.body).message,
    });
    // Refused before any write: no account, no claim, no grant.
    expect(accounts).toHaveLength(before.accounts);
    expect(tables.access_grants.rows).toHaveLength(before.grants);
    const row = tables.identity_invitations.rows.find(
      (r) => r.id === invitation.id,
    );
    expect(row?.state).toBe('pending');
    expect(row?.setup_claim_subject_id ?? null).toBeNull();

    await setup(invitation.token, email).expect(200);
    expect(tables.access_grants.rows).toHaveLength(before.grants + 1);
  });

  // Feature 30 AS-R11-AC6: the staff grant the invitation wrote admits the two
  // research data grant routes once the school names its holder.
  it('admits the invited, then named, staff grant holder to issue and revoke a research data grant', async () => {
    const project = randomUUID();
    const siblingProject = randomUUID();
    const recipient = randomUUID();
    const grants = researchTable([], { active: true, revoked_at: null });
    const schoolOf = new Map([
      [project, SCHOOL_A],
      [siblingProject, SCHOOL_A2],
    ]);
    // Research records, none of them authority over the caller.
    Object.assign(store, {
      research_data_grants: grants,
      students: researchTable([
        { id: 'student-row', tenant_id: TENANT_A, profile_id: randomUUID() },
      ]),
      staff: researchTable(),
      research_proposal_versions: researchTable(),
      research_projects: {
        findFirst: async (query: {
          where: {
            id: string;
            tenant_id: string;
            student_program_enrollments: {
              is: {
                programs: { is: { organization_id?: { in: string[] } } };
              };
            };
          };
        }) => {
          const school = schoolOf.get(query.where.id);
          const scope =
            query.where.student_program_enrollments.is.programs.is
              .organization_id?.in;
          if (
            !school ||
            query.where.tenant_id !== TENANT_A ||
            (scope && !scope.includes(school))
          )
            return null;
          return {
            id: query.where.id,
            supervisor_id: null,
            proposal_version: 1,
            student_program_enrollments: {
              student_id: 'student-row',
              program_id: 'programme',
              programs: { organization_id: school },
            },
          };
        },
      },
    });
    // The database clock the nomination writer reads.
    const before = (store as { $queryRaw: (...a: unknown[]) => unknown })
      .$queryRaw;
    Object.assign(store, {
      $queryRaw: async (query: unknown, ...rest: unknown[]) => {
        const sql = query as { sql?: string };
        const text = sql.sql ?? (query as string[]).join(' ');
        return text.includes('epoch_ms')
          ? [{ epoch_ms: Date.now(), isolation: 'read committed' }]
          : before(query, ...rest);
      },
    });
    // FR-024: the RECIPIENT of a data grant holds a membership at the school.
    const membership = {
      id: randomUUID(),
      user_id: recipient,
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      role: 'lecturer',
    };
    tables.user_roles.rows.push(membership as never);

    const issueGrant = (subject: string, at = project) =>
      request(server())
        .post(`/api/v1/university/research/${at}/grants`)
        .set('Authorization', bearer(subject))
        .send({
          intent_id: randomUUID(),
          holder_user_id: recipient,
          purpose: 'participant_data',
          valid_to: new Date(Date.now() + 86_400_000).toISOString(),
        });
    const revokeGrant = (subject: string, id: string) =>
      request(server())
        .post(`/api/v1/university/research/${project}/grants/${id}/revoke`)
        .set('Authorization', bearer(subject))
        .send({ intent_id: randomUUID() });
    const refusal = (response: { status: number; body: unknown }) => [
      response.status,
      (response.body as { error: { code: string } }).error.code,
    ];
    const notHeld = [403, 'RESEARCH.AUTHORITY.MISSING'];

    expect(refusal(await issueGrant(teacher))).toEqual(notHeld);

    const nomination = randomUUID();
    await request(server())
      .post(`/api/v1/access/schools/${SCHOOL_A}/approvers`)
      .set('Authorization', bearer(admin))
      .set('Idempotency-Key', nomination)
      .send({
        intent_id: nomination,
        person_id: teacher,
        family: 'university.research_data_grant_issue',
        effective_to: new Date(Date.now() + 86_400_000).toISOString(),
        reason: 'Named by the school',
      })
      .then((response) =>
        expect([response.status, response.body]).toEqual([
          201,
          expect.anything(),
        ]),
      );

    const issued = await issueGrant(teacher);
    expect({ status: issued.status, body: issued.body }).toMatchObject({
      status: 201,
    });
    const { id } = (issued.body as { data: { id: string } }).data;

    // Another school's project (the invitee is staff there too, and was not
    // named there), then an administrator of that other school on this one.
    expect(refusal(await issueGrant(teacher, siblingProject))).toEqual(notHeld);
    expect((await issueGrant(secondAdmin)).status).toBe(403);
    expect((await revokeGrant(secondAdmin, id)).status).toBe(403);
    // A support session presents its impersonation token (INV-AUTHZ-351). The
    // guard chain answers its generic 401; the same bearer without the header
    // revokes below, so the header alone is what was refused.
    const impersonated = await request(server())
      .post(`/api/v1/university/research/${project}/grants/${id}/revoke`)
      .set('Authorization', bearer(teacher))
      .set('X-Impersonation-Token', randomUUID())
      .send({ intent_id: randomUUID() });
    expect(refusal(impersonated)).toEqual([
      401,
      'AUTH.SESSION.REQUIRED',
    ]);
    expect(grants.rows).toHaveLength(1);
    expect(grants.rows[0]).toMatchObject({ active: true });

    const revoked = await revokeGrant(teacher, id);
    expect({ status: revoked.status, body: revoked.body }).toMatchObject({
      status: 201,
    });
    expect(grants.rows[0]).toMatchObject({ active: false });
    expect(tables.user_roles.rows.filter((r) => r.user_id === teacher)).toEqual(
      [],
    );
    tables.user_roles.rows.splice(0);
  });

  it('refuses both routes once the inviter holds no grant, and writes no grant', async () => {
    const invitation = await issue(admin, SCHOOL_A, 'late@school.example');
    const own = tables.access_grants.rows.findIndex(
      (g) => g.principal_id === admin,
    );
    tables.access_grants.rows.splice(own, 1);
    const before = tables.access_grants.rows.length;

    const response = await setup(invitation.token, 'late@school.example');

    expect({ status: response.status, body: response.body }).toMatchObject(
      REFUSED,
    );
    const late = accounts.find((a) => a.email === 'late@school.example')!.id;
    const signedIn = await accept(late, invitation.token);
    expect({ status: signedIn.status, body: signedIn.body }).toMatchObject(
      REFUSED,
    );
    expect(tables.access_grants.rows).toHaveLength(before);
  });
});
