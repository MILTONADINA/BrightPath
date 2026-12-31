/**
 * Feature 36 FR-008.a (PROVISIONAL): a holder of the STORED platform-operator
 * grant who is also on the signed operator roster, with no role row, drafts,
 * approves and lists offers on the real routes. The grant guard, the roster
 * check, the grant reads, the authority, the step-up
 * adapter, the elevation verifier and the service are real, bound as the two
 * modules bind them. Only the data store, SupabaseGuard (who is signed in) and
 * the session facts are stand-ins.
 */
import { INestApplication, Provider } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { verifyOperatorRoster } from '../auth/role-grants/authority-operator-roster.helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import {
  memoryRosterMark,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import {
  ADMIN,
  grantStoreFake,
  matches,
  OPERATOR,
  seedGrant,
  seedOperator,
  table,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { RoleGrantsService } from '../auth/role-grants/role-grants.service';
import { decideMfaPolicy } from '../auth/mfa-policy.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { provisioningElevationFixture } from '../domain-persistence/tenant-provisioning-elevation.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { CommercialOfferController } from './commercial-offer.controller';
import { CommercialOfferService } from './commercial-offer.service';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from './tenancy-lifecycle-authority.port';
import { TenancyLifecycleModule } from './tenancy-lifecycle.module';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: () => true,
}));
jest.mock('../auth/request-authorization-snapshot.helper', () => ({
  ...jest.requireActual('../auth/request-authorization-snapshot.helper'),
  requireRequestSnapshot: (req: {
    user: { sub: string };
    headers: Record<string, string>;
  }) => ({
    subjectId: req.user.sub,
    mfa: { sessionProven: req.headers['x-test-aal'] !== 'aal1' },
  }),
}));

const SECOND = '2a000000-0000-4000-8000-00000000002b';
/** Tenant-less, holding only a platform_admin role row. */
const LABEL_ONLY = '31000000-0000-4000-8000-000000000001';
const REVOKED = '31000000-0000-4000-8000-000000000002';
const EXPIRED = '31000000-0000-4000-8000-000000000003';
const NOBODY = '31000000-0000-4000-8000-000000000004';

type Row = Record<string, unknown>;

/**
 * Everyone who tries the routes is rostered, so each refusal below is the
 * grant's (or the session's) doing and not a missing roster entry.
 */
const now = Date.now();
const roster = rosterFixture({
  issuedAt: new Date(now - 60_000),
  expiresAt: new Date(now + 3_600_000),
  rawEntries: [OPERATOR, SECOND, LABEL_ONLY, REVOKED, EXPIRED, ADMIN].map(
    (person_id) => ({
      person_id,
      capabilities: ['saas.catalog.manage', 'saas.catalog.approve'],
      effective_from: new Date(now - 60_000).toISOString(),
      expires_at: new Date(now + 3_600_000).toISOString(),
      revoked: false,
    }),
  ),
}).current();

/** commercial_offers with exactly the calls the service makes. */
function offerTable() {
  const rows: Row[] = [];
  const found = (where: Row) => rows.filter((row) => matches(row, where));
  const answer = <T>(value: T) => Promise.resolve(value);
  return {
    rows,
    findUnique: ({ where }: { where: Row }) => answer(found(where)[0] ?? null),
    findUniqueOrThrow: ({ where }: { where: Row }) => answer(found(where)[0]),
    findFirst: ({ where }: { where: Row }) =>
      answer(
        found(where).sort((a, b) => Number(b.version) - Number(a.version))[0] ??
          null,
      ),
    create: ({ data }: { data: Row }) => {
      const row = { id: randomUUID(), approved_by: null, ...data };
      rows.push(row);
      return answer(row);
    },
    updateMany: ({ where, data }: { where: Row; data: Row }) => {
      // `matches` reads `not`, so the author predicate is applied as sent.
      const hits = found(where);
      hits.forEach((row) => Object.assign(row, data));
      return answer({ count: hits.length });
    },
    findMany: (args: {
      take: number;
      cursor?: { id: string };
      skip?: number;
    }) => {
      const sorted = [...rows].sort((a, b) =>
        String(a.id).localeCompare(String(b.id)),
      );
      const from = args.cursor
        ? sorted.findIndex((r) => r.id === args.cursor?.id) + (args.skip ?? 0)
        : 0;
      return answer(sorted.slice(from, from + args.take));
    },
  };
}

