/**
 * b1229 / roadmap P1 item 2: invitation ACCEPTANCE over the real routes and
 * the whole AppModule guard chain, for people who hold `access_grants` rows
 * only (US-21.3, BP-INVITATION-ACCEPT-001 / BP-INVITATION-ACCEPT-AC-001,
 * OWNER-INVITE-001, OWNER-GRANT-001):
 *
 *   POST /api/v1/auth/web-session/setup/complete   (new invitee)
 *   POST /api/v1/identity/invitations/accept       (invitee who has an account)
 *
 * Real: AppModule, every global and route guard other than SupabaseGuard, the
 * DTO pipe, the web-ceremony runtime, the invitation and grant helpers, and the
 * staging admission resolution (over a throwaway signed manifest).
 * Doubled: SupabaseGuard (supplies the session), the identity provider's admin
 * HTTP call, and the database (one predicate-evaluating in-memory store).
 *
 * No grant or role is seeded for a school person. The platform operator grant
 * is the deployment's starting row; the first administrator is invited by the
 * product helper the operator route calls and every later invitation is issued
 * over POST /api/v1/identity/invitations. Also seeded, none of them authority:
 * the tenant, its billing row, its schools, and the issuing administrator's
 * second factor and re-authentication proof (session state).
 */
import 'reflect-metadata';
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { sign as signJwt } from 'jsonwebtoken';
import request from 'supertest';
import { mkdtempSync } from '../../test/temp-root';
import { configureApp } from '../app-setup';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  grantStoreFake,
  matches,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  seedOperator,
  table,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import { SupabaseGuard } from '../auth/supabase.guard';
import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalJson } from '../release-authority/staging-boot-policy.loader';
import { SearchService } from '../search/search.service';
import { issuePlatformAdministratorInvitation } from './platform-administrator-invitation.helper';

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
const PASSWORD = 'Correct-Horse-9x-b1229';
const ADMIN_EMAIL = 'first.admin@school.example';
const TEACHER_EMAIL = 'teacher@school.example';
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
  seedOperator(base);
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
  const raw = async (query: unknown, ...rest: unknown[]) => {
    const sql = query as { sql?: string; values?: unknown[] };
    const text = sql.sql ?? (query as string[]).join(' ');
    const values = sql.values ?? rest;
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
  let root: string;
  const sessions = new Map<string, string>();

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
    const payload = {
      schema: 'bp.profile-manifest.v1',
      profile_id: 'b1229-profile',
      environment_id: 'b1229-local',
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
      EVENT_FEED_CURSOR_SECRET: 'b1229-test-cursor-secret-32-characters',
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
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(store)
      .overrideProvider(SearchService)
      .useValue({})
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
          const bearer = req.headers.authorization?.replace('Bearer ', '');
          const subject = bearer ? sessions.get(bearer) : undefined;
          // Public routes carry no bearer and establish no principal.
          if (subject) {
            const profile = tables.profiles.rows.find((p) => p.id === subject);
            req.user = {
              sub: subject,
              tenant_id: (profile?.tenant_id ?? undefined) as string,
              email: profile?.email as string,
              sessionId: `session-${subject}`,
            };
          }
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ rawBody: true, logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    jest.restoreAllMocks();
    for (const key of Object.keys(process.env))
      if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
    resetPurposeKeysForTest();
    if (root) rmSync(root, { recursive: true, force: true });
  });

  const server = () => app.getHttpServer() as Parameters<typeof request>[0];

  function bearer(subject: string): string {
    const token = signJwt(
      {
        sub: subject,
        role: 'authenticated',
        aud: 'authenticated',
        iss: `${PROVIDER}/auth/v1`,
        session_id: `session-${subject}`,
      },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '10m' },
    );
    sessions.set(token, subject);
    return `Bearer ${token}`;
  }

  const setup = (token: string, email: string) =>
    request(server())
      .post('/api/v1/auth/web-session/setup/complete')
      .set({
        Origin: PORTAL,
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Dest': 'empty',
      })
      .send({
        token,
        contact_email: email,
        new_password: PASSWORD,
        intent_id: randomUUID(),
      });

  const accept = (subject: string, token: string) =>
    request(server())
      .post('/api/v1/identity/invitations/accept')
      .set('Authorization', bearer(subject))
      .send({ token, intent_id: randomUUID() });

  const grantsOf = (subject: string) =>
    tables.access_grants.rows.filter((g) => g.principal_id === subject);

  /** Issue over the product route as a grant-only school administrator. */
  async function issue(admin: string, school: string, email: string) {
    const response = await request(server())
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
    const { data } = response.body as {
      data: { id: string; setup_link: string };
    };
    const fragment = new URL(data.setup_link).hash.slice(1);
    return { id: data.id, token: new URLSearchParams(fragment).get('t')! };
  }

  async function firstAdministrator(school: string, email: string) {
    const tokens: string[] = [];
    await issuePlatformAdministratorInvitation(
      {
        prisma: asPrisma(store),
        ports: {
          ...roleGrantInvitationPorts(asPrisma(store)),
          deliver: (a) => {
            tokens.push(a.token);
            return Promise.resolve('sent' as const);
          },
        },
      },
      { principalId: OPERATOR, impersonated: false, aal2: true },
      TENANT_A,
      {
        intent_id: randomUUID(),
        leaf_school_id: school,
        contact_email: email,
      },
    );
    await setup(tokens[0], email).expect(200);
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
    const secondAdmin = await firstAdministrator(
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
    const before = tables.access_grants.rows.length;

    const response = await accept(teacher, invitation.token);

    expect({ status: response.status, body: response.body }).toMatchObject(
      REFUSED,
    );
    expect(tables.access_grants.rows).toHaveLength(before);
    expect(
      tables.identity_invitations.rows.find((r) => r.id === invitation.id),
    ).toMatchObject({ state: 'pending' });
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
