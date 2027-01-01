/**
 * Feature 08 FR-011 and FR-013 AC5 over real HTTP on the whole migration
 * chain: who may draft and publish, and which stored signed change publishes.
 * The signed changes are committed by release authority's own writer with keys
 * generated here.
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
import { bootControlContext } from '../release-authority/release-authority-control-context.helper';
import {
  canonicalJson,
  sha256Digest,
} from '../release-authority/release-authority-canonical.helper';
import { commitCohortChange } from '../release-authority/release-authority-cohort-change.helper';
import { COHORT_CHANGE_SCHEMA } from '../release-authority/release-authority-control-document.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { deploymentTargetKey } from '../release-authority/release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  signEnvelope,
  testObservation,
  testPolicy,
  testSigner,
  type TestSigner,
} from '../release-authority/testing/release-authority.fixtures';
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
const DRAFT = 'release.cohort_membership.draft';
const PUBLISH = 'release.cohort_membership.publish';
const HOUR = 3_600_000;

const owner = testSigner('membership-owner');
const forger = testSigner('membership-owner');
const policyBytes = JSON.stringify(
  testPolicy([
    { signer: owner, roles: ['OWNER_APPROVER', 'RECOVERY_ROOT'] },
    { signer: testSigner('artifact-key'), roles: ['ARTIFACT_SIGNER'] },
    { signer: testSigner('profile-key'), roles: ['PROFILE_SIGNER'] },
  ]),
);
const observation = testObservation();
const boot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation,
  catalogue: {
    digest: TEST_CATALOGUE_DIGEST,
    ids: observation.catalogue_ids,
  },
  target: TEST_TARGET,
  artifact_manifest_digest: sha256Digest('membership-artifact'),
};

const PEOPLE = {
  drafter: { duties: [DRAFT], grant: 'live' },
  publisher: { duties: [PUBLISH], grant: 'live' },
  both: { duties: [DRAFT, PUBLISH], grant: 'live' },
  unnamed: { duties: [], grant: 'live' },
  reader: { duties: ['profile.claims.read'], grant: 'live' },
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
  for (const id of Object.values(ids)) await elevate(id);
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
          { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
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

const BASE = '/control/cohort-memberships';
const draftBody = (tenant: string, status = 'ACTIVE', cohort = 'pilot') => ({
  intent_id: randomUUID(),
  tenant_id: tenant,
  cohort_key: cohort,
  status,
  reason: 'cohort review',
});

async function drafted(
  tenant: string,
  status = 'ACTIVE',
  cohort = 'pilot',
  who: Who = 'drafter',
): Promise<string> {
  const res = await call(
    who,
    `${BASE}/drafts`,
    draftBody(tenant, status, cohort),
  ).expect(201);
  return (res.body as { id: string }).id;
}

const publish = (who: Who, draft: string, tenant: string, receipt: string) =>
  call(who, `${BASE}/drafts/${draft}/publication`, {
    intent_id: randomUUID(),
    tenant_id: tenant,
    receipt_ref: receipt,
  });

/** One signed cohort revision through release authority's own writer. */
async function signed(
  cohort: string,
  revision: number,
  tenants: string[],
  signer: TestSigner = owner,
  source = boot,
) {
  const members = canonicalJson(
    [...tenants].sort().map((t) => ({ school_id: null, tenant_id: t })),
  );
  const bytes = signEnvelope(
    {
      schema: COHORT_CHANGE_SCHEMA,
      target_key: deploymentTargetKey(source.target),
      cohort_id: cohort,
      expected_revision: revision - 1,
      new_revision: revision,
      membership_digest: sha256Digest(members),
    },
    [signer],
  );
  const ctx = bootControlContext(source, process.env, new Date())!;
  return db.prisma.$transaction((tx) =>
    commitCohortChange(tx, bytes, members, ctx, 'membership-test'),
  );
}

async function effectId(cohort: string, revision: number): Promise<string> {
  const row = await db.prisma.release_authority_cohort_revisions.findFirst({
    where: { cohort_id: cohort, revision },
    select: { effect_id: true },
  });
  return row!.effect_id;
}

const versions = () => db.prisma.cohort_membership_versions.count();

