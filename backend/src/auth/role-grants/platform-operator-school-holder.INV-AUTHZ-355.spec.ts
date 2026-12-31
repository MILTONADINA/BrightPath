import { createHmac, randomUUID } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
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
  PlatformAdministratorInvitationsController,
  PlatformInvitationGate,
} from '../../identity/platform-administrator-invitations.controller';
import { IdentityRecoveryAssistController } from '../../identity/identity-recovery-assist.controller';
import { RecoveryAssistGate } from '../../identity/identity-recovery-assist.gate';
import { IdentityRecoveryAssistService } from '../../identity/identity-recovery-assist.service';
import {
  GLOBAL_CRITERIA,
  immutableSet,
} from '../../identity/identity-requirement-gate';
import { RelationshipReleaseGate } from '../../identity/learner-relationships-release.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../../release-authority/staging-boot-policy.loader';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { RolesGuard } from '../roles.guard';
import { SupabaseStrategy } from '../supabase.strategy';
import { CeremonyLinkStore } from '../web-ceremonies/ceremony-link.store';
import { DisabledWebCeremonyProvider } from '../web-ceremonies/ceremony-provider.port';
import { RecoveryCeremony } from '../web-ceremonies/recovery-ceremony.helper';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import { roleGrantInvitationPorts } from './role-grant-invitation.ports';
import { RoleGrantResolver } from './role-grant.resolver';
import { RoleGrantsController } from './role-grants.controller';
import { RoleGrantsService } from './role-grants.service';
import { GrantListPostgresFixture } from './role-grants-list.spec-helper';
import {
  asRoot,
  grantStoreFake,
  matches,
  OUTSIDER,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  seedOperator,
  table,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

// The portal channel is the only one a tenant-less operator can step up on; the
// intake marker is stood in, as the sibling INV-AUTHZ-355 spec does. Like the
// real marker it is false until a principal exists, so authentication runs.
jest.mock('../bff-request-intake.guard', () => ({
  ...jest.requireActual<object>('../bff-request-intake.guard'),
  hasValidatedBffPrincipal: (req: {
    user?: unknown;
    headers?: Record<string, unknown>;
  }) => req.user !== undefined && req.headers?.['x-test-portal'] === '1',
}));

jest.setTimeout(120000);

type Row = Record<string, unknown>;

const SECRET = 'school-holder-test-secret';
const PROVIDER = 'https://school-holder-test.supabase.co';
const SESSION = '70000000-0000-4000-8000-000000000001';
const TOKEN = 'a'.repeat(64);
/** School administrator of SCHOOL_A who ALSO holds a live platform grant. */
const GRANTEE = '10000000-0000-4000-8000-000000000061';
/** An ordinary school administrator of SCHOOL_A. */
const ORDINARY = '10000000-0000-4000-8000-000000000062';
/** Another school administrator of SCHOOL_A: the account to be taken over. */
const COLLEAGUE = '10000000-0000-4000-8000-000000000063';
/** A teacher of SCHOOL_A2, a school GRANTEE does not administer. */
const SIBLING_STAFF = '10000000-0000-4000-8000-000000000064';
/** A school account (teacher, SCHOOL_A) holding a platform grant, as a target. */
const MARKED = '10000000-0000-4000-8000-000000000065';
/** Tenant-less with a live operator grant and no role row. */
const OPERATOR = '10000000-0000-4000-8000-000000000066';
/** Tenant-less with no grant. */
const PERSON = '10000000-0000-4000-8000-000000000067';
const emailOf = (id: string) => `${id}@example.test`;
const RECOVERY = 'BP-IDENTITY-RECOVERY-ASSIST-001';
const RELEASED = [
  RECOVERY,
  'BP-INVITATION-ACCEPT-001',
  'BP-GUARDIAN-LINK-001',
  'BP-INVITATION-ISSUE-001',
];
const ALL_APPLY = Object.fromEntries(
  GLOBAL_CRITERIA.map((c) => [c, 'APPLIES']),
);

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

/** The grant list and candidate reads, run as real SQL on PGlite. */
function listDatabase(store: ReturnType<typeof grantStoreFake>) {
  const db = new GrantListPostgresFixture();
  db.exec(`CREATE TABLE public.access_grants (id TEXT, tenant_id UUID, organization_id UUID, principal_id UUID,
      role TEXT, scope_kind TEXT, status TEXT, effective_from TIMESTAMPTZ, effective_to TIMESTAMPTZ, granted_by UUID, created_at TIMESTAMPTZ, operations TEXT[]);
    CREATE TABLE public.access_grant_revocations (id TEXT, tenant_id UUID, organization_id UUID, grant_id TEXT, revoked_at TIMESTAMPTZ, reason TEXT);
    CREATE TABLE public.organizations (id UUID, tenant_id UUID, type TEXT, is_active BOOLEAN, archived_at TIMESTAMPTZ);
    CREATE TABLE public.profiles (id UUID, tenant_id UUID, full_name TEXT, status TEXT, archived_at TIMESTAMPTZ);`);
  for (const o of store.organizations.rows)
    db.prepare('INSERT INTO public.organizations VALUES (?,?,?,true,NULL)').run(
      o.id,
      o.tenant_id,
      o.type,
    );
  for (const p of store.profiles.rows)
    db.prepare('INSERT INTO public.profiles VALUES (?,?,?,?,NULL)').run(
      p.id,
      p.tenant_id,
      p.full_name,
      'active',
    );
  for (const g of store.access_grants.rows.filter(
    (r) => r.scope_kind === 'SCHOOL',
  ))
    db.prepare(
      'INSERT INTO public.access_grants VALUES (?,?,?,?,?,?,?,?,NULL,?,?,?)',
    ).run(
      g.id,
      g.tenant_id,
      g.organization_id,
      g.principal_id,
      g.role,
      'SCHOOL',
      'ACTIVE',
      (g.effective_from as Date).toISOString(),
      g.granted_by,
      (g.created_at as Date).toISOString(),
      ['BP-GRADE-DRAFT-001'],
    );
  return db;
}

const revive = (row: Row): Row => {
  if ('total' in row) return { total: BigInt(row.total as string) };
  for (const key of ['effective_from', 'granted_at'])
    if (typeof row[key] === 'string') row[key] = new Date(row[key]);
  return row;
};

function world() {
  const store = grantStoreFake();
  const since = { effective_from: new Date('2020-01-01T00:00:00.000Z') };
  const admin = (principal_id: string, over: Row = {}) =>
    seedGrant(store, { ...since, principal_id, ...over });
  admin(GRANTEE);
  admin(ORDINARY);
  const colleague = admin(COLLEAGUE);
  admin(SIBLING_STAFF, { role: 'teacher', organization_id: SCHOOL_A2 });
  admin(MARKED, { role: 'teacher' });
  const foreign = admin(OUTSIDER, {
    tenant_id: TENANT_B,
    organization_id: SCHOOL_B,
  });
  admin(randomUUID(), { tenant_id: TENANT_B, organization_id: SCHOOL_B });
  const operatorGrant = seedOperator(store, {
    ...since,
    principal_id: OPERATOR,
  });
  for (const principal_id of [GRANTEE, MARKED])
    seedGrant(store, {
      ...since,
      principal_id,
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
    });
  const people: Array<[string, string | null]> = [
    [GRANTEE, TENANT_A],
    [ORDINARY, TENANT_A],
    [COLLEAGUE, TENANT_A],
    [SIBLING_STAFF, TENANT_A],
    [MARKED, TENANT_A],
    [OUTSIDER, TENANT_B],
    [OPERATOR, null],
    [PERSON, null],
  ];
  store.profiles.rows.length = 0;
  for (const [id, tenant_id] of people)
    store.profiles.rows.push({
      id,
      tenant_id,
      organization_id: null,
      school_id: null,
      status: 'active',
      archived_at: null,
      updated_at: null,
      must_change_password: false,
      email: emailOf(id),
      full_name: `Person ${id.slice(-2)}`,
      phone: null,
    });
  const lists = listDatabase(store);
  const links = table([], []);
  const invitation: { row: Row | null } = { row: null };
  const profiles = Object.assign(store.profiles, {
    updateMany: jest.fn((a: { where: Row; data: Row }) => {
      const hit = store.profiles.rows.filter((r) => matches(r, a.where));
      for (const r of hit) Object.assign(r, a.data);
      return Promise.resolve({ count: hit.length });
    }),
  });
  let caller = PERSON;
  const models = {
    ...store,
    profiles,
    public_users: Object.assign(store.public_users, {
      createMany: jest.fn(() => Promise.resolve({ count: 1 })),
    }),
    audit_logs: Object.assign(store.audit_logs, {
      count: jest.fn(() => Promise.resolve(0)),
    }),
    identity_invitations: {
      create: jest.fn((a: { data: Row }) =>
        Promise.resolve({ id: 'inv-new', version: 1, ...a.data }),
      ),
      findFirst: jest.fn(() => Promise.resolve(null)),
      findMany: jest.fn(() => Promise.resolve([])),
      count: jest.fn(() => Promise.resolve(0)),
      findUnique: jest.fn(() => Promise.resolve(invitation.row)),
      updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
    },
    session_reauth_proofs: {
      findFirst: jest.fn(() =>
        Promise.resolve({ authenticated_at: new Date(), method: 'password' }),
      ),
    },
    session_elevations: { updateMany: jest.fn() },
    bff_ceremony_links: Object.assign(links, {
      updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
    }),
    tenants: {
      findUnique: jest.fn(() =>
        Promise.resolve({
          id: TENANT_A,
          status: 'active',
          is_active: true,
          subscription_status: 'active',
        }),
      ),
    },
    tenant_restrictions: { findMany: jest.fn(() => Promise.resolve([])) },
    entitlement_suspensions: { findMany: jest.fn(() => Promise.resolve([])) },
    tenant_cancellations: { findFirst: jest.fn(() => Promise.resolve(null)) },
    tenant_lifecycle_transitions: table([], []),
    // FR-075: acceptance of a school_administrator invitation reads these.
    tenant_provisioning_intents: table([], []),
    tenant_owner_records: table([], []),
    tenant_security_settings: table([], []),
    user_sessions: table([], []),
    user_roles: table([], []),
    schools: table([], []),
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    $queryRaw: jest.fn(
      (query: unknown, ...rest: unknown[]): Promise<unknown[]> => {
        const sql = query as {
          sql?: string;
          text?: string;
          values?: unknown[];
        };
        const text = Array.isArray(query)
          ? query.join(' ')
          : String(sql.sql ?? '');
        const values = Array.isArray(query) ? rest : (sql.values ?? []);
        if (/mfa_factors/.test(text))
          return Promise.resolve([
            {
              factor_id: 'factor-1',
              elevated_at: new Date(),
              principal_epoch: 0,
              has_verified_factor: true,
            },
          ]);
        if (/email_confirmed_at/i.test(text))
          return Promise.resolve([{ email: emailOf(caller) }]);
        if (/access_grants g|FROM public\.profiles p/.test(text))
          return Promise.resolve(
            lists
              .query(
                String(sql.text),
                values.map((v) => (v instanceof Date ? v.toISOString() : v)),
              )
              .map(revive),
          );
        if (/FROM public\.profiles/.test(text))
          return Promise.resolve(
            store.profiles.rows
              .filter((row) => row.id === values[0])
              .map((row) => ({ id: row.id })),
          );
        return Promise.resolve([]);
      },
    ),
    $transaction: jest.fn((work: (tx: unknown) => unknown): Promise<unknown> =>
      Promise.resolve(work(models)),
    ),
  };
  return {
    store,
    models,
    links,
    invitation,
    colleague,
    foreign,
    operatorGrant,
    as: (subject: string) => {
      caller = subject;
    },
  };
}

/** The portal ceremony session, elevated: stands in the step-up only. */
const context = {
  policy: {
    sessionHandle: (req: {
      user?: { userId?: string; tenant_id?: string | null };
    }) => `${req.user?.userId ?? ''}|${req.user?.tenant_id ?? ''}`,
  },
  store: {
    load: (handle: string) => {
      const [userId, tenantId] = handle.split('|');
      return Promise.resolve({
        binding: {
          userId,
          tenantId: tenantId || null,
          sessionId: SESSION,
          generation: 1,
        },
      });
    },
  },
  crypto: { digestHandle: () => 'digest' },
};

describe('INV-AUTHZ-355 a school account holding a platform grant, over the real routes', () => {
  let app: INestApplication;
  let w: ReturnType<typeof world>;
  const saved = { ...process.env };

  beforeEach(async () => {
    process.env.SUPABASE_JWT_SECRET = SECRET;
    process.env.SUPABASE_URL = PROVIDER;
    process.env.ENCRYPTION_KEY = 'test-only-key';
    Object.assign(process.env, {
      BFF_PORTAL_ORIGIN: 'https://portal.example.test',
      BFF_INVITATION_EXPIRY_SECONDS: '604800',
      BFF_SETUP_LINK_SECONDS: '259200',
      BFF_CEREMONY_ISSUE_LIMIT: '3',
      BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
      BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
      BFF_VERIFICATION_LIMIT: '3',
      BFF_VERIFICATION_WINDOW_SECONDS: '900',
    });
    // The named non-release opt-in that admits a shared-secret test token.
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    w = world();
    const prisma = asPrisma(w.models);
    const provider = new DisabledWebCeremonyProvider();
    const recovery = new RecoveryCeremony({
      db: prisma,
      links: new CeremonyLinkStore(prisma, {
        recoveryLinkMs: 1800_000,
        setupLinkMs: 259200_000,
        issueLimit: 3,
        issueWindowMs: 3600_000,
        claimAttempts: 3,
        verifyLimit: 3,
        verifyWindowMs: 900_000,
      }),
      provider,
      sessions: { revokeAll: jest.fn() },
      revokeBearerSessions: jest.fn(),
      revokeProviderSessions: jest.fn(),
      reconcileProviderSessions: jest.fn(),
      signals: { emit: jest.fn() },
      origin: 'https://portal.example.test',
    });
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        PassportModule.register({ defaultStrategy: 'jwt' }),
      ],
      controllers: [
        RoleGrantsController,
        IdentityRecoveryAssistController,
        IdentityInvitationsController,
        PlatformAdministratorInvitationsController,
      ],
      providers: [
        SupabaseStrategy,
        RolesGuard,
        RecentReauthGuard,
        RoleGrantResolver,
        RoleGrantsService,
        RecoveryAssistGate,
        PlatformInvitationGate,
        RelationshipReleaseGate,
        IdentityRecoveryAssistService,
        IdentityInvitationsService,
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
        { provide: PrismaService, useValue: prisma },
        {
          provide: WEB_CEREMONIES_RUNTIME,
          useValue: {
            recovery,
            context,
            purposeElevation: {
              isElevated: () => Promise.resolve(true),
              // Stood in: the real verifier also refuses a tenant session; the
              // cases below show the handler refuses on its own.
              consumeInvitation: () => Promise.resolve(true),
            },
          },
        },
        {
          provide: INVITATION_POLICY_PORTS,
          useValue: {
            ...roleGrantInvitationPorts(asRoot(w.store)),
            deliver: () => Promise.resolve('sent'),
          },
        },
        { provide: 'APP_FILTER', useClass: HttpExceptionFilter },
      ],
    }).compile();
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
  afterEach(async () => {
    await app.close();
    process.env = { ...saved };
  });

  const call = (
    method: 'get' | 'post',
    path: string,
    sub: string,
    body?: object,
    portal = false,
  ) => {
    w.as(sub);
    const sent = request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${token(sub)}`);
    if (portal) sent.set('x-test-portal', '1');
    return body ? sent.send(body) : sent;
  };
  const grantIds = () => w.store.access_grants.rows.map((r) => r.id);
  const actions = () => w.store.audit_logs.rows.map((r) => r.action);
  const revocations = () => [
    ...w.store.access_grant_revocations.rows,
    ...w.store.platform_grant_revocations.rows,
  ];
  const error = (body: { error?: Row }) => ({
    code: body.error?.code,
    message: body.error?.message,
  });

  describe('F4 a password-reset link for another school administrator', () => {
    const link = (sub: string, target: string) =>
      call('post', `/identity/users/${target}/recovery-link`, sub, {
        intent_id: randomUUID(),
      });

    it('answers the grant holder as it answers an ordinary administrator: no link, one denial', async () => {
      const ordinary = await link(ORDINARY, COLLEAGUE);
      expect(ordinary.status).toBe(403);
      w.store.audit_logs.rows.length = 0;

      const res = await link(GRANTEE, COLLEAGUE);
      expect(res.status).toBe(ordinary.status);
      expect(error(res.body)).toEqual(error(ordinary.body));
      expect(JSON.stringify(res.body)).not.toContain('recovery_link');
      expect(w.links.rows).toHaveLength(0);
      expect(actions()).toEqual(['identity.recovery_link.denied']);
    });

    it('answers for an account of another tenant as for an unknown one', async () => {
      const res = await link(GRANTEE, OUTSIDER);
      expect(res.status).toBe(404);
      expect(w.links.rows).toHaveLength(0);
      expect(actions()).toEqual(['identity.recovery_link.denied']);
    });

    it('still issues a link to an ordinary teacher of the school', async () => {
      seedGrant(w.store, {
        principal_id: PERSON,
        role: 'teacher',
        effective_from: new Date('2020-01-01T00:00:00.000Z'),
      });
      w.store.profiles.rows.find((r) => r.id === PERSON)!.tenant_id = TENANT_A;
      const res = await link(GRANTEE, PERSON);
      expect(res.status).toBe(201);
      expect(w.links.rows).toHaveLength(1);
    });

    it('sends no link to a school account that itself holds a platform row (the target ceiling)', async () => {
      const res = await link(ORDINARY, MARKED);
      expect(res.status).toBe(403);
      expect(w.links.rows).toHaveLength(0);
    });
  });

  describe('an administrator invitation into any tenant', () => {
    const invite = (sub: string, portal: boolean) =>
      call(
        'post',
        `/platform/tenants/${TENANT_B}/administrator-invitations`,
        sub,
        {
          intent_id: randomUUID(),
          leaf_school_id: SCHOOL_B,
          contact_email: 'chosen@example.test',
        },
        portal,
      );

    it('refuses the school account: no invitation, no link', async () => {
      const res = await invite(GRANTEE, true);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCESS.AUTHORITY.DENIED');
      expect(JSON.stringify(res.body)).not.toContain('setup_link');
      expect(w.models.identity_invitations.create).not.toHaveBeenCalled();
    });

    it('still lets a tenant-less operator invite', async () => {
      const res = await invite(OPERATOR, true);
      expect(res.status).toBe(201);
      expect(w.models.identity_invitations.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('F2 platform_operator grants, by the Bearer step-up', () => {
    const issue = (sub: string, portal: boolean) =>
      call(
        'post',
        '/access/role-grants/platform',
        sub,
        { intent_id: randomUUID(), principal_id: PERSON, reason: 'cover' },
        portal,
      );
    const revoke = (sub: string, id: unknown, portal: boolean) =>
      call(
        'post',
        `/access/role-grants/platform/${String(id)}/revocations`,
        sub,
        { intent_id: randomUUID(), reason: 'done' },
        portal,
      );

    it('refuses the school account an issue and writes nothing', async () => {
      const before = grantIds();
      const res = await issue(GRANTEE, false);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCESS.GRANT.CEILING_EXCEEDED');
      expect(grantIds()).toEqual(before);
      expect(w.store.control_plane_audit_facts.rows).toHaveLength(0);
    });

    it('refuses the school account a revocation and writes nothing', async () => {
      // A second operator, so the last-operator rule is not what refuses.
      seedOperator(w.store, {
        principal_id: PERSON,
        effective_from: new Date('2020-01-01T00:00:00.000Z'),
      });
      const res = await revoke(GRANTEE, w.operatorGrant.id, false);
      expect(res.status).toBe(404);
      expect(revocations()).toHaveLength(0);
    });

    it('does not count a school-bound holder as the other live operator', async () => {
      const res = await revoke(OPERATOR, w.operatorGrant.id, true);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('ACCESS.GRANT.LAST_ADMINISTRATOR');
      expect(revocations()).toHaveLength(0);
    });

    it('still lets a tenant-less operator issue and revoke', async () => {
      const issued = await issue(OPERATOR, true);
      expect(issued.status).toBe(201);
      const granted = w.store.access_grants.rows.find(
        (r) => r.principal_id === PERSON,
      );
      const revoked = await revoke(OPERATOR, granted?.id, true);
      expect(revoked.status).toBe(201);
      expect(revocations()).toHaveLength(1);
    });
  });

  describe('F1 school_administrator in another tenant', () => {
    it('refuses the issue and writes nothing', async () => {
      w.store.profiles.rows.push({
        id: 'b0000000-0000-4000-8000-000000000001',
        tenant_id: TENANT_B,
        status: 'active',
        archived_at: null,
      });
      const before = grantIds();
      const res = await call('post', '/access/role-grants', GRANTEE, {
        intent_id: randomUUID(),
        principal_id: 'b0000000-0000-4000-8000-000000000001',
        role: 'school_administrator',
        organization_id: SCHOOL_B,
        tenant_id: TENANT_B,
      });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCESS.GRANT.CEILING_EXCEEDED');
      expect(grantIds()).toEqual(before);
    });

    it('refuses the revocation and writes nothing', async () => {
      const res = await call(
        'post',
        `/access/role-grants/${String(w.foreign.id)}/revocations`,
        GRANTEE,
        {
          intent_id: randomUUID(),
          reason: 'taken',
          tenant_id: TENANT_B,
        },
      );
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ACCESS.GRANT.NOT_FOUND');
      expect(revocations()).toHaveLength(0);
    });

    const accept = (inviter: string) => {
      w.invitation.row = {
        id: 'inv-1',
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        state: 'pending',
        expires_at: new Date(Date.now() + 60_000),
        issued_by: inviter,
        intended_contact_digest: digestInvitationContact(emailOf(PERSON)),
        capability_ceiling_ref: 'ceiling:school_administrator',
        purpose: 'staff',
        relationship_id: null,
        consumed_by_subject: null,
        version: 1,
      };
      return call('post', '/identity/invitations/accept', PERSON, {
        intent_id: randomUUID(),
        token: TOKEN,
      });
    };
    const personGrants = () =>
      w.store.access_grants.rows.filter((r) => r.principal_id === PERSON);

    it('grants nothing on an administrator invitation the school holder issued', async () => {
      const res = await accept(GRANTEE);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('IDENTITY.INVITATION.REFUSED');
      expect(personGrants()).toHaveLength(0);
    });

    it('still grants on an administrator invitation a tenant-less operator issued', async () => {
      const res = await accept(OPERATOR);
      expect(res.status).toBe(200);
      expect(personGrants()).toMatchObject([
        { role: 'school_administrator', tenant_id: TENANT_A },
      ]);
    });
  });

  describe('F3 grant and candidate reads stay inside the administered school', () => {
    it('lists no grant of a sibling school', async () => {
      const res = await call('get', '/access/role-grants?limit=100', GRANTEE);
      expect(res.status).toBe(200);
      const schools = (res.body.data as Row[]).map((r) => r.school_id);
      expect(schools).toContain(SCHOOL_A);
      expect(schools).not.toContain(SCHOOL_A2);
    });

    it('lists no candidate for a sibling school', async () => {
      const res = await call(
        'get',
        `/access/role-grants/candidates?schoolId=${SCHOOL_A2}`,
        GRANTEE,
      );
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
    });

    it('has no admitting route for a tenant-less operator: these reads need a school session', async () => {
      const res = await call('get', '/access/role-grants', OPERATOR);
      expect(res.status).toBe(403);
    });
  });
});
