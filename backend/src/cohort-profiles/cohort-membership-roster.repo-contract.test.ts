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
import { COHORT_PROFILE_STEP_UP } from './cohort-profiles-capability.port';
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
  const mod = await Test.createTestingModule({
    imports: [
      CohortProfilesModule,
      {
        module: MembershipRuntime,
        global: true,
        providers: [
          { provide: PrismaService, useValue: prisma },
          { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
        ],
        exports: [PrismaService, RELEASE_AUTHORITY_BOOT],
      },
    ],
  })
    .overrideProvider(OPERATOR_ROSTER_SOURCE)
    .useValue({ current: () => Promise.resolve(roster) })
    .overrideProvider(COHORT_PROFILE_STEP_UP)
    .useValue({ hasFreshElevation: () => Promise.resolve(steppedUp) })
    .compile();
  app = mod.createNestApplication();
  app.useGlobalGuards(
    new BffRequestIntakeGuard(policy, {
      authenticate: jest.fn().mockImplementation(async () => ({
        sub: userId,
        userId,
        tenant_id: null,
      })),
    }),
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
) {
  const members = canonicalJson(
    [...tenants].sort().map((t) => ({ school_id: null, tenant_id: t })),
  );
  const bytes = signEnvelope(
    {
      schema: COHORT_CHANGE_SCHEMA,
      target_key: deploymentTargetKey(TEST_TARGET),
      cohort_id: cohort,
      expected_revision: revision - 1,
      new_revision: revision,
      membership_digest: sha256Digest(members),
    },
    [signer],
  );
  const ctx = bootControlContext(boot, process.env, new Date())!;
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
    const schools = await call(
      'publisher',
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
});
