/**
 * Feature 08 FR-010 over real HTTP on the whole migration chain: who may draft
 * and publish profile cells, and what is read again before each effect.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { type INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { OPERATOR_ROSTER_SOURCE } from '../auth/role-grants/authority-source.ports';
import {
  INSTALLED_TARGET,
  rosterFixture,
} from '../auth/role-grants/authority-source.spec-helper';
import {
  startWholeChain,
  providerSubject,
} from '../auth/role-grants/testing/tenant-owner.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { siblingSchool } from '../common/testing/whole-chain-school.spec-helper';
import { Prisma } from '@prisma/client';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { PurposeElevationInterceptor } from '../auth/web-credentials/purpose-elevation.interceptor';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { elevationPurposeFor } from '../auth/web-credentials/elevation-purpose-routes';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { CohortProfilesModule } from './cohort-profiles.module';

jest.setTimeout(240_000);

const origin = 'https://portal.example';
const key = {
  id: 'test',
  handleKey: randomBytes(32),
  encryptionKey: randomBytes(32),
};
const policy = new BffHttpPolicy(
  origin,
  300,
  new BffSessionCrypto('test', [key]),
);
const { handle } = new BffSessionCrypto('test', [key]).createHandle();
const DRAFT = 'release.profile_cells.draft';
const PUBLISH = 'release.profile_cells.publish';
const HOUR = 3_600_000;

const PEOPLE = {
  drafter: { duties: [DRAFT], grant: 'live' },
  publisher: { duties: [PUBLISH], grant: 'live' },
  both: { duties: [DRAFT, PUBLISH], grant: 'live' },
  unnamed: { duties: [], grant: 'live' },
  member: { duties: ['release.cohort_membership.draft'], grant: 'live' },
  ungranted: { duties: [DRAFT, PUBLISH], grant: 'none' },
  label: { duties: [DRAFT, PUBLISH], grant: 'none' },
  sibling: { duties: [DRAFT, PUBLISH], grant: 'none' },
  foreign: { duties: [DRAFT, PUBLISH], grant: 'none' },
  revoked: { duties: [DRAFT, PUBLISH], grant: 'revoked' },
} as const;
type Who = keyof typeof PEOPLE;

let app: INestApplication;
let db: Awaited<ReturnType<typeof startWholeChain>>;
const ids = {} as Record<Who, string>;
const A = randomUUID();
const B = randomUUID();
let userId = '';
let steppedUp = true;
const sessions = new Map<string, string>();
const missingSession = randomUUID();
async function elevate(userId: string, now = Date.now()) {
  const sessionId = randomUUID();
  sessions.set(userId, sessionId);
  await new SessionElevationStore(db.prisma).grant(
    { userId, sessionId, sessionGeneration: 1, tenantId: null },
    'PLATFORM_TENANT_LIFECYCLE',
    { id: 'factor-1', version: 1 },
    'PASSWORD_TOTP',
    now,
  );
}
let support = false;
let loss = '';

async function person(grant: 'live' | 'none' | 'revoked'): Promise<string> {
  const { prisma } = db;
  const { id, email } = await providerSubject(prisma);
  await prisma.$executeRaw`INSERT INTO public.profiles (id, status, email) VALUES (${id}::uuid, 'active', ${email}) ON CONFLICT (id) DO UPDATE SET status = 'active'`;
  if (grant === 'none') return id;
  const digest = createHash('sha256').update(id).digest('hex');
  await prisma.access_grants.create({
    data: {
      principal_id: id,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      operations: ['platform.tenant.provision'],
      mfa_condition: 'REQUIRED',
      effective_from: new Date(Date.now() - HOUR),
      status: grant === 'revoked' ? 'REVOKED' : 'ACTIVE',
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: digest,
      grant_key: digest,
    },
  });
  return id;
}

const providerSession = (id: string) => `provider-${id}`;

/** The provider-verified second factor of this person's session. */
async function secondFactor(id: string) {
  await db.prisma.$executeRawUnsafe(
    `INSERT INTO public.bff_session_principals (user_id, epoch) VALUES ('${id}', 0) ON CONFLICT (user_id) DO NOTHING`,
  );
  await db.prisma.$executeRawUnsafe(
    `DELETE FROM public.auth_mfa_elevations WHERE subject_user_id = '${id}'`,
  );
  await db.prisma.$executeRawUnsafe(
    `INSERT INTO public.auth_mfa_elevations (subject_user_id, provider_session_id, factor_id, principal_epoch)
     VALUES ('${id}', '${providerSession(id)}', 'factor-1', 0)`,
  );
}

