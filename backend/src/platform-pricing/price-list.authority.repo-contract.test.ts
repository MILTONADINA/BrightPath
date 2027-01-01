/**
 * Feature 36 FR-032: the price list and school offer routes admit a rostered
 * operator who also holds a live stored grant, and no one else. Real HTTP, the
 * real controllers, route guards, lifecycle authority, installed signed roster,
 * session elevation store and PostgreSQL functions over the whole migration
 * chain. Supplied: who is signed in (the BFF session).
 */
import { randomUUID } from 'node:crypto';
import { type INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import {
  providerSubject,
  signUp,
  startWholeChain,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { installEvidenceRoster } from '../cohort-profiles/testing/operator-evidence-roster.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_AUTHORITY_BOOT } from '../release-authority/release-authority-gate.helper';
import { PlatformPricingModule } from './platform-pricing.module';

jest.setTimeout(240_000);

const origin = 'https://portal.example';
const crypto = new BffSessionCrypto('test', [
  {
    id: 'test',
    handleKey: Buffer.alloc(32, 1),
    encryptionKey: Buffer.alloc(32, 2),
  },
]);
const policy = new BffHttpPolicy(origin, 300, crypto);
const { handle } = crypto.createHandle();
const CAPABILITIES = ['saas.catalog.manage', 'saas.catalog.approve'];
const BASE = '/platform/pricing';
const saved = { ...process.env };

let app: INestApplication;
let db: Awaited<ReturnType<typeof startWholeChain>>;
let roster: Awaited<ReturnType<typeof installEvidenceRoster>>;
let school: Awaited<ReturnType<typeof signUp>>;
let schoolId = '';
let author = '';
let reviewer = '';
let rosterOnly = '';
let grantOnly = '';
let revoked = '';
/** Rostered and granted; each ends its own authority during one test. */
let doomed: string[] = [];
let userId = '';
let tenantId: string | null = null;
let support = false;
let sessionId = randomUUID();

@Module({})
class PricingTestRuntime {}

async function operator(grant: 'ACTIVE' | 'REVOKED' | 'NONE') {
  const { prisma } = db;
  const { id, email } = await providerSubject(prisma);
  await prisma.$executeRaw`INSERT INTO public.profiles (id, status, email) VALUES (${id}::uuid, 'active', ${email}) ON CONFLICT (id) DO UPDATE SET status = 'active'`;
  // The tenant-less users mirror the operator bootstrap writes (INV-AUTHZ-172).
  await prisma.public_users.create({
    data: { id, email, first_name: '', last_name: '', status: 'active' },
  });
  if (grant !== 'NONE')
    await prisma.access_grants.create({
      data: {
        principal_id: id,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
        // What the bootstrap writes: no saas capability is stored on a grant.
        operations: ['platform.tenant.provision'],
        mfa_condition: 'REQUIRED',
        effective_from: new Date(Date.now() - 60_000),
        status: grant,
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: id.replaceAll('-', '').padEnd(64, '0'),
      },
    });
  await prisma.mfa_factor_bindings.create({
    data: {
      user_id: id,
      provider_factor_id: `factor-${id}`,
      status: 'ACTIVE',
      factor_version: 1,
      enrolment_session_id: randomUUID(),
      enrolment_generation: 0,
      enrolment_handle_digest: 'd',
      pending_expires_at: new Date(Date.now() + 60_000),
      activated_at: new Date(),
    },
  });
  return id;
}

/**
 * FR-034: three current learners at the offered school and two at an archived
 * sibling of the same tenant, without the academic graph above them.
 */
async function enrol(tenant: string, offered: string) {
  await db.prisma.$transaction(async (tx) => {
    const sibling = randomUUID();
    await tx.$executeRaw`INSERT INTO public.organizations(id, tenant_id, name, type) VALUES (${sibling}::uuid, ${tenant}::uuid, 'Archived school', 'school')`;
    await tx.$executeRaw`INSERT INTO public.schools(tenant_id, organization_id, name, archived_at) VALUES (${tenant}::uuid, ${sibling}::uuid, 'Archived school', now())`;
    await tx.$executeRawUnsafe('SET LOCAL session_replication_role = replica');
    const [home] = await tx.$queryRaw<{ id: string }[]>`
      SELECT organization_id::text AS id FROM public.schools
       WHERE id = ${offered}::uuid`;
    for (const organization of [home.id, home.id, home.id, sibling, sibling]) {
      const student = randomUUID();
      await tx.$executeRaw`INSERT INTO public.students(id, tenant_id, organization_id, admission_number, first_name, last_name) VALUES (${student}::uuid, ${tenant}::uuid, ${organization}::uuid, ${student}, 'T', 'T')`;
      await tx.$executeRaw`INSERT INTO public.student_enrollments(tenant_id, student_id, academic_year_id, grade_level_id, class_section_id, status, enrollment_date) VALUES (${tenant}::uuid, ${student}::uuid, ${randomUUID()}::uuid, ${randomUUID()}::uuid, ${randomUUID()}::uuid, 'enrolled', current_date)`;
    }
  });
}

beforeAll(async () => {
  // Read at construction by the client module; no call leaves the process.
  Object.assign(process.env, {
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_ANON_KEY: 'x'.repeat(40),
    SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(40),
  });
  db = await startWholeChain();
  const { prisma } = db;
  author = await operator('ACTIVE');
  reviewer = await operator('ACTIVE');
  rosterOnly = await operator('NONE');
  grantOnly = await operator('ACTIVE');
  revoked = await operator('REVOKED');
  doomed = [
    await operator('ACTIVE'),
    await operator('ACTIVE'),
    await operator('ACTIVE'),
  ];
  school = await signUp(prisma);
  const [found] = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id::text AS id FROM public.schools
     WHERE tenant_id = ${school.tenantId}::uuid`;
  schoolId = found.id;
  await enrol(school.tenantId, schoolId);
  roster = await installEvidenceRoster(
    [author, reviewer, rosterOnly, revoked, ...doomed],
    CAPABILITIES,
  );
  const runtime = {
    context: {
      policy,
      crypto,
      store: {
        load: async () => ({
          binding: { userId, tenantId, sessionId, generation: 1 },
        }),
      },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: new MfaBindingStore(prisma),
      elevations: new SessionElevationStore(prisma),
      // As the ceremonies runtime reads it: on the transaction when given one.
      platformOperator: (id, now, tx) =>
        holdsLivePlatformOperator(tx ?? prisma, id, new Date(now)),
    }),
  };
  const mod = await Test.createTestingModule({
    imports: [
      PlatformPricingModule,
      {
        module: PricingTestRuntime,
        global: true,
        providers: [
          { provide: PrismaService, useValue: prisma },
          { provide: RELEASE_AUTHORITY_BOOT, useValue: roster.boot },
          { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
        ],
        exports: [
          PrismaService,
          RELEASE_AUTHORITY_BOOT,
          WEB_CEREMONIES_RUNTIME,
        ],
      },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .compile();
  app = mod.createNestApplication();
  app.useGlobalGuards(
    new BffRequestIntakeGuard(policy, {
      authenticate: jest.fn().mockImplementation(async () => ({
        sub: userId,
        userId,
        tenant_id: tenantId,
        ...(support ? { actorSub: grantOnly } : {}),
      })),
    }),
  );
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await roster?.remove();
  await db?.stop();
  process.env = saved;
});

beforeEach(() => {
  tenantId = null;
  support = false;
  sessionId = randomUUID();
});

function call(path: string, body?: object) {
  const http = request(app.getHttpServer());
  return (body ? http.post(path).send(body) : http.get(path)).set({
    Cookie: `${BFF_COOKIE}=${handle}`,
    Origin: origin,
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Dest': 'empty',
    'X-BP-CSRF': policy.csrfToken(handle),
  });
}

async function elevate() {
  await new SessionElevationStore(db.prisma).grant(
    { tenantId: null, userId, sessionId, sessionGeneration: 1 },
    'PLATFORM_TENANT_LIFECYCLE',
    { id: `factor-${userId}`, version: 1 },
    'PASSWORD_TOTP',
  );
}

/** Every row a pricing or offer write could leave. */
async function written(): Promise<string> {
  const [row] = await db.prisma.$queryRaw<{ found: string }[]>`
    SELECT concat_ws(',',
      (SELECT count(*) FROM public.platform_price_drafts),
      (SELECT count(*) FROM public.platform_price_approvals),
      (SELECT count(*) FROM public.platform_school_offers),
      (SELECT count(*) FROM public.platform_school_offer_approvals)) AS found`;
  return row.found;
}

const soon = () => new Date(Date.now() + 4_000).toISOString();
const later = () => new Date(Date.now() + 86_400_000).toISOString();
const price = {
  currency: 'KES',
  period: 'term',
  unit_minor: '12345',
  minimum_minor: '1',
  prepaid: true,
  all_modules: true,
  setup_fee_minor: '0',
  sms_pricing: 'at_cost',
};
const VERSIONS = [
  { kind: 'price_list', prices: { KENYA: price, AFRICA: price, WORLD: price } },
  { kind: 'region_map', countries: { KE: 'KENYA' } },
  { kind: 'trial_terms', terms: { length_days: 30, sms_allowance: 5 } },
];
const termsDraft = () => ({
  ...VERSIONS[2],
  effective_at: later(),
  intent_id: randomUUID(),
});
const offerDraft = () => ({
  valid_from: later(),
  valid_to: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  entitlement_ends_at: new Date(Date.now() + 120 * 86_400_000).toISOString(),
  tax_code: 'TEST',
  tax_rate: '0.0000',
  entitlements: {},
  terms_ref: 'TEST-TERMS',
  intent_id: randomUUID(),
});

const writes = (): [string, object][] => [
  [`${BASE}/versions`, termsDraft()],
  [`${BASE}/versions/${randomUUID()}/approve`, { intent_id: randomUUID() }],
  [`${BASE}/schools/${schoolId}/offers`, offerDraft()],
  [
    `${BASE}/school-offers/${randomUUID()}/approve`,
    { intent_id: randomUUID() },
  ],
];
const reads = [
  `${BASE}/versions?kind=trial_terms`,
  `${BASE}/versions/in-force`,
];

/** All six routes, with a fresh step-up where the person can hold one. */
async function refusedEverywhere(stepUp: boolean) {
  const before = await written();
  for (const [path, body] of writes()) {
    if (stepUp) await elevate();
    const answer = await call(path, body);
    expect([path, answer.status]).toEqual([path, 403]);
  }
  for (const path of reads) {
    const answer = await call(path);
    expect([path, answer.status]).toEqual([path, 403]);
  }
  expect(await written()).toBe(before);
}

describe('FR-032 price list and school offer authority', () => {
  // First: an admitted write records the roster order the reads compare with.
  it('admits a rostered, granted operator after a fresh step-up, and replays by intent', async () => {
    userId = author;
    const body = termsDraft();
    const unelevated = await call(`${BASE}/versions`, body).expect(403);
    expect(unelevated.body).toMatchObject({
      code: 'LIFECYCLE.STEP_UP.REQUIRED',
    });
    expect(await written()).toBe('0,0,0,0');
    await elevate();
    const made = await call(`${BASE}/versions`, body).expect(201);
    const replay = await call(`${BASE}/versions`, body).expect(201);
    expect(replay.body).toEqual(made.body);
    expect(await written()).toBe('1,0,0,0');
    for (const path of reads) await call(path).expect(200);
    const inForce = await call(`${BASE}/versions/in-force`).expect(200);
    expect(inForce.body).toMatchObject({
      status: 'unavailable',
      price_list: null,
      region_map: null,
      trial_terms: null,
    });
    await elevate();
    const early = await call(
      `${BASE}/schools/${schoolId}/offers`,
      offerDraft(),
    ).expect(409);
    expect(JSON.stringify(early.body)).toContain('SAAS.OFFER.UNAVAILABLE');
    expect(JSON.stringify(early.body)).not.toContain('price_amount');
  });

  it('refuses the drafter as approver and admits a second rostered operator', async () => {
    userId = author;
    await elevate();
    const made = await call(`${BASE}/versions`, termsDraft()).expect(201);
    const path = `${BASE}/versions/${(made.body as { id: string }).id}/approve`;
    const before = await written();
    await call(path, { intent_id: randomUUID() }).expect(409);
    expect(await written()).toBe(before);
    userId = reviewer;
    sessionId = randomUUID();
    await elevate();
    const intent = { intent_id: randomUUID() };
    const approved = await call(path, intent).expect(201);
    const replay = await call(path, intent).expect(201);
    expect(replay.body).toEqual(approved.body);
  });

  it.each([
    ['a roster entry with no grant', () => rosterOnly, true],
    ['a grant with no roster entry', () => grantOnly, true],
    ['a revoked grant', () => revoked, false],
  ])(
    '%s is refused on every route and nothing is written',
    async (_name, who, stepUp) => {
      userId = who();
      await refusedEverywhere(stepUp);
    },
  );

  it('refuses a school account and a support session', async () => {
    userId = school.founder;
    tenantId = school.tenantId;
    await refusedEverywhere(false);
    userId = author;
    tenantId = null;
    support = true;
    await refusedEverywhere(true);
  });

  const approvePath = (made: { body: unknown }) =>
    `${BASE}/versions/${(made.body as { id: string }).id}/approve`;
  async function draftBy(who: string, body: object = termsDraft()) {
    userId = who;
    sessionId = randomUUID();
    await elevate();
    return call(`${BASE}/versions`, body).expect(201);
  }
  async function actAs(who: string) {
    userId = who;
    sessionId = randomUUID();
    await elevate();
  }

  it('publishes only the newest draft of a kind', async () => {
    const older = await draftBy(author);
    const newer = await draftBy(author);
    await actAs(reviewer);
    const before = await written();
    const stale = await call(approvePath(older), {
      intent_id: randomUUID(),
    }).expect(409);
    expect(JSON.stringify(stale.body)).toContain('not_newest_draft');
    expect(await written()).toBe(before);
    // Nothing approved is scheduled after it, so it replaces nothing.
    await call(approvePath(newer), { intent_id: randomUUID() }).expect(201);
  });

  it('refuses one intent reused with other content and no header', async () => {
    const body = termsDraft();
    await draftBy(author, body);
    await elevate();
    const before = await written();
    await call(`${BASE}/versions`, {
      ...body,
      terms: { length_days: 31, sms_allowance: 5 },
    }).expect(409);
    expect(await written()).toBe(before);
  });

  it('refuses a replayed approval that names other replaced versions', async () => {
    const made = await draftBy(author, {
      kind: 'region_map',
      countries: { KE: 'KENYA' },
      effective_at: later(),
      intent_id: randomUUID(),
    });
    await actAs(reviewer);
    const intent = { intent_id: randomUUID() };
    await call(approvePath(made), intent).expect(201);
    await call(approvePath(made), intent).expect(201);
    const before = await written();
    await call(approvePath(made), {
      ...intent,
      supersedes_version_ids: [randomUUID()],
    }).expect(409);
    expect(await written()).toBe(before);
  });

  it('a replay passes the same live read: refused once the grant ended', async () => {
    const body = termsDraft();
    await draftBy(doomed[0], body);
    await db.prisma.access_grants.updateMany({
      where: { principal_id: doomed[0] },
      data: { status: 'REVOKED' },
    });
    await call(`${BASE}/versions`, body).expect(403);
  });

  /**
   * Runs `change` between the two authority reads. The first transaction of a
   * write records the roster order for the first read; the second is the
   * writing one, and `change` runs as it opens.
   */
  function beforeTheWrite(change: () => Promise<unknown>): () => void {
    const client = db.prisma as unknown as {
      $transaction: (...args: unknown[]) => Promise<unknown>;
    };
    const run = client.$transaction;
    let opened = 0;
    const restore = () => {
      client.$transaction = run;
    };
    client.$transaction = async (...args: unknown[]) => {
      opened += 1;
      if (opened === 2) await change();
      return run.apply(client, args);
    };
    return restore;
  }

  it.each([
    [
      1,
      'the step-up ended',
      'LIFECYCLE.STEP_UP.REQUIRED',
      () =>
        db.prisma
          .$executeRaw`UPDATE public.session_elevations SET revoked_at = clock_timestamp() WHERE user_id = ${userId}::uuid AND revoked_at IS NULL`,
    ],
    [
      2,
      'the grant was revoked',
      'LIFECYCLE.OPERATION.NOT_GRANTED',
      () =>
        db.prisma.access_grants.updateMany({
          where: { principal_id: userId },
          data: { status: 'REVOKED' },
        }),
    ],
  ])(
    'operator %i: refuses and writes nothing when %s while the write waited',
    async (which, _name, code, change) => {
      await actAs(doomed[which]);
      const before = await written();
      const restore = beforeTheWrite(change);
      try {
        const refused = await call(`${BASE}/versions`, termsDraft());
        expect(refused.status).toBe(403);
        expect(refused.body).toMatchObject({ code });
      } finally {
        restore();
      }
      expect(await written()).toBe(before);
    },
  );

  it('drafts and approves a school offer by two admitted operators, never one', async () => {
    const effective = soon();
    for (const version of VERSIONS) {
      userId = author;
      await elevate();
      const made = await call(`${BASE}/versions`, {
        ...version,
        effective_at: effective,
        intent_id: randomUUID(),
      }).expect(201);
      userId = reviewer;
      sessionId = randomUUID();
      await elevate();
      // The scheduled trial terms of the test above are replaced, by name.
      const listed = await call(`${BASE}/versions?kind=${version.kind}`).expect(
        200,
      );
      const items = (
        listed.body as {
          items: { state: string; version_id: string; effective_at: string }[];
        }
      ).items;
      await call(
        `${BASE}/versions/${(made.body as { id: string }).id}/approve`,
        {
          intent_id: randomUUID(),
          supersedes_version_ids: items
            .filter(
              (item) =>
                item.state === 'approved' &&
                Date.parse(item.effective_at) > Date.parse(effective),
            )
            .map((item) => item.version_id),
        },
      ).expect(201);
    }
    await new Promise((done) =>
      setTimeout(done, Date.parse(effective) - Date.now() + 500),
    );
    userId = author;
    // A newer price that only one operator has written counts for nothing.
    const newer = soon();
    await elevate();
    await call(`${BASE}/versions`, {
      kind: 'price_list',
      prices: {
        KENYA: { ...price, unit_minor: '99999' },
        AFRICA: price,
        WORLD: price,
      },
      effective_at: newer,
      intent_id: randomUUID(),
    }).expect(201);
    await new Promise((done) =>
      setTimeout(done, Date.parse(newer) - Date.now() + 500),
    );
    const listed = await call(`${BASE}/versions?kind=price_list`).expect(200);
    expect(listed.body).toMatchObject({
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
    });
    expect(
      (listed.body as { items: { state: string }[] }).items
        .map((item) => item.state)
        .sort(),
      // With the version the migration seeded, which carries no approval.
    ).toEqual(['approved', 'draft', 'unapproved']);
    await elevate();
    const elsewhere = await call(
      `${BASE}/schools/${randomUUID()}/offers`,
      offerDraft(),
    ).expect(404);
    expect(JSON.stringify(elsewhere.body)).toContain('RESOURCE');
    expect(JSON.stringify(elsewhere.body)).not.toContain('price_amount');
    await elevate();
    const offer = await call(
      `${BASE}/schools/${schoolId}/offers`,
      offerDraft(),
    ).expect(201);
    expect(offer.body).toMatchObject({
      state: 'draft',
      tenant_id: school.tenantId,
      school_id: schoolId,
      currency: 'KES',
      active_students: '3',
      amount_minor: '37035',
      price_amount: '370.35',
    });
    const path = `${BASE}/school-offers/${(offer.body as { offer_id: string }).offer_id}/approve`;
    await call(path, { intent_id: randomUUID() }).expect(409);
    userId = reviewer;
    sessionId = randomUUID();
    await elevate();
    const approved = await call(path, { intent_id: randomUUID() }).expect(201);
    expect(approved.body).toMatchObject({
      state: 'approved',
      price_amount: '370.35',
    });
  });
});
