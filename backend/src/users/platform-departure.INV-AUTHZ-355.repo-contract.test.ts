/**
 * INV-AUTHZ-355: losing a tenant never creates platform authority. The real
 * AppModule, guards and services over the replayed migration chain (PGlite),
 * so the profile binding triggers and the revocation trigger run. Nothing
 * about authorization is stood in; callers present a test-signed token.
 */
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../app-setup';
import {
  LocalOperatorProfileRefused,
  writeLocalOperatorProfile,
} from '../auth/role-grants/local-operator-profile.helper';
import { endInertPlatformGrants } from '../auth/role-grants/platform-grant-ending.helper';
import { ensureInvitationSetupProfile } from '../auth/web-ceremonies/invitation-setup.helper';
import { canonicalErasureSurvivor } from '../gdpr/gdpr-canonical-membership.helper';
import { signUpSchool } from '../common/testing/whole-chain-school.spec-helper';
import { rightsCaseDedupeKey } from '../privacy-rights/rights-case-policy.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';

jest.setTimeout(300_000);

const SUPABASE_URL = 'https://provider.departure.invalid';
const SECRET = randomBytes(32).toString('hex');

type Person = { id: string; session: string; factor: string; email: string };
const person = (name: string): Person => ({
  id: randomUUID(),
  session: randomUUID(),
  factor: randomUUID(),
  email: `${name}@departure.invalid`,
});