@Module({})
class MembershipRuntime {}

beforeAll(async () => {
  db = await startWholeChain();
  const { prisma } = db;
  for (const [who, spec] of Object.entries(PEOPLE)) {
    ids[who as Who] = await person(spec.grant);
  }
  for (const [id, name] of [
    [A, 'Acacia School'],
    [B, 'Baobab School'],
  ]) {
    await prisma.tenants.create({
      data: {
        id,
        name,
        slug: name.split(' ')[0].toLowerCase(),
        type: 'school',
        country_code: 'KE',
      },
    });
  }
  for (const who of ['sibling', 'foreign'] as const) {
    const tenant_id = who === 'sibling' ? A : B;
    const organization_id = await siblingSchool(prisma, tenant_id);
    const digest = createHash('sha256').update(ids[who]).digest('hex');
    await prisma.access_grants.create({
      data: {
        tenant_id,
        organization_id,
        scope_kind: 'SCHOOL',
        principal_id: ids[who],
        operations: [DRAFT, PUBLISH],
        effective_from: new Date(Date.now() - HOUR),
        status: 'ACTIVE',
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: digest,
        grant_key: digest,
      },
    });
  }
  const now = Date.now();
  const roster = rosterFixture({
    target: INSTALLED_TARGET,
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + HOUR),
    rawEntries: (Object.keys(PEOPLE) as Who[])
      .filter((who) => PEOPLE[who].duties.length > 0)
      .map((who) => ({
        person_id: ids[who],
        capabilities: [...PEOPLE[who].duties],
        effective_from: new Date(now - 60_000).toISOString(),
        expires_at: new Date(now + HOUR).toISOString(),
        revoked: false,
      })),
  }).current();
  for (const id of Object.values(ids)) {
    await elevate(id);
    await secondFactor(id);
  }
  const runtime = {
    context: {
      policy,
      crypto: new BffSessionCrypto('test', [key]),
      store: {
        load: jest.fn(async () => ({
          binding: {
            userId,
            tenantId: null,
            sessionId: steppedUp ? sessions.get(userId) : missingSession,
            generation: 1,
          },
        })),
      },
    },
    purposeElevation: new PurposeElevationVerifier({
      platformOperator: (id, now, tx) =>
        holdsLivePlatformOperator(tx ?? prisma, id, new Date(now)),
      bindings: {
        active: async () => [
          {
            id: 'factor',
            userId,
            providerFactorId: 'factor-1',
            factorVersion: 1,
            status: 'ACTIVE',
            enrolmentSessionId: null,
            enrolmentGeneration: null,
            enrolmentHandleDigest: null,
            enrolmentTenantId: null,
            replacesBindingId: null,
            lastVerifiedStep: null,
            pendingExpiresAt: null,
          },
        ],
      },
      elevations: new SessionElevationStore(prisma),
    }),
  };
  // The PGlite socket closes on duplicate-key errors. Reconnect only for
  // the read following that insert; never retry a write or fake its outcome.
  const client = prisma.$extends({
    query: {
      idempotency_keys: {
        async findFirst({ args, query }) {
          try {
            return await query(args);
          } catch (error) {
            // The driver names the closed socket by code or only by message.
            const closed =
              (error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P1017') ||
              String(error).includes('Connection terminated unexpectedly');
            if (!closed) throw error;
            return query(args);
          }
        },
      },
    },
  });
  const mod = await Test.createTestingModule({
    imports: [
      CohortProfilesModule,
      {
        module: MembershipRuntime,
        global: true,
        providers: [
          { provide: PrismaService, useValue: client },
          { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
        ],
        exports: [PrismaService, WEB_CEREMONIES_RUNTIME],
      },
    ],
  })
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({
      current: async (tx: Prisma.TransactionClient) => {
        if (loss === 'withdrawn') return null;
        if (!Object.is(tx, client)) {
          if (loss === 'roster') throw new Error('roster unavailable');
          if (loss === 'elevation')
            await tx.session_elevations.updateMany({
              where: {
                user_id: userId,
                tenant_id: null,
                session_id: sessions.get(userId),
                revoked_at: null,
              },
              data: { revoked_at: new Date() },
            });
          if (loss === 'factor')
            await tx.$executeRawUnsafe(
              `UPDATE public.auth_mfa_elevations SET revoked_at = now() WHERE subject_user_id = '${userId}' AND revoked_at IS NULL`,
            );
          if (loss === 'grant')
            await tx.access_grants.updateMany({
              where: { principal_id: userId, scope_kind: 'PLATFORM' },
              data: { status: 'REVOKED' },
            });
        }
        return roster;
      },
    })
    .compile();
  app = mod.createNestApplication();
  app.useGlobalGuards(
    new BffRequestIntakeGuard(policy, {
      authenticate: jest.fn().mockImplementation(async () => ({
        sub: userId,
        userId,
        sessionId: providerSession(userId),
        ...(userId === ids.label ? { role: 'platform_operator' } : {}),
        ...(support ? { actorSub: ids.unnamed } : {}),
        tenant_id: null,
      })),
    }),
  );
  app.useGlobalInterceptors(
    new PurposeElevationInterceptor(mod.get(WEB_CEREMONIES_RUNTIME)),
    new IdempotencyInterceptor(mod.get(PrismaService)),
  );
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
});

function call(who: Who, path: string, body?: object) {
  userId = ids[who];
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

function call(who: Who, path: string, body?: object) {
  userId = ids[who];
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

const BASE = '/profile/cells';
type Cell = { status: string };
const draftBody = (key: string, status = 'PLANNED') => ({
  intent_id: randomUUID(),
  profile_key: key,
  reason: 'evidence review',
  cells: [
    { dimension: 'locale', subject: 'en', label: 'English', status },
  ] as (Cell & Record<string, string>)[],
});
const draftCount = () => db.prisma.profile_cell_drafts.count();
const versions = () => db.prisma.profile_cell_publications.count();

async function drafted(key: string, who: Who = 'drafter'): Promise<string> {
  const res = await call(who, `${BASE}/drafts`, draftBody(key)).expect(201);
  return (res.body as { id: string }).id;
}

const publish = (who: Who, draft: string, intent_id = randomUUID()) =>
  call(who, `${BASE}/drafts/${draft}/publication`, { intent_id });

const grant = (who: Who, status: 'ACTIVE' | 'REVOKED') =>
  db.prisma.access_grants.updateMany({
    where: { principal_id: ids[who], scope_kind: 'PLATFORM' },
    data: { status },
  });

const REFUSED = [
  'unnamed',
  'member',
  'ungranted',
  'label',
  'sibling',
  'foreign',
  'revoked',
] as const;

describe('FR-010 profile cells on the roster and the stored grant', () => {
  it('goes from an empty profile to a published and then withdrawn set', async () => {
    const empty = await call(
      'publisher',
      `${BASE}/publications?profile_key=p.journey`,
    ).expect(200);
    expect(empty.body).toMatchObject({ items: [] });
    const first = await publish('publisher', await drafted('p.journey')).expect(
      201,
    );
    expect(first.body).toMatchObject({ profile_version: 1 });
    const withdrawal = await call(
      'drafter',
      `${BASE}/drafts`,
      draftBody('p.journey', 'UNAVAILABLE'),
    ).expect(201);
    const second = await publish(
      'publisher',
      (withdrawal.body as { id: string }).id,
    ).expect(201);
    expect(second.body).toMatchObject({
      profile_version: 2,
      supersedes_version: 1,
    });
  });

  it.each([...REFUSED, 'publisher'] as const)(
    'refuses a draft by the %s person and writes nothing',
    async (who) => {
      const before = await draftCount();
      await call(who, `${BASE}/drafts`, draftBody('p.refused')).expect(403);
      expect(await draftCount()).toBe(before);
    },
  );

  it.each([...REFUSED, 'drafter'] as const)(
    'refuses a publication by the %s person and writes nothing',
    async (who) => {
      const draft = await drafted('p.nopublish');
      const before = await versions();
      await publish(who, draft).expect(403);
      expect(await versions()).toBe(before);
    },
  );

  it('refuses both writes without a fresh step-up or in a support session', async () => {
    const draft = await drafted('p.stepup');
    const before = [await draftCount(), await versions()];
    for (const turn of ['stepup', 'support'] as const) {
      steppedUp = turn !== 'stepup';
      support = turn === 'support';
      try {
        await call('drafter', `${BASE}/drafts`, draftBody('p.stepup')).expect(
          403,
        );
        await publish('publisher', draft).expect(403);
      } finally {
        steppedUp = true;
        support = false;
      }
    }
    expect([await draftCount(), await versions()]).toEqual(before);
  });

  it('never lets the author publish, also in a second session', async () => {
    const draft = await drafted('p.own', 'both');
    await elevate(ids.both);
    const res = await publish('both', draft).expect(403);
    expect(res.body).toMatchObject({
      code: 'RELEASE.TRANSITION.NOT_PERMITTED',
    });
  });

  it('lists the profile choices for either cell duty and for nobody else', async () => {
    const path = '/profile/operator-choices/profiles';
    await call('drafter', path).expect(200);
    await call('publisher', path).expect(200);
    for (const who of REFUSED) await call(who, path).expect(403);
  });

  it('refuses the same intent from another person', async () => {
    const body = draftBody('p.intent');
    const res = await call('drafter', `${BASE}/drafts`, body).expect(201);
    await call('both', `${BASE}/drafts`, body).expect(409);
    const intent = randomUUID();
    const draft = (res.body as { id: string }).id;
    await publish('publisher', draft, intent).expect(201);
    await publish('both', draft, intent).expect(409);
  });

  it('publishes only the newest draft of a key', async () => {
    const older = await drafted('p.newest');
    await drafted('p.newest');
    await publish('publisher', older).expect(409);
  });

  it('takes no applicability cell: APPLIES is refused with nothing written', async () => {
    const before = await draftCount();
    await call('drafter', `${BASE}/drafts`, draftBody('p.a', 'APPLIES')).expect(
      400,
    );
    expect(await draftCount()).toBe(before);
  });

  it.each(['draft', 'publish'] as const)(
    '%s reads authority after the lock and before a stored answer',
    async (act) => {
      const draft = act === 'draft';
      const who = draft ? 'drafter' : 'publisher';
      const path = draft
        ? `${BASE}/drafts`
        : `${BASE}/drafts/${await drafted(`p.lock.${act}`)}/publication`;
      const body = draft
        ? draftBody(`p.lock.${act}`)
        : { intent_id: randomUUID() };
      const count = draft ? draftCount : versions;
      const before = await count();
      const send = () =>
        call(who, path, body).set('Idempotency-Key', body.intent_id);
      try {
        for (loss of ['withdrawn', 'grant', 'roster', 'elevation', 'factor']) {
          await send().expect(403);
          expect(await count()).toBe(before);
          await grant(who, 'ACTIVE');
          await elevate(ids[who]);
          await secondFactor(ids[who]);
        }
        loss = '';
        // The refused attempts left the key free.
        const first = await send().expect(201);
        const again = await send().expect(201);
        expect(again.body).toEqual(first.body);
        expect(await count()).toBe(before + 1);
        await grant(who, 'REVOKED');
        await send().expect(403);
        await grant(who, 'ACTIVE');
        loss = 'withdrawn';
        await send().expect(403);
        loss = '';
        steppedUp = false;
        await send().expect(403);
        expect(elevationPurposeFor('ProfileCellsController', act)).toBe(
          'PLATFORM_TENANT_LIFECYCLE',
        );
      } finally {
        loss = '';
        steppedUp = true;
        await grant(who, 'ACTIVE');
        await elevate(ids[who]);
      }
    },
  );
});
