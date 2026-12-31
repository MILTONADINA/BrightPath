/**
 * Feature 30 FR-086 on the chain a browser walks: the real BFF intake, web
 * session store, step-up route and elevation guard over the replayed
 * migrations. Only the identity provider is stubbed. The web session id and the
 * provider session id differ, as they do in the product.
 */
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  ExecutionContext,
  Global,
  INestApplication,
  Logger,
  Module,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  loadBffConfig,
  resolveBffKeyVersions,
} from '../auth/bff-config.helper';
import { BFF_COOKIE } from '../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BffSessionStore } from '../auth/bff-session.store';
import { createBffWebSessionRuntime } from '../auth/bff-web-session.runtime';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { SupabaseStrategy } from '../auth/supabase.strategy';
import { DisabledWebCeremonyProvider } from '../auth/web-ceremonies/ceremony-provider.port';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import {
  createWebCeremoniesRuntime,
  WEB_CEREMONIES_RUNTIME,
} from '../auth/web-ceremonies/web-ceremonies.runtime';
import { PrismaService } from '../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SchoolCapabilityGrantsModule } from './school-capability-grants.module';

jest.setTimeout(180_000);

const DAY = 86_400_000;
const ORIGIN = 'https://portal.example.test';
const key = (byte: number) => Buffer.alloc(32, byte).toString('base64url');
const ENV = {
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: ORIGIN,
  BFF_SESSION_ACTIVE_KEY_ID: 'v1',
  BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: key(1),
  BFF_ENCRYPTION_KEY_V1: key(2),
  BFF_IDLE_TIMEOUT_SECONDS: '1800',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
  SUPABASE_URL: 'https://provider.example.test',
  SUPABASE_ANON_KEY: 'unit-test-placeholder',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '259200',
  BFF_SETUP_LINK_SECONDS: '86400',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '5',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let sessions: BffSessionStore;
let csrf: (handle: string) => string;

/** What the identity provider answers for each access token it issued. */
const issued = new Map<
  string,
  { userId: string; tenantId: string; sessionId: string }
>();
type Principal = Awaited<
  ReturnType<SupabaseStrategy['validateProviderAccessToken']>
>;
const principalOf = (token: string): Promise<Principal> => {
  const known = issued.get(token);
  if (!known) return Promise.reject(new Error('unknown token'));
  return Promise.resolve({
    sub: known.userId,
    userId: known.userId,
    email: `${known.userId}@fixture.example`,
    role: 'authenticated',
    tenant_id: known.tenantId,
    tenant_lifecycle: undefined,
    mustChangePassword: false,
    sessionId: known.sessionId,
    iat: undefined,
    exp: undefined,
    amr: [],
    appMetadata: {},
    userMetadata: {},
    actorSub: undefined,
    impersonationSessionId: undefined,
  });
};

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const root = resolve(__dirname, '../../..');
  process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    root,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  prisma = db.prisma;
  const strategy: Parameters<typeof createBffWebSessionRuntime>[3] = {
    validateProviderAccessToken: principalOf,
    applyBrowserSupportElevation: (principal) => Promise.resolve(principal),
  };
  const config = loadBffConfig(ENV);
  const bff = createBffWebSessionRuntime(config, ENV, prisma, strategy);
  if (!bff || !config.keys) throw new Error('BFF runtime not built');
  const crypto = new BffSessionCrypto(
    config.keys.activeKeyId,
    resolveBffKeyVersions(config, ENV),
  );
  sessions = new BffSessionStore(prisma, crypto);
  csrf = (handle) => bff.policy.csrfToken(handle);
  const runtime = createWebCeremoniesRuntime(
    ENV,
    bff,
    prisma,
    // The identity provider: it confirms the password and the code.
    Object.assign(new DisabledWebCeremonyProvider(), {
      verifyPassword: () => Promise.resolve(true),
      verifyTotp: () => Promise.resolve(true),
    }),
  );
  if (!runtime) throw new Error('ceremonies runtime not built');

  @Global()
  @Module({
    providers: [{ provide: WEB_CEREMONIES_RUNTIME, useValue: runtime }],
    exports: [WEB_CEREMONIES_RUNTIME],
  })
  class Ceremonies {}

  const module = await Test.createTestingModule({
    imports: [Ceremonies, SchoolCapabilityGrantsModule],
    controllers: [ElevationCeremonyController],
    providers: [
      {
        provide: APP_GUARD,
        useValue: new BffRequestIntakeGuard(bff.policy, bff.authenticator),
      },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    // Stands for the provider's check: the BFF intake has already placed a
    // browser principal; a native caller is named by its bearer token.
    .overrideGuard(SupabaseGuard)
    .useValue({
      async canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest<{
          user?: object;
          headers: Record<string, string | undefined>;
        }>();
        req.user ??= await principalOf(
          String(req.headers.authorization).replace('Bearer ', ''),
        );
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});
afterAll(async () => {
  await app?.close();
  await db?.stop();
  jest.restoreAllMocks();
});

async function person(tenantId: string): Promise<string> {
  const id = randomUUID();
  const email = `${id}@fixture.example`;
  await prisma.$executeRaw`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${id}::uuid, ${email}, now())`;
  await prisma.profiles.create({
    data: {
      id,
      tenant_id: tenantId,
      email,
      full_name: 'Fixture Person',
      status: 'active',
    },
  });
  await prisma.public_users.create({
    data: {
      id,
      tenant_id: tenantId,
      email,
      first_name: 'Fixture',
      last_name: 'Person',
    },
  });
  return id;
}

/** A role held by an access_grants row, never a role label row. */
async function roleGrant(
  tenantId: string,
  organizationId: string,
  principalId: string,
  role: string,
): Promise<void> {
  const digest = createHash('sha256')
    .update(`${principalId}:${organizationId}:${role}`)
    .digest('hex');
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: organizationId,
      principal_id: principalId,
      role,
      operations: ['fixture.role'],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      effective_from: new Date(Date.now() - DAY),
      status: 'ACTIVE',
      version: 1,
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: digest,
      grant_key: digest,
    },
  });
}

/** One tenant, two leaf schools, an administrator of A with a second factor. */
async function world() {
  const tenantId = randomUUID();
  await prisma.tenants.create({
    data: {
      id: tenantId,
      name: 'Fixture Group',
      type: 'group',
      slug: `t-${tenantId}`,
      status: 'active',
      country_code: 'KE',
    },
  });
  const school = () =>
    prisma.$transaction(async (tx) => {
      const organization = await tx.organizations.create({
        data: {
          tenant_id: tenantId,
          name: 'Leaf',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: tenantId,
          organization_id: organization.id,
          name: 'Leaf',
          type: 'secondary',
        },
      });
      return organization.id;
    });
  const a = await school();
  const b = await school();
  const admin = await person(tenantId);
  await roleGrant(tenantId, a, admin, 'school_administrator');
  await roleGrant(tenantId, b, admin, 'school_administrator');
  const staff = await person(tenantId);
  await roleGrant(tenantId, a, staff, 'teacher');
  await roleGrant(tenantId, b, staff, 'teacher');
  const factor = await prisma.mfa_factor_bindings.create({
    data: {
      user_id: admin,
      provider_factor_id: randomUUID(),
      status: 'ACTIVE',
      factor_version: 1,
      enrolment_session_id: randomUUID(),
      enrolment_generation: 0,
      enrolment_handle_digest: 'd',
      pending_expires_at: new Date(Date.now() + 600_000),
      activated_at: new Date(),
    },
    select: { id: true },
  });
  return { tenantId, a, b, admin, staff, factorRef: factor.id };
}
type World = Awaited<ReturnType<typeof world>>;

/** A browser sign-in: a web session whose id is not the provider's. */
async function browser(w: World) {
  const token = randomUUID();
  const providerSessionId = randomUUID();
  issued.set(token, {
    userId: w.admin,
    tenantId: w.tenantId,
    sessionId: providerSessionId,
  });
  const attempt = await sessions.beginLogin(
    w.admin,
    new Date(Date.now() + 60_000),
  );
  const { handle, binding } = await sessions.create(
    attempt,
    { userId: w.admin, scope: 'tenant', tenantId: w.tenantId },
    { accessToken: token, refreshToken: randomUUID() },
    new Date(Date.now() + 1_000_000),
    new Date(Date.now() + 10_000_000),
  );
  expect(binding.sessionId).not.toBe(providerSessionId);
  return { handle, token, webSessionId: binding.sessionId };
}

const post = (handle: string, path: string, body: object) =>
  request(app.getHttpServer())
    .post(path)
    .set('Cookie', `${BFF_COOKIE}=${handle}`)
    .set('Origin', ORIGIN)
    .set('Sec-Fetch-Site', 'same-origin')
    .set('Sec-Fetch-Mode', 'cors')
    .set('Sec-Fetch-Dest', 'empty')
    .set('X-BP-CSRF', csrf(handle))
    .set('Idempotency-Key', randomUUID())
    .send(body);

/** The real step-up route: password and code, for the role-grant purpose. */
const stepUp = (w: World, handle: string) =>
  post(handle, '/auth/web-session/elevate', {
    purpose: 'ROLE_GRANT',
    password: 'correct horse battery staple',
    factor_ref: w.factorRef,
    code: '123456',
  }).expect(200);

const issueBody = (w: World) => ({
  intent_id: randomUUID(),
  capability: 'department.read',
  person_id: w.staff,
  effective_to: new Date(Date.now() + 30 * DAY).toISOString(),
  reason: 'Appointed by the head of school',
});
const issuePath = (school: string) => `/access/schools/${school}/capabilities`;
const issue = (w: World, handle: string, school = w.a) =>
  post(handle, issuePath(school), issueBody(w));
const withdrawal = (school: string, id: string) =>
  `${issuePath(school)}/${id}/withdrawals`;
const withdraw = (w: World, handle: string, id: string) =>
  post(handle, withdrawal(w.a, id), {
    intent_id: randomUUID(),
    reason: 'Duties changed',
  });
const named = (w: World) =>
  prisma.access_grants.count({
    where: { tenant_id: w.tenantId, principal_id: w.staff, role: null },
  });
const status = (response: { status: number; body: { code?: string } }) => [
  response.status,
  response.body.code,
];

describe('FR-086 the step-up of a browser session admits its own writes', () => {
  it('steps up through the real route, then issues and withdraws', async () => {
    const w = await world();
    const { handle } = await browser(w);
    await stepUp(w, handle);
    const made = await issue(w, handle);
    expect(status(made)).toEqual([201, undefined]);
    const taken = await withdraw(w, handle, made.body.id);
    expect(status(taken)).toEqual([201, undefined]);
    await expect(
      prisma.access_grant_revocations.count({
        where: { tenant_id: w.tenantId },
      }),
    ).resolves.toBe(1);
  });

  it('serves one school per step-up', async () => {
    const w = await world();
    const { handle } = await browser(w);
    await stepUp(w, handle);
    await issue(w, handle).expect(201);
    expect(status(await issue(w, handle, w.b))).toEqual([
      403,
      'CAPABILITY_GRANT_STEP_UP_SCHOOL',
    ]);
  });

  it('refuses without a step-up', async () => {
    const w = await world();
    const { handle } = await browser(w);
    expect(status(await issue(w, handle))).toEqual([
      403,
      'AUTH.ELEVATION.REQUIRED',
    ]);
    await expect(named(w)).resolves.toBe(0);
  });

  it('refuses a step-up made in another session of the same person', async () => {
    const w = await world();
    const first = await browser(w);
    await stepUp(w, first.handle);
    const second = await browser(w);
    expect(status(await issue(w, second.handle))).toEqual([
      403,
      'AUTH.ELEVATION.REQUIRED',
    ]);
    await expect(named(w)).resolves.toBe(0);
  });

  it('refuses an expired step-up', async () => {
    const w = await world();
    const { handle, webSessionId } = await browser(w);
    await stepUp(w, handle);
    await prisma.session_elevations.updateMany({
      where: { tenant_id: w.tenantId, session_id: webSessionId },
      data: {
        granted_at: new Date(Date.now() - 3_600_000),
        expires_at: new Date(Date.now() - 2_700_000),
      },
    });
    expect(status(await issue(w, handle))).toEqual([
      403,
      'AUTH.ELEVATION.REQUIRED',
    ]);
    await expect(named(w)).resolves.toBe(0);
  });

  // No native ceremony writes a step-up, and a re-authentication proof is a
  // password alone, so a native caller cannot make these writes (FR-086).
  it('refuses a native session, with a fresh re-authentication proof too', async () => {
    const w = await world();
    const { token } = await browser(w);
    const providerSessionId = String(issued.get(token)?.sessionId);
    await prisma.session_reauth_proofs.create({
      data: {
        tenant_id: w.tenantId,
        user_id: w.admin,
        session_id: providerSessionId,
        authenticated_at: new Date(),
        method: 'password',
      },
    });
    const response = await request(app.getHttpServer())
      .post(issuePath(w.a))
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', randomUUID())
      .send(issueBody(w));
    expect(status(response)).toEqual([
      403,
      'CAPABILITY_GRANT_SECOND_FACTOR_REQUIRED',
    ]);
    await expect(named(w)).resolves.toBe(0);
  });
});