function store() {
  const db = grantStoreFake();
  seedOperator(db);
  seedOperator(db, { principal_id: SECOND });
  const revoked = seedOperator(db, { principal_id: REVOKED });
  db.platform_grant_revocations.rows.push({
    id: 'revocation-1',
    grant_id: revoked.id,
  });
  seedOperator(db, {
    principal_id: EXPIRED,
    effective_to: new Date(Date.now() - 3_600_000),
  });
  for (const id of [LABEL_ONLY, NOBODY]) {
    db.profiles.rows.push({
      id,
      tenant_id: null,
      status: 'active',
      email: `${id}@example.test`,
    });
  }
  seedGrant(db, { principal_id: ADMIN });
  const data = {
    ...db,
    session_elevations:
      provisioningElevationFixture(OPERATOR).session_elevations,
    user_roles: table(
      [
        {
          id: 'label',
          user_id: LABEL_ONLY,
          tenant_id: null,
          organization_id: null,
          role: 'platform_admin',
        },
      ],
      [],
    ),
    commercial_offers: offerTable(),
    // What the request snapshot reads for the school account.
    tenants: table([{ id: TENANT_A, status: 'active', is_active: true }], []),
    tenant_security_settings: table([], []),
  };
  data.$transaction = jest.fn((fn: (tx: unknown) => unknown) =>
    Promise.resolve(fn(data)),
  );
  return data;
}

/** The two modules' own providers, so a changed binding changes this test. */
const providersOf = (module: object) =>
  Reflect.getMetadata('providers', module) as Provider[];
const tokenOf = (p: Provider): unknown => ('provide' in p ? p.provide : p);
const authorityProviders = () => {
  const lifecycle = new Set<unknown>([
    TENANCY_LIFECYCLE_GRANTS,
    TENANCY_LIFECYCLE_STEP_UP,
    TenancyLifecycleAuthority,
    CommercialOfferService,
  ]);
  return [
    ...providersOf(RoleGrantsModule).filter((p) => p !== RoleGrantsService),
    ...providersOf(TenancyLifecycleModule).filter((p) =>
      lifecycle.has(tokenOf(p)),
    ),
  ];
};

let app: INestApplication;
let db: ReturnType<typeof store>;
let caller: string;
let elevations: SessionElevationStore;

beforeEach(async () => {
  db = store();
  elevations = new SessionElevationStore(asPrisma(db));
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle' },
      store: {
        load: () =>
          Promise.resolve({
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
        active: () =>
          Promise.resolve([{ providerFactorId: 'factor', factorVersion: 1 }]),
      } as never,
      platformOperator: (userId, nowMs) =>
        holdsLivePlatformOperator(asPrisma(db), userId, new Date(nowMs)),
      now: () => Date.now() + 1,
    }),
  };
  const marks = memoryRosterMark();
  const verified = verifyOperatorRoster(roster, new Date());
  if (!verified) throw new Error('the fixture roster must verify');
  await marks.raise(verified, {} as never);
  const module = await Test.createTestingModule({
    controllers: [CommercialOfferController],
    providers: [
      ...authorityProviders(),
      { provide: PrismaService, useValue: db },
      { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
    ],
  })
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({ current: () => Promise.resolve(roster) })
    .overrideProvider(OPERATOR_ROSTER_MARK)
    .useValue(marks)
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.use((req: Request, _res: Response, next: NextFunction) => {
    caller = String(req.headers['x-test-principal']);
    const actorSub = req.headers['x-test-support'];
    Object.assign(req, { user: { sub: caller, userId: caller, actorSub } });
    next();
  });
  await app.init();
});
afterEach(() => app.close());

interface Who {
  as?: string;
  aal?: string;
  support?: string;
}

/** The fresh PLATFORM_TENANT_LIFECYCLE elevation of this person's session. */
async function stepUp(userId: string) {
  await elevations.grant(
    { tenantId: null, userId, sessionId: 'session', sessionGeneration: 1 },
    'PLATFORM_TENANT_LIFECYCLE',
    { id: 'factor', version: 1 },
    'PASSWORD_TOTP',
    Date.now(),
  );
  const granted = db.session_elevations.rows.at(-1) as Row;
  granted.revoked_at = null;
  granted.consumed_at = null;
}

const DRAFT = {
  offer_key: 'first-school',
  plan_code: 'controlled-release',
  eligible_tenant_id: TENANT_A,
  country_code: 'KE',
  currency: 'KES',
  price_amount: '0.00',
  billing_period: 'agreement',
  tax_code: 'none',
  tax_rate: '0',
  entitlements: {},
  terms_ref: 'written-terms-record',
  valid_from: '2026-01-01T00:00:00.000Z',
  valid_to: '2027-01-01T00:00:00.000Z',
  intent_id: 'draft-1',
};

