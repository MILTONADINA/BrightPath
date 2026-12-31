/**
 * INV-AUTHZ-352 (feature 96 FR-007, FR-009, FR-013): the platform operator
 * revokes and re-issues an administrator invitation on the platform tenant
 * route. The real routes, release gates, step-up guard, service and policy
 * ports and the real elevation verifier and store run; only the data store and
 * the session context are stand-ins. Each request's step-up is bound to it
 * (INV-SEC-268), with the digests computed here independently of the server.
 */
import { INestApplication } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Test } from '@nestjs/testing';

import request from 'supertest';
import {
  ADMIN,
  asRoot,
  grantStoreFake,
  matches,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_B,
  seedGrant,
  seedOperator,
  table,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { provisioningElevationFixture } from '../domain-persistence/tenant-provisioning-elevation.spec-helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import { GLOBAL_CRITERIA, immutableSet } from './identity-requirement-gate';
import { INVITATION_POLICY_PORTS } from './identity-invitation.ports';
import { IdentityInvitationsService } from './identity-invitations.service';
import { IdentityModule } from './identity.module';
import { PLATFORM_INVITED_CEILING_REF } from './platform-administrator-invitation.helper';

import { BffHttpPolicy, BFF_COOKIE } from '../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { rosterFixture } from '../auth/role-grants/authority-source.spec-helper';
import { verifyOperatorRoster } from '../auth/role-grants/authority-operator-roster.helper';
import { PurposeElevationInterceptor } from '../auth/web-credentials/purpose-elevation.interceptor';

const cookies = new BffSessionCrypto('test', [
  {
    id: 'test',
    handleKey: Buffer.alloc(32, 1),
    encryptionKey: Buffer.alloc(32, 2),
  },
]);
const { handle } = cookies.createHandle();
const origin = 'https://portal.test';
const policy = new BffHttpPolicy(origin, 3600, cookies);

const ENV = {
  ENCRYPTION_KEY: 'test-only-key',
  BFF_INVITATION_EXPIRY_SECONDS: String(72 * 3600),
  BFF_SETUP_LINK_SECONDS: String(72 * 3600),
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: String(3600),
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: String(15 * 60),
  BFF_PORTAL_ORIGIN: 'https://portal.example',
};
const saved = { ...process.env };
beforeAll(() => Object.assign(process.env, ENV));
afterAll(() => {
  process.env = saved;
});

/** A tenant-less principal holding only a platform_admin row. */
const LABEL_ONLY = '31000000-0000-4000-8000-000000000001';
/** A tenant-less principal whose operator grant was revoked. */
const REVOKED = '31000000-0000-4000-8000-000000000002';
/** A tenant-less principal whose operator grant has ended. */
const EXPIRED = '31000000-0000-4000-8000-000000000003';
const TENANT_RESTRICTED = '0c000000-0000-4000-8000-00000000000c';
const SCHOOL_RESTRICTED = '1f000000-0000-4000-8000-00000000001f';
const UNKNOWN_TENANT = '0e000000-0000-4000-8000-00000000000e';

const INVITE = '41000000-0000-4000-8000-000000000001';
const OTHER_INVITE = '41000000-0000-4000-8000-000000000002';
const FOREIGN = '41000000-0000-4000-8000-000000000003';
const STAFF_INVITE = '41000000-0000-4000-8000-000000000004';
const RESTRICTED_INVITE = '41000000-0000-4000-8000-000000000005';
const INTENT = '51000000-0000-4000-8000-000000000001';
const INTENT_2 = '51000000-0000-4000-8000-000000000002';

const HOUR = 3_600_000;
type Row = Record<string, unknown>;

const invitation = (id: string, over: Row = {}): Row => ({
  id,
  tenant_id: TENANT_A,
  organization_id: SCHOOL_A,
  token_hash: `hash-${id}`,
  intended_contact_digest: `contact-${id}`,
  capability_ceiling_ref: PLATFORM_INVITED_CEILING_REF,
  purpose: 'staff',
  relationship_id: null,
  state: 'pending',
  expires_at: new Date(Date.now() + 24 * HOUR),
  issued_by: OPERATOR,
  issue_intent_id: `issued-${id}`,
  request_digest: 'seed',
  revoke_intent_id: null,
  version: 1,
  created_at: new Date(Date.now() - 2 * HOUR),
  ...over,
});

function store() {
  const db = grantStoreFake();
  seedOperator(db);
  const revoked = seedOperator(db, { principal_id: REVOKED });
  db.platform_grant_revocations.rows.push({
    id: 'revocation-1',
    grant_id: revoked.id,
  });
  seedOperator(db, {
    principal_id: EXPIRED,
    effective_to: new Date(Date.now() - HOUR),
  });
  db.profiles.rows.push({
    id: LABEL_ONLY,
    tenant_id: null,
    status: 'active',
    email: 'label@example.test',
  });
  seedGrant(db, { principal_id: ADMIN });
  db.organizations.rows.push({
    id: SCHOOL_RESTRICTED,
    tenant_id: TENANT_RESTRICTED,
    type: 'school',
    is_active: true,
  });
  const invitations = table(
    [
      invitation(INVITE),
      invitation(OTHER_INVITE),
      invitation(FOREIGN, {
        tenant_id: TENANT_B,
        organization_id: SCHOOL_B,
      }),
      invitation(STAFF_INVITE, { capability_ceiling_ref: 'ceiling:teacher' }),
      invitation(RESTRICTED_INVITE, {
        tenant_id: TENANT_RESTRICTED,
        organization_id: SCHOOL_RESTRICTED,
      }),
    ],
    [['tenant_id', 'issued_by', 'issue_intent_id'], ['token_hash']],
  );
  // The shared fake has no NOT or updateMany; the revoke uses both.
  const pick = (where: Row & { NOT?: { id?: string } }) => {
    const { NOT, ...rest } = where;
    return invitations.rows.filter(
      (row) => matches(row, rest) && row.id !== NOT?.id,
    );
  };
  const data = {
    ...db,
    session_elevations:
      provisioningElevationFixture(OPERATOR).session_elevations,
    ...auditFactsTableFake(),
    // A platform label row the routes must never read as authority.
    user_roles: table(
      [{ id: 'label', user_id: LABEL_ONLY, role: 'platform_admin' }],
      [],
    ),
    tenants: table(
      [
        { id: TENANT_A, status: 'active', is_active: true },
        { id: TENANT_B, status: 'active', is_active: true },
        { id: TENANT_RESTRICTED, status: 'restricted', is_active: false },
      ],
      [],
    ),
    tenant_restrictions: table([], []),
    entitlement_suspensions: table([], []),
    tenant_cancellations: table([], []),
    identity_invitations: Object.assign(invitations, {
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        const hit = pick(where)[0];
        return hit ? { ...hit } : null;
      }),
      updateMany: jest.fn(async (args: { where: Row; data: Row }) => {
        const hits = pick(args.where);
        hits.forEach((row) => Object.assign(row, args.data));
        return { count: hits.length };
      }),
    }),
  };
  // Like Prisma, a throw inside the callback rolls every table back.
  data.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) => {
    const tables = Object.values(data).filter(
      (t): t is ReturnType<typeof table> =>
        Array.isArray((t as { rows?: unknown }).rows),
    );
    const before = tables.map((t) => t.rows.map((r) => ({ ...r })));
    try {
      return await fn(data);
    } catch (error) {
      tables.forEach((t, i) => t.rows.splice(0, t.rows.length, ...before[i]));
      throw error;
    }
  }) as never;
  return data;
}