describe('FR-011 cohort membership on the roster and the signed change', () => {
  it.each(['unnamed', 'ungranted', 'revoked', 'publisher'] as const)(
    'refuses a draft by the %s person and writes nothing',
    async (who) => {
      await call(who, `${BASE}/drafts`, draftBody(A)).expect(403);
      expect(await db.prisma.cohort_membership_drafts.count()).toBe(0);
    },
  );

  it('refuses a draft and a publication without a fresh step-up', async () => {
    steppedUp = false;
    await call('drafter', `${BASE}/drafts`, draftBody(A)).expect(403);
    await publish('publisher', randomUUID(), A, randomUUID()).expect(403);
    steppedUp = true;
    expect(await db.prisma.cohort_membership_drafts.count()).toBe(0);
  });

  it('refuses a publication with no signed change, and a forged one', async () => {
    const draft = await drafted(A);
    const none = await call(
      'publisher',
      `${BASE}/drafts/${draft}/signed-changes?tenant_id=${A}`,
    ).expect(200);
    expect(none.body).toEqual({ items: [] });
    await publish('publisher', draft, A, randomUUID()).expect(403);
    await publish('publisher', draft, A, 'typed-reference').expect(403);
    const forged = await signed('pilot', 1, [A], forger);
    expect(forged.outcome).toBe('REFUSED');
    await publish('publisher', draft, A, randomUUID()).expect(403);
    expect(await versions()).toBe(0);
  });

  it('refuses the drafter, and a signed change for something else', async () => {
    expect((await signed('pilot', 1, [A])).outcome).toBe('COMMITTED');
    const receipt = await effectId('pilot', 1);
    await publish(
      'both',
      await drafted(A, 'ACTIVE', 'pilot', 'both'),
      A,
      receipt,
    ).expect(403);
    // Another tenant, another cohort, another status.
    await publish('publisher', await drafted(B), B, receipt).expect(403);
    await publish(
      'publisher',
      await drafted(A, 'ACTIVE', 'wider'),
      A,
      receipt,
    ).expect(403);
    await publish('publisher', await drafted(A, 'REMOVED'), A, receipt).expect(
      403,
    );
    // Another draft id of another tenant is unknown to this one.
    await publish('publisher', await drafted(B), A, receipt).expect(404);
    for (const who of ['unnamed', 'ungranted', 'revoked'] as const) {
      await publish(who, await drafted(A), A, receipt).expect(403);
    }
    expect(await versions()).toBe(0);
  });

  it('J023: school list, signed cohort, then the claims read, the whole way', async () => {
    const before = await call(
      'reader',
      '/profile/operator-choices/schools?search=Acacia',
    ).expect(200);
    expect(before.body).toMatchObject({
      items: [{ id: A, cohort_key: null }],
    });
    const draft = await drafted(A);
    const list = await call(
      'publisher',
      `${BASE}/drafts/${draft}/signed-changes?tenant_id=${A}`,
    ).expect(200);
    const [item] = (
      list.body as { items: { effect_id: string; signer_roles: string[] }[] }
    ).items;
    expect(item.effect_id).toBe(await effectId('pilot', 1));
    expect(item.signer_roles).toEqual(['OWNER_APPROVER', 'RECOVERY_ROOT']);
    await publish('publisher', draft, A, item.effect_id).expect(201);
    expect(await versions()).toBe(1);
    const selection = await call(
      'publisher',
      '/profile/operator-choices/schools?search=Acacia',
    ).expect(200);
    expect(selection.body.items).toEqual([{ id: A, name: 'Acacia School' }]);
    const schools = await call(
      'reader',
      '/profile/operator-choices/schools?search=Acacia',
    ).expect(200);
    expect(schools.body).toMatchObject({
      items: [{ id: A, cohort_key: 'pilot' }],
    });
    const claims = await call('reader', `/profile/claims/tenants/${A}`).expect(
      200,
    );
    expect(claims.body).toMatchObject({ cells: expect.any(Array) });
    await call('unnamed', `/profile/claims/tenants/${A}`).expect(403);
    const cohorts = await call(
      'drafter',
      '/profile/operator-choices/cohorts',
    ).expect(200);
    expect(cohorts.body).toMatchObject({ items: [{ cohort_key: 'pilot' }] });
    await call('unnamed', '/profile/operator-choices/cohorts').expect(403);
  });

  it('refuses a superseded signed change', async () => {
    const draft = await drafted(A);
    const old = await effectId('pilot', 1);
    expect((await signed('pilot', 2, [B])).outcome).toBe('COMMITTED');
    await publish('publisher', draft, A, old).expect(403);
    expect(await versions()).toBe(1);
  });

  it('AC2 refuses the same intent from another person', async () => {
    const body = draftBody(A);
    await call('drafter', `${BASE}/drafts`, body).expect(201);
    await call('both', `${BASE}/drafts`, body).expect(409);
  });

  it('AC6 accepts signed identifiers and excludes inactive tenants', async () => {
    await call(
      'drafter',
      `${BASE}/drafts`,
      draftBody(A, 'ACTIVE', 'bad value'),
    ).expect(400);
    await drafted(A, 'ACTIVE', 'A:/'.padEnd(64, 'b'));
    await call(
      'drafter',
      `${BASE}/drafts`,
      draftBody(A, 'ACTIVE', 'a'.repeat(65)),
    ).expect(400);
    expect((await signed('Pilot:2026', 1, [A])).outcome).toBe('COMMITTED');
    await drafted(A, 'ACTIVE', 'Pilot:2026');
    for (const status of ['archived', 'decommissioned']) {
      await db.prisma.tenants.update({ where: { id: B }, data: { status } });
      const page = await call(
        'drafter',
        '/profile/operator-choices/schools?search=Baobab',
      ).expect(200);
      expect(page.body.items).toEqual([]);
    }
  });

  it('AC6 ignores a signed cohort on another deployment', async () => {
    const target = { ...TEST_TARGET, instance_id: 'test-instance-2' };
    const bytes = JSON.stringify({
      ...JSON.parse(policyBytes),
      deployment_targets: [target],
    });
    const source = {
      ...boot,
      target,
      policy_bytes: bytes,
      anchor_digest: sha256Digest(bytes),
      observation: { ...observation, target },
    };
    expect((await signed('elsewhere', 1, [B], owner, source)).outcome).toBe(
      'COMMITTED',
    );
    const page = await call(
      'drafter',
      '/profile/operator-choices/cohorts',
    ).expect(200);
    expect(page.body.items).not.toContainEqual({ cohort_key: 'elsewhere' });
  });

  it.each(['label', 'sibling', 'foreign'] as const)(
    'AC-A refuses %s on both writes and the picker',
    async (who) => {
      await call(who, `${BASE}/drafts`, draftBody(A)).expect(403);
      await publish(who, randomUUID(), A, randomUUID()).expect(403);
      await call(who, '/profile/operator-choices/schools').expect(403);
    },
  );

  it('AC2 refuses the author in a second session and support sessions', async () => {
    const id = await drafted(A, 'ACTIVE', 'Pilot:2026', 'both');
    await elevate(ids.both);
    await publish('both', id, A, await effectId('Pilot:2026', 1)).expect(403);
    await drafted(A, 'ACTIVE', 'Pilot:2026');
    await publish('publisher', id, A, await effectId('Pilot:2026', 1)).expect(
      409,
    );
    const stale = await call(
      'publisher',
      `${BASE}/drafts/${id}/signed-changes?tenant_id=${A}`,
    ).expect(200);
    expect(stale.body.items).toEqual([]);
    support = true;
    try {
      await call('drafter', `${BASE}/drafts`, draftBody(A)).expect(403);
    } finally {
      support = false;
    }
  });

  it.each(['draft', 'publish'] as const)(
    'AC1 AC-B %s checks authority in transaction and before replay',
    async (act) => {
      const draft = act === 'draft';
      const who = draft ? 'drafter' : 'publisher';
      const path = draft
        ? `${BASE}/drafts`
        : `${BASE}/drafts/${await drafted(A, 'ACTIVE', 'Pilot:2026')}/publication`;
      const body = draft
        ? draftBody(A, 'ACTIVE', 'Pilot:2026')
        : {
            intent_id: randomUUID(),
            tenant_id: A,
            receipt_ref: await effectId('Pilot:2026', 1),
          };
      const count = draft
        ? () => db.prisma.cohort_membership_drafts.count()
        : versions;
      const before = await count();
      const send = (input: object = body) =>
        call(who, path, input).set('Idempotency-Key', body.intent_id);
      try {
        steppedUp = false;
        await send().expect(403);
        steppedUp = true;
        await elevate(ids[who], Date.now() - HOUR);
        await send().expect(403);
        await elevate(ids[who]);
        if (draft) await send({ ...body, reason: 'edited' }).expect(409);
        for (loss of ['withdrawn', 'grant', 'roster', 'elevation']) {
          await send().expect(403);
          expect(await count()).toBe(before);
        }
        loss = '';
        await send().expect(201);
        await send().expect(201);
        expect(await count()).toBe(before + 1);
        const grant = (status: 'ACTIVE' | 'REVOKED') =>
          db.prisma.access_grants.updateMany({
            where: { principal_id: ids[who], scope_kind: 'PLATFORM' },
            data: { status },
          });
        await grant('REVOKED');
        try {
          await send().expect(403);
        } finally {
          await grant('ACTIVE');
        }
        loss = 'withdrawn';
        await send().expect(403);
        loss = '';
        steppedUp = false;
        await send().expect(403);
        steppedUp = true;
        await elevate(ids[who], Date.now() - HOUR);
        await send().expect(403);
        expect(elevationPurposeFor('CohortMembershipsController', act)).toBe(
          'PLATFORM_TENANT_LIFECYCLE',
        );
      } finally {
        loss = '';
        steppedUp = true;
        await elevate(ids[who]);
      }
    },
  );

  // Last: publishes with the signed change the earlier tests committed.
  it('AC2 refuses the same publish intent from another person', async () => {
    const draft = await drafted(A, 'ACTIVE', 'Pilot:2026');
    const body = {
      intent_id: randomUUID(),
      tenant_id: A,
      receipt_ref: await effectId('Pilot:2026', 1),
    };
    const path = `${BASE}/drafts/${draft}/publication`;
    await call('publisher', path, body).expect(201);
    await call('both', path, body).expect(409);
  });
});
