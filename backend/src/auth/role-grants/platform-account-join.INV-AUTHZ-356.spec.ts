import { createHmac } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { IdentityInvitationsController } from '../../identity/identity-invitations.controller';
import { IdentityInvitationsService } from '../../identity/identity-invitations.service';
import { digestInvitationContact } from '../../identity/identity-invitation-token.helper';
import { INVITATION_POLICY_PORTS } from '../../identity/identity-invitation.ports';
import {
  GLOBAL_CRITERIA,
  immutableSet,
} from '../../identity/identity-requirement-gate';
import { RelationshipReleaseGate } from '../../identity/learner-relationships-release.guard';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../../release-authority/staging-boot-policy.loader';
import { OrganizationController } from '../../organization/organization.controller';
import { OrganizationInitService } from '../../organization/organization-init.service';
import { OrganizationMetricsService } from '../../organization/organization-metrics.service';
import { OrganizationOnboardingReadService } from '../../organization/organization-onboarding-read.service';
import { OrganizationOnboardingService } from '../../organization/organization-onboarding.service';
import { OrganizationService } from '../../organization/organization.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RolesGuard } from '../roles.guard';
import { SupabaseStrategy } from '../supabase.strategy';
import { roleGrantInvitationPorts } from './role-grant-invitation.ports';
import { RoleGrantResolver } from './role-grant.resolver';
import {
  ADMIN,
  asRoot,
  grantStoreFake,
  matches,
  SCHOOL_A,
  seedGrant,
  seedOperator,
  table,
  TENANT_A,
} from './role-grants.spec-helper';

type Row = Record<string, unknown>;

/** Rows a staging release would name, with no cell left pending. */
const RELEASED = ['BP-INVITATION-ACCEPT-001', 'BP-GUARDIAN-LINK-001'];
const ALL_APPLY = Object.fromEntries(
  GLOBAL_CRITERIA.map((c) => [c, 'APPLIES']),
);

const SECRET = 'platform-account-join-test-secret';
const PROVIDER = 'https://join-test.supabase.co';
/** A tenant-less person with a live operator grant and no role row. */
const OPERATOR = '10000000-0000-4000-8000-000000000051';
/** A tenant-less person with no grant at all. */
const PERSON = '10000000-0000-4000-8000-000000000052';
const SESSION = '70000000-0000-4000-8000-000000000001';
const TOKEN = 'a'.repeat(64);
const INTENT = '55555555-5555-4555-8555-555555555555';
const REFUSAL =
  'This is a platform account. Use a separate account for a school.';
const emailOf = (sub: string) => `${sub}@example.test`;