const resolved = Object.fromEntries(
  GLOBAL_CRITERIA.map((criterion) => [criterion, 'APPLIES' as const]),
);
const REQUIREMENTS = [
  'BP-INVITATION-ISSUE-001',
  'BP-INVITATION-REVOKE-001',
  'BP-INVITATION-REISSUE-001',
] as const;
const ADMITTED = {
  ...EMPTY_RELEASE_ADMISSION,
  admitted: immutableSet([...REQUIREMENTS]),
  cellOverrides: Object.fromEntries(REQUIREMENTS.map((r) => [r, resolved])),
};

/** IdentityModule's own platform administrator-invitation parts. */
const moduleParts = (key: 'controllers' | 'providers') =>
  (Reflect.getMetadata(key, IdentityModule) as unknown[]).filter(
    (part): part is new (...args: never[]) => unknown =>
      typeof part === 'function' &&
      part.name.startsWith('PlatformAdministratorInvitation'),
  );

let app: INestApplication;
let db: ReturnType<typeof store>;
let caller: string;
let elevations: SessionElevationStore;

async function start(
  release: unknown = ADMITTED,
  duty = 'identity.platform_administrator.invitation_manage',
) {
  db = store();
  elevations = new SessionElevationStore(asPrisma(db));
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle' },
      store: {
        load: async () => ({
          binding: {
            tenantId: null,
            userId: caller,
            sessionId: 'session',
            generation: 1,
            role: 'authenticated',
            handleDigest: 'digest',
          },
        }),
      },
      crypto: { digestHandle: () => 'digest' },
    },
    purposeElevation: new PurposeElevationVerifier({
      elevations,
      consumeInvitation: (ceremony, binding, nowMs) =>
        elevations.consumeInvitation(ceremony, binding, nowMs),
      bindings: {
        active: async () => [{ providerFactorId: 'factor', factorVersion: 1 }],
      } as never,
      // The verifier rechecks the live grant before spending a proof.
      platformOperator: (id) => holdsLivePlatformOperator(asPrisma(db), id),
      now: () => Date.now() + 1,
    }),
  };
  const issuedAt = new Date(Date.now() - 60000);
  const expiresAt = new Date(Date.now() + 600000);
  const roster = rosterFixture({
    issuedAt,
    expiresAt,
    personId: OPERATOR,
    capabilities: [duty],
    entry: {
      effective_from: issuedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
    },
  });
  const mark = verifyOperatorRoster(roster.current(), new Date());
  const module = await Test.createTestingModule({
    controllers: moduleParts('controllers') as never[],
    providers: [
      ...(moduleParts('providers') as never[]),
      IdentityInvitationsService,
      AuthoritySourceResolver,
      PurposeElevationInterceptor,
      { provide: OPERATOR_ROSTER_SOURCE, useValue: roster },
      { provide: OPERATOR_ROSTER_MARK, useValue: { read: async () => mark } },
      { provide: PrismaService, useValue: db },
      {
        provide: INVITATION_POLICY_PORTS,
        useValue: roleGrantInvitationPorts(asRoot(db as never) as never),
      },
      { provide: RELEASE_ADMISSION_SET, useValue: release },
      { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalInterceptors(module.get(PurposeElevationInterceptor));
  app.useGlobalGuards(
    new BffRequestIntakeGuard(policy, {
      authenticate: async (_handle, req) => {
        caller = String(req.headers['x-test-principal']);
        const proven = req.headers['x-test-aal'] !== 'aal1';
        const snapshot = {
          kind: 'request',
          subjectId: caller,
          tenantId: null,
          leafSchoolId: null,
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          assurance: proven ? ('aal2' as const) : ('aal1' as const),
          revoked: false,
          capabilities: new Set<string>(),
          takenAt: new Date().toISOString(),
          mfa: { sessionProven: proven },
        };
        attachSnapshot(req, snapshot);
        return {
          sub: caller,
          userId: caller,
          email: '',
          role: 'authenticated',
          tenant_id: null,
          tenant_lifecycle: undefined,
          mustChangePassword: false,
          sessionId: 'session',
          iat: undefined,
          exp: undefined,
          amr: [],
          appMetadata: {},
          userMetadata: {},
          actorSub: undefined,
          impersonationSessionId: undefined,
        };
      },
    }),
  );
  await app.init();
}

beforeEach(async () => {
  await start();
});
afterEach(() => app.close());

type Verb = 'revoke' | 'reissue';
interface Target {
  as?: string;
  tenant?: string;
  id?: string;
  intent?: string;
  version?: number;
}
const sha = (value: unknown) =>
  `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;

/** A step-up ceremony bound to one operation on one invitation version. */
async function stepUp(verb: Verb, over: Target = {}, bound = true) {
  const operation = `identity.platform_administrator.invitation_${verb}`;
  const intent = over.intent ?? INTENT;
  await elevations.grant(
    {
      tenantId: null,
      userId: over.as ?? OPERATOR,
      sessionId: 'session',
      sessionGeneration: 1,
    },
    'PLATFORM_ROLE_GRANT',
    { id: 'factor', version: 1 },
    'PASSWORD_TOTP',
    Date.now(),
    bound
      ? {
          idempotencyKey: sha([operation, intent]),
          evidenceDigest: sha({
            operation,
            tenant_id: over.tenant ?? TENANT_A,
            invitation_id: over.id ?? INVITE,
            intent_id: intent,
            expected_version: over.version ?? 1,
          }),
        }
      : undefined,
  );
  // The column defaults the database applies; the in-memory table has none.
  const granted = db.session_elevations.rows.at(-1) as Row;
  granted.revoked_at = null;
  granted.consumed_at = null;
}

async function send(
  verb: Verb,
  over: Target & { aal?: string; extra?: Row } = {},
) {
  return request(app.getHttpServer())
    .post(
      `/platform/tenants/${over.tenant ?? TENANT_A}/administrator-invitations/${over.id ?? INVITE}/${verb}`,
    )
    .set({
      Cookie: `${BFF_COOKIE}=${handle}`,
      Origin: origin,
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      'x-bp-csrf': policy.csrfToken(handle),
    })
    .set('x-test-principal', over.as ?? OPERATOR)
    .set('x-test-aal', over.aal ?? 'aal2')
    .send({
      intent_id: over.intent ?? INTENT,
      expected_version: over.version ?? 1,
      ...over.extra,
    });
}

/** Step up for exactly this request, then send it. */
async function call(verb: Verb, over: Target & { aal?: string } = {}) {
  await stepUp(verb, over);
  return send(verb, over);
}

async function status(pending: Promise<request.Response>, code: number) {
  const res = await pending;
  expect(res.status).toBe(code);
  return res;
}

const rows = () => db.identity_invitations.rows;
const row = (id: string) => rows().find((r) => r.id === id)!;
const untouched = () => {
  expect(rows()).toHaveLength(5);
  expect(rows().map((r) => r.state)).toEqual(Array(5).fill('pending'));
};
const auditActions = () => db.audit_logs.rows.map((r) => r.action);

describe('INV-AUTHZ-352 the operator revokes an administrator invitation', () => {
  it('revokes exactly that invitation and audits it', async () => {
    const res = await status(call('revoke'), 200);
    expect(res.body).toMatchObject({ id: INVITE, state: 'revoked' });
    expect(row(INVITE)).toMatchObject({
      state: 'revoked',
      revoked_by: OPERATOR,
      version: 2,
    });
    expect(row(OTHER_INVITE).state).toBe('pending');
    expect(auditActions()).toEqual(['identity.invitation.revoked']);
    expect(db.session_elevations.rows[0].consumed_at).toBeInstanceOf(Date);
  });

  it('answers a replay of the intent with the first outcome and audits once', async () => {
    const first = await status(call('revoke'), 200);
    const again = await status(call('revoke'), 200);
    expect(again.body).toEqual(first.body);
    expect(auditActions()).toEqual(['identity.invitation.revoked']);
  });

  it('refuses a stale version and an intent spent on another invitation', async () => {
    await status(call('revoke', { version: 7 }), 409);
    untouched();
    await status(call('revoke'), 200);
    const res = await call('revoke', { id: OTHER_INVITE });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(row(OTHER_INVITE).state).toBe('pending');
  });

  it('still revokes in a restricted tenant: revocation only narrows', async () => {
    await status(
      call('revoke', {
        tenant: TENANT_RESTRICTED,
        id: RESTRICTED_INVITE,
      }),
      200,
    );
    expect(row(RESTRICTED_INVITE).state).toBe('revoked');
  });
});

describe('INV-AUTHZ-352 the operator re-issues an administrator invitation', () => {
  it('replaces the row in one transaction and shows the new link once', async () => {
    const res = await status(call('reissue'), 201);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.body).toMatchObject({ state: 'pending', link_shown: true });
    expect(res.body.setup_link).toContain('https://portal.example/');
    expect(row(INVITE)).toMatchObject({ state: 'revoked', version: 2 });
    const next = row(res.body.id as string);
    expect(next).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      capability_ceiling_ref: PLATFORM_INVITED_CEILING_REF,
      intended_contact_digest: `contact-${INVITE}`,
      issued_by: OPERATOR,
      issue_intent_id: INTENT,
      state: 'pending',
    });
    expect(next.token_hash).not.toBe(`hash-${INVITE}`);
    expect(JSON.stringify(db.audit_logs.rows)).not.toContain(
      String(res.body.setup_link),
    );
    // The shared write path audits the replacement as issued, then links it.
    expect(auditActions()).toEqual([
      'identity.invitation.revoked',
      'identity.invitation.issued',
      'identity.invitation.reissued',
    ]);
  });

  it('answers a replay with the replacement and no link', async () => {
    const first = await status(call('reissue'), 201);
    const again = await status(call('reissue'), 201);
    expect(again.body).toMatchObject({
      id: first.body.id,
      link_shown: false,
    });
    expect(again.body.setup_link).toBeUndefined();
    expect(rows()).toHaveLength(6);
  });

  it('gives an expired pending invitation a fresh expiry', async () => {
    row(INVITE).expires_at = new Date(Date.now() - HOUR);
    const res = await status(call('reissue'), 201);
    expect(Date.parse(res.body.expires_at as string)).toBeGreaterThan(
      Date.now() + 71 * HOUR,
    );
  });

  it('refuses a tenant that can take no new administrator, changing nothing', async () => {
    const res = await call('reissue', {
      tenant: TENANT_RESTRICTED,
      id: RESTRICTED_INVITE,
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    untouched();
  });
});

describe.each<Verb>(['revoke', 'reissue'])(
  'INV-AUTHZ-352 the step-up for %s is bound to that one request',
  (verb) => {
    const other: Verb = verb === 'revoke' ? 'reissue' : 'revoke';

    it.each<[string, Target]>([
      ['another invitation', { id: OTHER_INVITE }],
      ['another tenant', { tenant: TENANT_B }],
      ['another intent', { intent: INTENT_2 }],
      ['another version', { version: 2 }],
    ])('refuses a proof approved for %s', async (_name, approved) => {
      await stepUp(verb, approved);
      await status(send(verb), 403);
      untouched();
    });

    it('refuses a proof approved for the other operation', async () => {
      await stepUp(other);
      await status(send(verb), 403);
      untouched();
    });

    it('refuses a purpose-only elevation that binds no request', async () => {
      await stepUp(verb, {}, false);
      await status(send(verb), 403);
      untouched();
    });

    it('refuses a field the proof did not cover', async () => {
      await stepUp(verb);
      await status(send(verb, { extra: { organization_id: SCHOOL_B } }), 403);
      untouched();
    });

    it('spends the proof: the same request again needs a new ceremony', async () => {
      await stepUp(verb);
      expect((await send(verb)).status).toBeLessThan(300);
      const after = JSON.stringify(rows());
      await status(send(verb), 403);
      expect(JSON.stringify(rows())).toBe(after);
    });

    it('a proof bound to a stale version reaches the compare-and-set and changes nothing', async () => {
      await status(call(verb, { version: 7 }), 409);
      untouched();
    });
  },
);

describe.each<Verb>(['revoke', 'reissue'])(
  'INV-AUTHZ-352 who may %s, and which invitation',
  (verb) => {
    it.each([
      ['a platform_admin label without a grant', LABEL_ONLY],
      ['an operator whose grant is revoked', REVOKED],
      ['an operator whose grant has expired', EXPIRED],
      ['a school administrator', ADMIN],
    ])('refuses %s with 403 and changes nothing', async (_name, as) => {
      await status(call(verb, { as }), 403);
      untouched();
    });

    it('refuses a live operator whose signed roster entry lacks the duty', async () => {
      await app.close();
      await start(ADMITTED, 'saas.trial.start');
      await status(call(verb), 403);
      untouched();
    });

    it('refuses without a verified second factor or a live step-up', async () => {
      await status(call(verb, { aal: 'aal1' }), 403);
      await status(send(verb, { intent: INTENT_2 }), 403);
      untouched();
    });

    it.each([
      ['another tenant', { id: FOREIGN }],
      ['a tenant that does not exist', { tenant: UNKNOWN_TENANT }],
      ['a staff invitation', { id: STAFF_INVITE }],
    ])('answers 404 for %s and changes nothing', async (_name, over) => {
      await status(call(verb, over), 404);
      untouched();
    });

    it('stays disabled when only the list A invitation requirements are admitted', async () => {
      await app.close();
      await start({
        ...ADMITTED,
        admitted: immutableSet([
          'BP-INVITATION-ISSUE-001',
          'BP-INVITATION-REVOKE-001',
        ]),
      });
      const res = await call(verb);
      expect(res.status).toBeGreaterThanOrEqual(400);
      untouched();
    });

    it('is disabled until the release admits its requirement', async () => {
      await app.close();
      await start(EMPTY_RELEASE_ADMISSION);
      const res = await call(verb);
      expect(res.status).toBeGreaterThanOrEqual(400);
      untouched();
    });
  },
);