function send(
  method: 'get' | 'post',
  path: string,
  who: Who = {},
  body?: object,
) {
  const sent = request(app.getHttpServer())
    [method](`/platform/commercial-offers${path}`)
    .set('x-test-principal', who.as ?? OPERATOR)
    .set('x-test-aal', who.aal ?? 'aal2');
  if (who.support) sent.set('x-test-support', who.support);
  return body ? sent.send(body) : sent;
}
const list = (who?: Who, query = '') => send('get', query, who);
const draft = (who?: Who, over: Row = {}) =>
  send('post', '', who, { ...DRAFT, ...over });
const approve = (id: string, who?: Who) =>
  send('post', `/${id}/approve`, who, { intent_id: 'approve-1' });
const offers = () => db.commercial_offers.rows;

describe('FR-008.a a grant-only platform operator on the offer routes', () => {
  it('holds no role row at all', () => {
    expect(db.user_roles.rows.map((r) => r.user_id)).toEqual([LABEL_ONLY]);
  });

  it('drafts, a second operator approves, and the list is paged', async () => {
    await stepUp(OPERATOR);
    const created = await draft();
    expect(created.status).toBe(201);
    await draft(undefined, { offer_key: 'second-offer', intent_id: 'draft-2' });
    await stepUp(SECOND);
    const id = (created.body as { id: string }).id;
    const approved = await approve(id, { as: SECOND });
    expect(approved.status).toBe(201);
    expect(approved.body).toMatchObject({
      state: 'approved',
      authored_by: OPERATOR,
      approved_by: SECOND,
    });
    const first = await list(undefined, '?limit=1');
    expect(first.status).toBe(200);
    const page = first.body as { items: Row[]; next_cursor: string };
    expect(page.items).toHaveLength(1);
    const next = await list(undefined, `?limit=1&cursor=${page.next_cursor}`);
    expect((next.body as { items: Row[] }).items).toHaveLength(1);
    expect((next.body as { next_cursor: unknown }).next_cursor).toBeNull();
  });

  it('refuses the author as approver and leaves the draft', async () => {
    await stepUp(OPERATOR);
    const created = await draft();
    const res = await approve((created.body as { id: string }).id);
    expect(res.status).toBe(409);
    expect(offers()[0].state).toBe('draft');
  });

  it('asks a fresh step-up for a write, not for the list', async () => {
    expect((await list()).status).toBe(200);
    const res = await draft();
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).toContain('STEP_UP');
    expect(offers()).toHaveLength(0);
  });

  it('ends on the next request once the grant is revoked', async () => {
    expect((await list()).status).toBe(200);
    db.platform_grant_revocations.rows.push({
      id: 'revocation-2',
      grant_id: db.access_grants.rows[0].id,
    });
    expect((await list()).status).toBe(403);
  });

  it.each<[string, Who]>([
    ['a platform_admin label and no grant', { as: LABEL_ONLY }],
    ['a revoked grant', { as: REVOKED }],
    ['an ended grant', { as: EXPIRED }],
    ['a person with no grant and no label', { as: NOBODY }],
    ['a school administrator', { as: ADMIN }],
    ['a support session', { support: 'support-person' }],
  ])('refuses %s on all three routes', async (_name, who) => {
    await stepUp(who.as ?? OPERATOR);
    expect((await list(who)).status).toBe(403);
    expect((await draft(who)).status).toBe(403);
    expect((await approve(randomUUID(), who)).status).toBe(403);
    expect(offers()).toHaveLength(0);
  });

  it('J031: a live grant with no roster entry is refused on all three routes', async () => {
    seedOperator(db, { principal_id: NOBODY });
    const who = { as: NOBODY };
    await stepUp(NOBODY);
    expect((await list(who)).status).toBe(403);
    expect((await draft(who)).status).toBe(403);
    expect((await approve(randomUUID(), who)).status).toBe(403);
    expect(offers()).toHaveLength(0);
  });

  // The routes' own checks no longer read the second factor: the global
  // MfaPolicyGuard (not mounted here) requires it of every grant holder.
  it('requires a second factor of a grant holder on every route, globally', () => {
    expect(
      decideMfaPolicy(
        {
          subjectId: OPERATOR,
          principalTenantId: null,
          roleRows: [],
          mfa: {
            grantRequiresMfa: true,
            sessionProven: false,
            factor: null,
            hasVerifiedFactor: false,
            requireMfa: false,
          },
        } as never,
        undefined,
        undefined,
      ),
    ).toBe('deny');
  });

  it('validates the body and bounds the page', async () => {
    await stepUp(OPERATOR);
    expect((await draft(undefined, { currency: 'shillings' })).status).toBe(
      400,
    );
    expect((await list(undefined, '?limit=101')).status).toBe(400);
    expect(offers()).toHaveLength(0);
  });
});