const token = (sub: string) => {
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({
    sub,
    email: emailOf(sub),
    role: 'authenticated',
    aud: 'authenticated',
    iss: `${PROVIDER}/auth/v1`,
    session_id: SESSION,
    iat: now,
    exp: now + 300,
  })}`;
  return `${body}.${createHmac('sha256', SECRET).update(body).digest('base64url')}`;
};

const invitation = (subject: string, purpose: string): Row => ({
  id: 'inv-1',
  tenant_id: TENANT_A,
  organization_id: SCHOOL_A,
  state: 'pending',
  expires_at: new Date(Date.now() + 60_000),
  issued_by: ADMIN,
  intended_contact_digest: digestInvitationContact(emailOf(subject)),
  capability_ceiling_ref: 'ceiling:teacher',
  purpose,
  relationship_id: null,
  consumed_by_subject: null,
  version: 1,
});

function world() {
  const store = grantStoreFake();
  seedGrant(store, { effective_from: new Date('2020-01-01T00:00:00.000Z') });
  seedOperator(store, { principal_id: OPERATOR });
  for (const id of [OPERATOR, PERSON]) {
    const existing = store.profiles.rows.find((row) => row.id === id);
    const profile = {
      id,
      tenant_id: null,
      organization_id: null,
      school_id: null,
      status: 'active',
      archived_at: null,
      updated_at: null,
      must_change_password: false,
      email: emailOf(id),
      full_name: 'Ama Mensah',
      phone: null,
    };
    if (existing) Object.assign(existing, profile);
    else store.profiles.rows.push(profile);
  }
  const profiles = Object.assign(store.profiles, {
    updateMany: jest.fn((a: { where: Row; data: Row }) => {
      const hit = store.profiles.rows.filter((r) => matches(r, a.where));
      for (const r of hit) Object.assign(r, a.data);
      return Promise.resolve({ count: hit.length });
    }),
    upsert: jest.fn(() => Promise.resolve({})),
  });
  const publicUsers = Object.assign(store.public_users, {
    createMany: jest.fn(() => Promise.resolve({ count: 1 })),
  });
  const found = jest.fn<Promise<Row | null>, [unknown]>();
  const consume = jest.fn(() => Promise.resolve({ count: 1 }));
  const signUp = jest.fn(() => [
    { tenant_id: 'tenant-new', organization_id: 'org-new' },
  ]);
  // The root organization the sign-up function creates in the real database.
  store.organizations.rows.push({
    id: 'org-new',
    tenant_id: 'tenant-new',
    parent_organization_id: null,
    type: 'school',
    is_active: true,
  });
  let caller = PERSON;
  // What another transaction commits while this one waits for its row lock.
  const race: { commit?: () => Promise<void> } = {};
  const authUsers = new Set([OPERATOR, PERSON]);
  const locks: string[] = [];
  const lock = async (table: string, id: unknown, present: boolean) => {
    locks.push(table);
    await race.commit?.();
    return present ? [{ id }] : [];
  };
  const models = {
    ...store,
    profiles,
    public_users: publicUsers,
    identity_invitations: { findUnique: found, updateMany: consume },
    tenants: {
      findUnique: jest.fn(() =>
        Promise.resolve({ id: TENANT_A, status: 'active', is_active: true }),
      ),
      update: jest.fn(),
    },
    tenant_restrictions: { findMany: jest.fn(() => Promise.resolve([])) },
    entitlement_suspensions: { findMany: jest.fn(() => Promise.resolve([])) },
    tenant_cancellations: { findFirst: jest.fn(() => Promise.resolve(null)) },
    tenant_lifecycle_transitions: table([], []),
    tenant_security_settings: table([], []),
    user_sessions: table([], []),
    user_roles: Object.assign(table([], []), { create: jest.fn() }),
    schools: table([], []),
    country_presets: {
      findUnique: jest.fn(() =>
        Promise.resolve({
          id: 'KE',
          currency: 'KES',
          timezone: 'Africa/Nairobi',
        }),
      ),
    },
    organizations: Object.assign(store.organizations, {
      update: jest.fn(),
      create: jest.fn(),
    }),
    onboarding_state: {
      findFirst: jest.fn(() => Promise.resolve(null)),
      create: jest.fn(() => Promise.resolve({ id: 'onboarding-1' })),
    },
    $queryRaw: jest.fn((query: unknown) => {
      const sql = query as { sql?: string; values?: unknown[] };
      const text = Array.isArray(query)
        ? query.join(' ')
        : String(sql.sql ?? '');
      const id = sql.values?.[0];
      if (/FROM public\.profiles.*FOR UPDATE/s.test(text))
        return lock(
          'profiles',
          id,
          store.profiles.rows.some((row) => row.id === id),
        );
      if (/FROM auth\.users.*FOR UPDATE/s.test(text))
        return lock('auth.users', id, authUsers.has(String(id)));
      if (/email_confirmed_at/i.test(text))
        return Promise.resolve([{ email: emailOf(caller) }]);
      if (/initialize_tenant/i.test(text)) return Promise.resolve(signUp());
      return Promise.resolve([]);
    }),
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    $transaction: jest.fn((work: (tx: unknown) => unknown): Promise<unknown> =>
      Promise.resolve(work(models)),
    ),
  };
  return {
    store,
    models,
    prisma: asPrisma(models),
    found,
    consume,
    signUp,
    race,
    locks,
    authUsers,
    as: (subject: string) => {
      caller = subject;
    },
  };
}

// The founding classification of a new school is proven in its own spec.
jest.mock(
  '../../organization/organization-institution-founding.helper',
  () => ({
    recordFoundingClassification: jest.fn(),
  }),
);

describe('INV-AUTHZ-356 a platform account is given no school', () => {
  let app: INestApplication;
  let w: ReturnType<typeof world>;
  const saved = { ...process.env };

  beforeEach(async () => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.SUPABASE_URL = PROVIDER;
    process.env.ENCRYPTION_KEY = 'test-only-key';
    // The named non-release opt-in that admits a shared-secret test token.
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    w = world();
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        PassportModule.register({ defaultStrategy: 'jwt' }),
      ],
      controllers: [OrganizationController, IdentityInvitationsController],
      providers: [
        SupabaseStrategy,
        RolesGuard,
        RoleGrantResolver,
        RelationshipReleaseGate,
        {
          provide: RELEASE_ADMISSION_SET,
          useValue: {
            ...EMPTY_RELEASE_ADMISSION,
            admitted: immutableSet(RELEASED as never[]),
            cellOverrides: Object.fromEntries(
              RELEASED.map((id) => [id, ALL_APPLY]),
            ),
          },
        },
        { provide: PrismaService, useValue: w.prisma },
        {
          provide: INVITATION_POLICY_PORTS,
          useValue: {
            ...roleGrantInvitationPorts(asRoot(w.store), () => new Date()),
            deliver: () => Promise.resolve('sent'),
          },
        },
        IdentityInvitationsService,
        OrganizationService,
        OrganizationInitService,
        OrganizationOnboardingService,
        { provide: OrganizationMetricsService, useValue: {} },
        { provide: OrganizationOnboardingReadService, useValue: {} },
        { provide: 'APP_FILTER', useClass: HttpExceptionFilter },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });
  afterEach(async () => {
    await app.close();
    process.env = { ...saved };
  });

  const post = (path: string, sub: string, body: object) => {
    w.as(sub);
    return request(app.getHttpServer())
      .post(path)
      .set('Authorization', `Bearer ${token(sub)}`)
      .send(body);
  };
  const initialize = (sub: string) =>
    post('/organization/initialize', sub, {
      setupType: 'standalone',
      orgName: 'Own School',
      slug: 'own-school',
      countryPresetId: 'KE',
      currency: 'KES',
      timezone: 'Africa/Nairobi',
      locale: 'en',
    });
  const accept = (sub: string, purpose = 'staff') => {
    w.found.mockResolvedValue(invitation(sub, purpose));
    return post('/identity/invitations/accept', sub, {
      intent_id: INTENT,
      token: TOKEN,
    });
  };
  const tenantOf = (id: string) =>
    w.store.profiles.rows.find((row) => row.id === id)?.tenant_id;

  describe('organization initialization', () => {
    it('creates a school for a tenant-less person with no grant, as before', async () => {
      const res = await initialize(PERSON);
      expect(res.status).toBe(201);
      expect(w.signUp).toHaveBeenCalledTimes(1);
      expect(w.models.profiles.upsert).toHaveBeenCalled();
      expect(w.models.tenants.update).toHaveBeenCalled();
      expect(w.models.organizations.update).toHaveBeenCalled();
    });

    it('refuses a platform account and writes nothing', async () => {
      const res = await initialize(OPERATOR);
      expect(res.status).toBe(403);
      expect(res.body.error).toMatchObject({
        code: 'OPERATION.NOT_PERMITTED',
        message: REFUSAL,
      });
      expect(w.signUp).not.toHaveBeenCalled();
      expect(w.models.organizations.update).not.toHaveBeenCalled();
      expect(w.models.tenants.update).not.toHaveBeenCalled();
      expect(w.models.onboarding_state.create).not.toHaveBeenCalled();
      expect(w.models.profiles.upsert).not.toHaveBeenCalled();
      expect(w.models.user_roles.create).not.toHaveBeenCalled();
      expect(tenantOf(OPERATOR)).toBeNull();
    });
  });

  describe('school invitation acceptance', () => {
    it('binds a tenant-less person with no grant, as before', async () => {
      const res = await accept(PERSON);
      expect(res.status).toBe(200);
      expect(w.consume).toHaveBeenCalledTimes(1);
      expect(tenantOf(PERSON)).toBe(TENANT_A);
    });

    it.each(['staff', 'guardian'])(
      'refuses a platform account a %s invitation; it stays pending',
      async (purpose) => {
        const grants = w.store.access_grants.rows.length;
        const res = await accept(OPERATOR, purpose);
        expect(res.status).toBe(403);
        expect(res.body.error).toMatchObject({
          code: 'OPERATION.NOT_PERMITTED',
          message: REFUSAL,
        });
        expect(JSON.stringify(res.body)).not.toContain(TENANT_A);
        expect(w.consume).not.toHaveBeenCalled();
        expect(w.models.profiles.updateMany).not.toHaveBeenCalled();
        expect(tenantOf(OPERATOR)).toBeNull();
        expect(w.store.access_grants.rows).toHaveLength(grants);
        expect(w.models.user_roles.create).not.toHaveBeenCalled();
      },
    );
  });

  describe('a grant committed while the join waits for its lock', () => {
    const grantOnce = () => {
      w.race.commit = async () => {
        w.race.commit = undefined;
        await new Promise((resolve) => setTimeout(resolve, 5));
        seedOperator(w.store, {
          principal_id: PERSON,
          effective_from: new Date(),
        });
      };
    };

    it('refuses the sign-up before the sign-up function runs', async () => {
      grantOnce();
      const res = await initialize(PERSON);
      expect(res.status).toBe(403);
      expect(w.signUp).not.toHaveBeenCalled();
      expect(w.models.tenants.update).not.toHaveBeenCalled();
    });

    it('refuses the acceptance with nothing consumed', async () => {
      grantOnce();
      const res = await accept(PERSON);
      expect(res.status).toBe(403);
      expect(w.consume).not.toHaveBeenCalled();
      expect(tenantOf(PERSON)).toBeNull();
    });
  });

  describe('a caller with no profile row yet', () => {
    const dropProfile = () => {
      const at = w.store.profiles.rows.findIndex((row) => row.id === PERSON);
      w.store.profiles.rows.splice(at, 1);
    };

    it('locks the auth account and signs up, as before', async () => {
      dropProfile();
      const res = await initialize(PERSON);
      expect(res.status).toBe(201);
      expect(w.locks).toEqual(['profiles', 'auth.users']);
    });

    it('refuses when there is no auth account to lock either', async () => {
      dropProfile();
      w.authUsers.delete(PERSON);
      const res = await initialize(PERSON);
      expect(res.status).toBe(403);
      expect(w.signUp).not.toHaveBeenCalled();
    });
  });

  it('refuses when the grant read cannot prove the person holds no grant', async () => {
    // More revoked rows than the bounded read can walk: "none" is unproven.
    for (let i = 0; i < 1200; i += 1) {
      const id = `revoked-${String(i).padStart(5, '0')}`;
      w.store.access_grants.rows.push({
        id,
        principal_id: PERSON,
        tenant_id: null,
        organization_id: null,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
        status: 'ACTIVE',
        effective_from: new Date('2020-01-01T00:00:00.000Z'),
        effective_to: null,
      });
      w.store.platform_grant_revocations.rows.push({
        id: `revocation-${i}`,
        grant_id: id,
      });
    }
    const res = await initialize(PERSON);
    expect(res.status).toBe(403);
    expect(w.signUp).not.toHaveBeenCalled();
  });
});