describe('INV-AUTHZ-355 departure from a tenant creates no platform authority', () => {
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let prisma: PrismaService;
  const saved = { ...process.env };
  const realFetch = global.fetch;
  let admin: Person;
  let TENANT: string;
  let SCHOOL: string;
  /** A tenant-less operator who never had a tenant; keeps the floor. */
  const operator = person('operator');

  const sql = (text: string, ...values: unknown[]) =>
    prisma.$executeRawUnsafe(text, ...values);
  const rows = <T>(text: string, ...values: unknown[]) =>
    prisma.$queryRawUnsafe<T[]>(text, ...values);

  /** A live second factor and the session it was proven in. */
  async function secondFactor(p: Person) {
    await sql(
      `INSERT INTO auth.mfa_factors (id, user_id, factor_type, status) VALUES ('${p.factor}', '${p.id}', 'totp', 'verified')`,
    );
    await sql(
      `INSERT INTO public.bff_session_principals (user_id, epoch) VALUES ('${p.id}', 0) ON CONFLICT DO NOTHING`,
    );
    await sql(
      `INSERT INTO public.auth_mfa_elevations (subject_user_id, provider_session_id, factor_id, principal_epoch)
       VALUES ('${p.id}', '${p.session}', '${p.factor}', 0)`,
    );
  }

  /** A fresh sign-in with its second factor, as after ended sessions. */
  async function signInAgain(p: Person): Promise<Person> {
    // Ended sessions cut off by whole seconds: sign in a second later.
    await new Promise((done) => setTimeout(done, 1100));
    const fresh = { ...p, session: randomUUID() };
    await sql(
      `UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp()
        WHERE subject_user_id = '${p.id}' AND revoked_at IS NULL`,
    );
    await sql(
      `INSERT INTO public.auth_mfa_elevations (subject_user_id, provider_session_id, factor_id, principal_epoch)
       SELECT '${p.id}', '${fresh.session}', '${p.factor}', epoch
         FROM public.bff_session_principals WHERE user_id = '${p.id}'`,
    );
    return fresh;
  }

  async function identity(p: Person, tenant: string | null) {
    await sql(
      `INSERT INTO auth.users (id, email, email_confirmed_at) VALUES ('${p.id}', '${p.email}', now())`,
    );
    await sql(
      `INSERT INTO public.profiles (id, tenant_id, email, status) VALUES ('${p.id}', ${tenant ? `'${tenant}'` : 'NULL'}, '${p.email}', 'active')`,
    );
    await prisma.public_users.create({
      data: {
        id: p.id,
        tenant_id: tenant,
        email: p.email,
        first_name: 'Departure',
        last_name: 'Fixture',
      },
    });
    await secondFactor(p);
  }

  const role = (p: Person, tenant: string | null, name: string) =>
    prisma.user_roles.create({
      data: {
        user_id: p.id,
        tenant_id: tenant,
        organization_id: tenant ? SCHOOL : null,
        role: name as never,
      },
    });

  const platformGrant = (p: Person) =>
    prisma.access_grants.create({
      data: {
        tenant_id: null,
        scope_kind: 'PLATFORM',
        organization_id: null,
        principal_id: p.id,
        role: 'platform_operator',
        operations: ['BP-GRANT-ISSUE-001'],
        purposes: [],
        forbidden_purposes: [],
        delegable: false,
        mfa_condition: 'REQUIRED',
        effective_from: new Date(Date.now() - 3_600_000),
        status: 'ACTIVE',
        version: 1,
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: randomBytes(32).toString('hex'),
        grant_key: randomBytes(32).toString('hex'),
      },
    });

  /** A member of the school who also holds a (inert) platform grant. */
  async function holder(name: string, keptByTenantlessRow: boolean) {
    const p = person(name);
    await identity(p, TENANT);
    await role(p, TENANT, 'teacher');
    // A second row with no tenant keeps the identity from being disabled.
    if (keptByTenantlessRow) await role(p, null, 'platform_admin');
    await platformGrant(p);
    return p;
  }

  async function send(
    caller: Person,
    method: 'get' | 'post' | 'delete',
    path: string,
    body?: object,
  ) {
    const seconds = Math.floor(Date.now() / 1000);
    // HS256 by hand: only the production verifier may import a JWT library.
    const encode = (part: object) =>
      Buffer.from(JSON.stringify(part)).toString('base64url');
    const signingInput = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
      sub: caller.id,
      role: 'authenticated',
      email: caller.email,
      session_id: caller.session,
      aal: 'aal2',
      iat: seconds,
      exp: seconds + 600,
      aud: 'authenticated',
      iss: `${SUPABASE_URL}/auth/v1`,
      amr: [{ method: 'password', timestamp: seconds }],
    })}`;
    const token = `${signingInput}.${createHmac('sha256', SECRET).update(signingInput).digest('base64url')}`;
    let pending = request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', randomUUID());
    if (body) pending = pending.send(body);
    return pending;
  }

  /**
   * An operator-only read with no step-up. An operator reaches the service,
   * which knows no such journey (404); anyone else is refused before it.
   */
  const operatorRead = async (p: Person) =>
    (await send(p, 'get', '/api/v1/ops/signals/attendance')).status;
  const ADMITTED = 404;
  const revocations = async (p: Person) =>
    (
      await rows<{ reason: string }>(
        `SELECT r.reason FROM public.platform_grant_revocations r
           JOIN public.access_grants g ON g.id = r.grant_id
          WHERE g.principal_id = '${p.id}'`,
      )
    ).map((r) => r.reason);
  const profileOf = async (p: Person) =>
    (
      await rows<{ tenant_id: string | null; status: string }>(
        `SELECT tenant_id, status FROM public.profiles WHERE id = '${p.id}'`,
      )
    )[0];

  const remove = (p: Person) => send(admin, 'delete', `/api/v1/users/${p.id}`);

  async function erase(p: Person) {
    const caseId = randomUUID();
    await sql(`SET session_replication_role = replica`);
    await sql(
      `INSERT INTO public.rights_cases (id, tenant_id, organization_id, case_type, status, decision,
          requester_authority, intake_channel, dedupe_key, subject_digest, subject_ref, version, intent_id, recorded_by)
       VALUES ('${caseId}', '${TENANT}', '${SCHOOL}', 'ERASURE', 'FULFILLING', 'GRANTED', 'SUBJECT', 'SCHOOL_OFFICE',
          '${rightsCaseDedupeKey(TENANT, p.id, 'ERASURE')}', '${'a'.repeat(64)}', '${p.id}', 3, '${randomUUID()}', '${admin.id}')`,
    );
    await sql(`SET session_replication_role = origin`);
    return send(admin, 'post', '/api/v1/gdpr/data-erasure', {
      userId: p.id,
      reason: 'left the school',
      caseId,
    });
  }

  beforeAll(async () => {
    const repository = resolve(__dirname, '../../..');
    process.env.MIGRATIONS_DIR = resolve(repository, 'supabase/migrations');
    process.env.PGLITE_REPLAY_MODULE = resolve(
      repository,
      'scripts/lib/pglite-whole-chain-replay.mjs',
    );
    db = await startReleaseAuthorityDb('boot-sign-in');
    Object.assign(process.env, {
      EVENT_FEED_CURSOR_SECRET: randomBytes(32).toString('hex'),
      ENCRYPTION_KEY: randomBytes(32).toString('hex'),
      FRONTEND_URL: 'https://portal.departure.invalid',
      SUPABASE_URL,
      SUPABASE_JWT_SECRET: SECRET,
      AUTH_JWKS_VALIDATION: 'dual',
      SUPABASE_SERVICE_ROLE_KEY: 'test-placeholder',
      SUPABASE_ANON_KEY: 'test-placeholder',
    });
    // No outbound call leaves; the absent local search engine answers "done".
    global.fetch = ((input: unknown) =>
      String(input).startsWith('http://localhost:7700/')
        ? Promise.resolve(
            new Response(
              JSON.stringify({ taskUid: 1, status: 'succeeded', results: [] }),
              { headers: { 'content-type': 'application/json' } },
            ),
          )
        : Promise.reject(new Error('no network in tests'))) as typeof fetch;

    const forRoot = ConfigModule.forRoot.bind(ConfigModule);
    const ignored = jest
      .spyOn(ConfigModule, 'forRoot')
      .mockImplementation((options) =>
        forRoot({ ...options, ignoreEnvFile: true, isGlobal: true }),
      );
    const { AppModule } =
      jest.requireActual<typeof import('../app.module')>('../app.module');
    ignored.mockRestore();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // PGlite serves one client at a time: every module shares this one.
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
      .overrideProvider(ThrottlerStorage)
      .useValue({
        increment: () =>
          Promise.resolve({
            totalHits: 1,
            timeToExpire: 60,
            isBlocked: false,
            timeToBlockExpire: 0,
          }),
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
    prisma = db.prisma;

    // The stub's auth.users lacks columns the self read selects.
    await sql(
      `ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS instance_id uuid, ADD COLUMN IF NOT EXISTS invited_at timestamptz, ADD COLUMN IF NOT EXISTS confirmation_token text, ADD COLUMN IF NOT EXISTS confirmation_sent_at timestamptz, ADD COLUMN IF NOT EXISTS recovery_token text, ADD COLUMN IF NOT EXISTS recovery_sent_at timestamptz, ADD COLUMN IF NOT EXISTS email_change_token_new text, ADD COLUMN IF NOT EXISTS email_change text, ADD COLUMN IF NOT EXISTS email_change_sent_at timestamptz, ADD COLUMN IF NOT EXISTS is_super_admin boolean, ADD COLUMN IF NOT EXISTS phone_confirmed_at timestamptz, ADD COLUMN IF NOT EXISTS phone_change text, ADD COLUMN IF NOT EXISTS phone_change_token text, ADD COLUMN IF NOT EXISTS phone_change_sent_at timestamptz, ADD COLUMN IF NOT EXISTS confirmed_at timestamptz, ADD COLUMN IF NOT EXISTS email_change_token_current text, ADD COLUMN IF NOT EXISTS email_change_confirm_status int, ADD COLUMN IF NOT EXISTS reauthentication_token text, ADD COLUMN IF NOT EXISTS reauthentication_sent_at timestamptz`,
    );
    // The provider table the global identity disable clears.
    await sql(
      'CREATE TABLE IF NOT EXISTS auth.sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid)',
    );
    const made = await signUpSchool(prisma);
    TENANT = made.tenant;
    SCHOOL = made.school;
    admin = {
      ...person('admin'),
      id: made.person,
      email: `${made.person}@fixture.example`,
    };
    await secondFactor(admin);
    await prisma.tenant_subscription.upsert({
      where: { tenant_id: TENANT },
      update: {},
      create: {
        tenant_id: TENANT,
        status: 'active',
        current_period_end: new Date(Date.now() + 30 * 86_400_000),
      },
    });
    await sql(
      `INSERT INTO public.session_reauth_proofs (tenant_id, user_id, session_id, method, authenticated_at)
       VALUES ('${TENANT}', '${admin.id}', '${admin.session}', 'password', now())`,
    );
    await identity(operator, null);
    await platformGrant(operator);
  });

  afterAll(async () => {
    global.fetch = realFetch;
    process.env = { ...saved };
    await app?.close();
    await db?.stop();
  });

  it('control: a tenant-less operator who never had a tenant has authority', async () => {
    expect(await operatorRead(operator)).toBe(ADMITTED);
  });

  describe.each([
    ['removal from the school', remove, 'user_removal', 200],
    ['erasure by the school', erase, 'gdpr_erasure', 201],
  ])('%s', (_name, depart, reason, removalStatus) => {
    it.each([
      ['with nothing else to keep the account', false],
      ['with another row that keeps the account', true],
    ])(
      'ends the inert grant %s; no probe passes afterwards',
      async (_case, kept) => {
        const p = await holder(`${reason}-${String(kept)}`, kept);
        expect(await operatorRead(p)).toBe(403);

        const res = await depart(p);
        expect(res.status).toBe(removalStatus);
        const back = await signInAgain(p);

        // The authority first: this is what the revoked row is for.
        // A kept account is refused as a non-operator (403); a disabled one is
        // signed out (401).
        const refused = kept ? 403 : 401;
        expect(await operatorRead(back)).toBe(refused);
        expect(await revocations(p)).toEqual([reason]);
        const profile = await profileOf(p);
        expect(profile.tenant_id).toBeNull();
        expect(profile.status === 'active').toBe(kept);
        // A kept account is refused as a non-operator (403); a disabled one
        // no longer signs in (401).
        // F1 and F3 need a school session; F2 needs one for its Bearer step-up.
        const f1 = await send(back, 'post', '/api/v1/access/role-grants', {
          intent_id: randomUUID(),
          principal_id: admin.id,
          role: 'school_administrator',
          organization_id: SCHOOL,
          tenant_id: TENANT,
        });
        const f2 = await send(
          p,
          'post',
          '/api/v1/access/role-grants/platform',
          {
            intent_id: randomUUID(),
            principal_id: admin.id,
            reason: 'x',
          },
        );
        const f3 = await send(back, 'get', '/api/v1/access/role-grants');
        const f4 = await send(
          p,
          'post',
          `/api/v1/identity/users/${admin.id}/recovery-link`,
          { intent_id: randomUUID() },
        );
        // F1 has no tenant to step up in; F2 and F4 stop at the second factor
        // for a route this account can no longer use; F3 has no tenant.
        const answer = (r: {
          status: number;
          body: { error?: { code?: string }; code?: string };
        }) => `${r.status} ${r.body.error?.code ?? r.body.code}`;
        expect([f1, f2, f3, f4].map(answer)).toEqual([
          '401 AUTH.SESSION.REQUIRED',
          '403 MFA_REQUIRED',
          kept ? '403 ACCESS.AUTHORITY.DENIED' : '401 AUTH.SESSION.REQUIRED',
          '403 MFA_REQUIRED',
        ]);
      },
    );
  });

  it('keeps the grant of a never-tenant operator a school tries to remove', async () => {
    const p = person('contractor');
    await identity(p, null);
    await role(p, TENANT, 'teacher');
    await platformGrant(p);

    // The route only reaches the school's own profiles, so this is refused.
    expect((await remove(p)).status).toBe(404);
    expect(await revocations(p)).toEqual([]);
    expect((await profileOf(p)).status).toBe('active');
    expect(await operatorRead(p)).toBe(ADMITTED);
  });

  it('ends nothing for an account that never had a tenant', async () => {
    await prisma.$transaction((tx) =>
      endInertPlatformGrants(tx, {
        userId: operator.id,
        actorId: admin.id,
        reason: 'user_removal',
      }),
    );
    expect(await revocations(operator)).toEqual([]);
    expect(await operatorRead(operator)).toBe(ADMITTED);
  });

  it('counts no platform row as a membership of a school account', async () => {
    const p = await holder('counted', false);
    const survivor = (userId: string) =>
      prisma.$transaction((tx) => canonicalErasureSurvivor(tx, userId));
    expect(await survivor(p.id)).toBeNull();
    expect(await survivor(operator.id)).not.toBeNull();
  });

  it('makes no invitation setup profile for a profile-less grant holder', async () => {
    const p = await holder('lost-before-setup', false);
    await sql(`SET session_replication_role = replica`);
    await sql(`DELETE FROM public.profiles WHERE id = '${p.id}'`);
    await sql(`SET session_replication_role = origin`);
    await ensureInvitationSetupProfile(prisma, p.id, p.email);
    expect(await profileOf(p)).toBeUndefined();

    const ordinary = person('ordinary');
    await sql(
      `INSERT INTO auth.users (id, email) VALUES ('${ordinary.id}', '${ordinary.email}')`,
    );
    await ensureInvitationSetupProfile(prisma, ordinary.id, ordinary.email);
    expect((await profileOf(ordinary)).tenant_id).toBeNull();
  });

  it('gives no authority and no row to an account that lost its profile', async () => {
    const p = await holder('lost-profile', false);
    // A tenant deletion cascades its profiles; the auth account stays.
    await sql(`SET session_replication_role = replica`);
    await sql(`DELETE FROM public.profiles WHERE id = '${p.id}'`);
    await sql(`SET session_replication_role = origin`);

    const read = await send(p, 'get', '/api/v1/users/me/profile');
    expect(read.status).toBe(404);
    expect(await profileOf(p)).toBeUndefined();
    expect(await revocations(p)).toEqual([]);
    expect(await operatorRead(operator)).toBe(ADMITTED);
    expect(await operatorRead(p)).toBe(403);

    await ensureInvitationSetupProfile(prisma, p.id, p.email);
    await expect(writeLocalOperatorProfile(prisma, p.id)).rejects.toThrow(
      LocalOperatorProfileRefused,
    );
    expect(await profileOf(p)).toBeUndefined();
    expect(await operatorRead(p)).toBe(403);
  });

  it('writes the row of a first operator that no grant names', async () => {
    const p = person('first-operator');
    await sql(
      `INSERT INTO auth.users (id, email) VALUES ('${p.id}', '${p.email}')`,
    );
    await expect(writeLocalOperatorProfile(prisma, p.id)).resolves.toBe(true);
    expect(await profileOf(p)).toEqual({ tenant_id: null, status: 'active' });
  });

  it('lists every edge function that writes a profile row', () => {
    const functions = resolve(__dirname, '../../../supabase/functions');
    const write =
      /from\(\s*['"]profiles['"]\s*\)\s*\.\s*(insert|upsert)\b|INSERT\s+INTO\s+(public\.)?"?profiles\b/gi;
    const found = readdirSync(functions, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.ts$/.test(file) && !/test\.ts$/.test(file))
      .map((file) => [
        file,
        readFileSync(resolve(functions, file), 'utf8').match(write)?.length ??
          0,
      ])
      .filter(([, writes]) => writes !== 0);
    // Tenant: the caller's own, required of the caller's profile. The account is
    // the one this attempt made, so no earlier grant names it.
    expect(found).toEqual([['bulk-create-users/index.ts', 1]]);
  });

  it('lets no product role run a SQL function that writes a profile row', async () => {
    const writers = await rows<{ name: string; open: boolean }>(
      `SELECT p.proname::text AS name,
              (has_function_privilege('anon', p.oid, 'EXECUTE')
               OR has_function_privilege('authenticated', p.oid, 'EXECUTE')) AS open
         FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.prosrc ~* 'insert\\s+into\\s+(public\\.)?profiles'
        ORDER BY 1`,
    );
    expect(writers).toEqual([
      { name: 'create_profile_for_signup', open: false },
      { name: 'initialize_tenant_for_group_signup', open: false },
      { name: 'initialize_tenant_for_signup', open: false },
    ]);
  });
});
