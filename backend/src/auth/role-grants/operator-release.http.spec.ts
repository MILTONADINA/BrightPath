import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { BffHttpPolicy, BFF_COOKIE } from '../bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../bff-request-intake.guard';
import { BffSessionCrypto } from '../bff-session-crypto.helper';
import { SupabaseGuard } from '../supabase.guard';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import { PurposeElevationInterceptor } from '../web-credentials/purpose-elevation.interceptor';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';
import { WEB_CEREMONIES_RUNTIME } from '../web-ceremonies/web-ceremonies.token';
import { PrismaService } from '../../prisma/prisma.service';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { RELEASE_AUTHORITY_BOOT } from '../../release-authority/release-authority-gate.helper';
import {
  AUTHOR,
  APPROVER,
  TENANT_A,
  makeOfferDb,
  offerRow,
  presented,
} from '../../tenancy-lifecycle/testing/offer-db.fixture';
import { TenantSubscriptionTermsController } from '../../tenancy-lifecycle/tenant-subscription-terms.controller';
import { TenantTrialService } from '../../tenancy-lifecycle/tenant-trial.service';
import { ActivationOffersService } from '../../tenancy-lifecycle/activation-offers.service';
import { SubscriptionActivationService } from '../../tenancy-lifecycle/subscription-activation.service';
import { SubscriptionCacheService } from '../../subscriptions/subscription-cache.service';
import { EntitlementSuspensionController } from '../../tenancy-lifecycle/entitlement-suspension.controller';
import { EntitlementSuspensionService } from '../../tenancy-lifecycle/entitlement-suspension.service';
import {
  TenancyLifecycleAuthority,
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { SessionElevationTenancyLifecycleStepUp } from '../../tenancy-lifecycle/session-elevation-step-up.adapter';
import { OperatorDraftsController } from '../../cohort-profiles/operator-drafts.controller';
import { OperatorDraftsService } from '../../cohort-profiles/operator-drafts.service';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import { ReleaseControlReadService } from '../../cohort-profiles/release-control-read.service';
import { ReleaseManifestAdmissionService } from '../../cohort-profiles/release-manifest-admission.service';
import { ReleaseManifestTransitionService } from '../../cohort-profiles/release-manifest-transition.service';
import {
  cleanFacts,
  manifestBytes,
  registry,
  sig,
} from './operator-manifest.spec-helper';
import { AncestryReleaseProvenance } from '../../cohort-profiles/release-ancestry.helper';
const promoter = '88888888-8888-4888-8888-888888888888';
/** Holds the live operator grant and one roster duty that serves no route here. */
const onlooker = '99999999-9999-4999-8999-999999999999';
import { ManifestTransitionAuthority } from './manifest-transition-authority';
import {
  RoleGrantResolver,
  holdsLivePlatformOperator,
} from './role-grant.resolver';
import {
  RoleGrantCohortProfilesGrants,
  RoleGrantTenancyLifecycleGrants,
} from './role-grant-module-adapters';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { memoryRosterMark } from './authority-source.spec-helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from './authority-source.ports';
import { PlatformService } from '../../platform/platform.service';
import { PlatformSubscriptionsController } from '../../platform/platform-subscriptions.controller';
import { PlatformInvitationListController } from '../../identity/platform-invitation-list.controller';
import { TenantChoicesController } from '../../tenancy-lifecycle/tenant-choices.controller';
import { TrialOffersController } from '../../tenancy-lifecycle/trial-offers.controller';
import { sign } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  sha256Digest,
  signingPayload,
} from '../../release-authority/release-authority-canonical.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from '../../release-authority/testing/release-authority.fixtures';
import { OPERATOR_ROSTER_SCHEMA } from './authority-operator-roster.helper';
import {
  InstalledOperatorRosterSource,
  OPERATOR_ROSTER_FILE_ENV,
} from './operator-roster.source';

const owner = testSigner('owner-key');
const policy = testPolicy([
  { signer: owner, roles: ['OWNER_APPROVER'] },
  { signer: testSigner('artifact-key'), roles: ['ARTIFACT_SIGNER'] },
  { signer: testSigner('profile-key'), roles: ['PROFILE_SIGNER'] },
]);
const bytes = JSON.stringify(policy);
const boot = {
  policy_bytes: bytes,
  anchor_digest: sha256Digest(bytes),
  observation: testObservation({ target: TEST_TARGET }),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
  target: TEST_TARGET,
  artifact_manifest_digest: sha256Digest('installed-artifact-manifest'),
};

function rosterRecord(): string {
  const body = {
    schema: OPERATOR_ROSTER_SCHEMA,
    target: TEST_TARGET,
    sequence: 1,
    issued_at: new Date(Date.now() - 60_000).toISOString(),
    expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    entries: [AUTHOR, APPROVER, promoter, onlooker].map((person_id) => ({
      person_id,
      capabilities:
        person_id === onlooker
          ? ['saas.catalog.approve']
          : [
              'saas.catalog.manage',
              'saas.catalog.approve',
              'release.manifest.draft',
              'release.manifest.admit',
              'release.manifest.read',
              'release.cohort.read',
              'release.manifest.transition',
              'identity.platform_administrator.invitation_manage',
              'saas.trial.start',
              'saas.suspend',
            ],
      effective_from: new Date(Date.now() - 30000).toISOString(),
      expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
      revoked: false,
    })),
  };
  const signature = sign(
    null,
    signingPayload(OPERATOR_ROSTER_SCHEMA, body),
    owner.privateKey,
  ).toString('base64');
  return JSON.stringify({
    body,
    signatures: [{ key_id: 'owner-key', algorithm: 'ed25519', signature }],
  });
}
const crypto = new BffSessionCrypto('test', [
  {
    id: 'test',
    handleKey: Buffer.alloc(32, 1),
    encryptionKey: Buffer.alloc(32, 2),
  },
]);
const origin = 'https://portal.test';
const { handle } = crypto.createHandle();
const policyHttp = new BffHttpPolicy(origin, 3600, crypto);
const pending = offerRow({
  state: 'draft',
  approved_by: null,
  approved_at: null,
});
const trialOffer = offerRow({
  id: '55555555-5555-4555-8555-555555555555',
  offer_key: 'trial',
  trial_days: 7,
  trial_conversion: 'none',
  valid_from: new Date(Date.now() - 60000),
  valid_to: new Date(Date.now() + 600000),
});
const db = makeOfferDb([pending, trialOffer]);
const sub = '66666666-6666-4666-8666-666666666666';
const suspension = '77777777-7777-4777-8777-777777777777';
const records: Record<string, unknown>[] = [];
const events: Record<string, unknown>[] = [];
type Data = { data: Record<string, unknown> };
const match = ({ where }: { where: Record<string, unknown> }) =>
  records.find((r) => Object.entries(where).every(([k, v]) => r[k] === v));
const grants = [AUTHOR, APPROVER, promoter, onlooker].map((principal_id) => ({
  id: principal_id,
  principal_id,
  scope_kind: 'PLATFORM',
  role: 'platform_operator',
  tenant_id: null,
  organization_id: null,
}));
let userId = AUTHOR,
  label = false,
  expired = false,
  support = false,
  elevated = false,
  granted = true;
let tenant: string | null = null;
const profile = () => ({
  id: userId,
  tenant_id: tenant,
  status: 'active',
  archived_at: null,
});
const grantRead = jest.fn(
  async ({
    where,
  }: {
    where: { principal_id: string; role: string; scope_kind: string };
  }) =>
    grants.filter(
      (g) =>
        granted &&
        g.principal_id === where.principal_id &&
        g.role === where.role &&
        g.scope_kind === where.scope_kind,
    ),
);
const drafts: Record<string, string>[] = [];
let admitted: Record<string, unknown> | undefined;
const tables = {
  ...db.tx,
  profiles: {
    findUnique: profile,
    findFirst: profile,
    findMany: () => [profile()],
  },
  access_grants: { findMany: grantRead },
  release_authority_key_revocations: { findMany: async () => [] },
  platform_grant_revocations: { findMany: async () => [] },

  $queryRaw: async (query: { sql?: string }) =>
    query.sql?.includes('cohort_membership_versions')
      ? []
      : [{ generation: 1n, id: TENANT_A }],
  tenant_subscription: {
    findFirst: async ({
      where,
    }: {
      where: { id: string; tenant_id: string };
    }) =>
      where.id === sub && where.tenant_id === TENANT_A
        ? { id: sub, status: 'active' }
        : null,
  },
  entitlement_operation_maps: {
    groupBy: async () => [{ entitlement_key: 'messaging' }],
    findMany: async () => [
      { entitlement_key: 'messaging', operation_id: 'MESSAGE_SEND' },
    ],
  },
  entitlement_suspension_events: {
    findUnique: async ({
      where,
    }: {
      where: { tenant_id_intent_id: Record<string, string> };
    }) =>
      events.find((event) =>
        Object.entries(where.tenant_id_intent_id).every(
          ([k, v]) => event[k] === v,
        ),
      ) ?? null,
    create: async ({ data }: Data) => events.push(data),
  },
  entitlement_suspensions: {
    findFirst: match,
    findMany: async ({ where }: { where: Record<string, unknown> }) =>
      records.filter((r) =>
        Object.entries(where).every(([k, v]) => r[k] === v),
      ),
    create: async ({ data }: Data) => {
      const row = { ...data, id: suspension };
      records.push(row);
      return row;
    },
    updateMany: async (args: Data & Parameters<typeof match>[0]) => {
      const row = match(args);
      if (!row) return { count: 0 };
      Object.assign(row, args.data);
      return { count: 1 };
    },
  },
  platform_operator_drafts: {
    findUnique: async () => null,
    create: async ({ data }: { data: Record<string, string> }) => {
      drafts.push(data);
      return { ...data, id: AUTHOR, created_at: new Date() };
    },
    findFirst: async ({ where }: { where: Record<string, string> }) =>
      drafts.find((d) => Object.entries(where).every(([k, v]) => d[k] === v)),
  },
  release_manifests: {
    findMany: async () => [],
    findUnique: async () => admitted ?? null,
    findFirst: async () =>
      admitted ?? { sequence: 5, manifest_digest: 'a'.repeat(64) },
    create: async ({ data }: Data) => {
      admitted = { ...data, id: AUTHOR };
      return admitted;
    },
    updateMany: async ({
      where,
      data,
    }: Data & { where: { id: unknown; state: string } }) => {
      if (!admitted || where.id !== AUTHOR || where.state !== admitted.state)
        return { count: 0 };
      Object.assign(admitted, data);
      return { count: 1 };
    },
  },
  manifest_transitions: {
    findUnique: async () => null,
    create: async ({ data }: Data) => ({ ...data, id: AUTHOR }),
  },
  identity_invitations: {
    findMany: jest.fn(async () => [
      {
        id: AUTHOR,
        version: 1,
        state: 'pending',
        created_at: new Date(0),
      },
    ]),
  },
  cohort_members: { findMany: async () => [] },
  tenants: {
    ...db.tx.tenants,
    findMany: jest.fn(async () => [
      { id: TENANT_A, name: 'School A', domain: null },
    ]),
  },
  control_plane_audit_facts: {
    ...db.tx.control_plane_audit_facts,
    findMany: async () => [],
  },
};
const prisma = asPrisma({
  ...tables,
  $transaction: (fn: (tx: typeof tables) => Promise<object>) => fn(tables),
  session_elevations: {
    findFirst: async () =>
      elevated
        ? {
            tenant_id: null,
            user_id: userId,
            session_id: 'session',
            session_generation: 1,
            purpose: 'PLATFORM_TENANT_LIFECYCLE',
            factor_id: 'factor',
            factor_version: 1,
            granted_at: new Date(Date.now() - 1000),
            expires_at: new Date(Date.now() + (expired ? -100 : 50000)),
            revoked_at: null,
          }
        : null,
  },
});
const runtime = {
  context: {
    policy: policyHttp,
    crypto,
    store: {
      load: async () => ({
        binding: {
          userId,
          sessionId: 'session',
          generation: 1,
          tenantId: tenant,
        },
      }),
    },
  },
  purposeElevation: new PurposeElevationVerifier({
    platformOperator: (id) => holdsLivePlatformOperator(prisma, id),
    elevations: new SessionElevationStore(prisma),
    bindings: {
      active: async () => [
        {
          id: 'binding',
          userId,
          status: 'ACTIVE',
          providerFactorId: 'factor',
          factorVersion: 1,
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
  }),
};
let app: INestApplication;
let dir: string;
const environment = process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
const previous = process.env[OPERATOR_ROSTER_FILE_ENV];
beforeAll(async () => {
  process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = 'staging';
  dir = await mkdtemp(join(tmpdir(), 'operator-release-'));
  const path = join(dir, 'test.json');
  await writeFile(path, rosterRecord());
  process.env[OPERATOR_ROSTER_FILE_ENV] = path;
  const mod = await Test.createTestingModule({
    controllers: [
      TenantSubscriptionTermsController,
      TrialOffersController,
      TenantChoicesController,
      PlatformInvitationListController,
      PlatformSubscriptionsController,
      EntitlementSuspensionController,
      OperatorDraftsController,
      CohortProfileReleaseControlController,
    ],
    providers: [
      TenantTrialService,
      EntitlementSuspensionService,
      ActivationOffersService,
      {
        provide: PlatformService,
        useValue: {
          getTenants: async () => [],
          getTenantSubscription: async () => null,
        },
      },
      { provide: SubscriptionActivationService, useValue: {} },
      { provide: SubscriptionCacheService, useValue: {} },
      { provide: PrismaService, useValue: prisma },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      {
        provide: OPERATOR_ROSTER_SOURCE,
        useClass: InstalledOperatorRosterSource,
      },
      { provide: OPERATOR_ROSTER_MARK, useValue: memoryRosterMark() },
      { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
      RoleGrantResolver,
      AuthoritySourceResolver,
      TenancyLifecycleAuthority,
      {
        provide: TENANCY_LIFECYCLE_GRANTS,
        useClass: RoleGrantTenancyLifecycleGrants,
      },
      {
        provide: TENANCY_LIFECYCLE_STEP_UP,
        useClass: SessionElevationTenancyLifecycleStepUp,
      },
      {
        provide: COHORT_PROFILE_CAPABILITY_GRANTS,
        useClass: RoleGrantCohortProfilesGrants,
      },
      {
        provide: COHORT_PROFILE_STEP_UP,
        useClass: SessionElevationTenancyLifecycleStepUp,
      },
      ManifestTransitionAuthority,
      ReleaseControlReadService,
      OperatorDraftsService,
      CohortProfilesAccessService,
      {
        provide: ReleaseManifestAdmissionService,
        inject: [AuthoritySourceResolver],
        useFactory: (authority: AuthoritySourceResolver) =>
          new ReleaseManifestAdmissionService(
            authority,
            prisma,
            registry(),
            new AncestryReleaseProvenance({ facts: async () => cleanFacts() }),
          ),
      },
      {
        provide: ReleaseManifestTransitionService,
        inject: [AuthoritySourceResolver],
        useFactory: (authority: AuthoritySourceResolver) =>
          new ReleaseManifestTransitionService(authority, prisma, registry()),
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = mod.createNestApplication();
  app.useGlobalGuards(
    new BffRequestIntakeGuard(policyHttp, {
      authenticate: async () => ({
        sub: userId,
        userId,
        email: '',
        role: 'authenticated',
        tenant_id: tenant,
        tenant_lifecycle: undefined,
        mustChangePassword: false,
        sessionId: 'session',
        iat: undefined,
        exp: undefined,
        amr: [],
        appMetadata: label ? { role: 'platform_admin' } : {},
        userMetadata: {},
        actorSub: support ? 'support' : undefined,
        impersonationSessionId: undefined,
      }),
    }),
  );
  app.useGlobalInterceptors(new PurposeElevationInterceptor(runtime));
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();
});
afterAll(async () => {
  await app?.close();
  if (environment === undefined)
    delete process.env.BRIGHTPATH_RELEASE_ENVIRONMENT;
  else process.env.BRIGHTPATH_RELEASE_ENVIRONMENT = environment;
  if (previous === undefined) delete process.env[OPERATOR_ROSTER_FILE_ENV];
  else process.env[OPERATOR_ROSTER_FILE_ENV] = previous;
  if (dir) await rm(dir, { recursive: true, force: true });
});
beforeEach(() => {
  userId = AUTHOR;
  tenant = null;
  granted = true;
  support = false;
  elevated = true;
  label = false;
  expired = false;
  grantRead.mockClear();
});
function call(path: string, body?: object) {
  const agent = request(app.getHttpServer());
  const req = body ? agent.post(path).send(body) : agent.get(path);
  return req.set({
    Cookie: `${BFF_COOKIE}=${handle}`,
    Origin: origin,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'x-bp-csrf': policyHttp.csrfToken(handle),
  });
}
const draft = '/control/manifest-drafts';
const manifest = { manifest: manifestBytes(), intent_id: 'manifest-0001' };
const trials = `/platform/tenants/${TENANT_A}/trials`;
const suspend = `/platform/tenants/${TENANT_A}/subscriptions/${sub}/suspensions`;
const lift = `${suspend}/${suspension}/lift`;
const liftBody = {
  intent_id: 'lift-1',
  effective_at: new Date().toISOString(),
  reason: 'operator review',
};
const suspendBody = {
  ...liftBody,
  intent_id: 'suspend-1',
  entitlement_keys: ['messaging'],
  map_version: 1,
};
it.each([
  [trials, presented(trialOffer)],
  [suspend, suspendBody],
  [lift, liftBody],
  [draft, manifest],
] as const)(
  'denies missing grant, tenant/school, support and missing step-up: %s',
  async (path, body) => {
    support = true;
    await call(path, body).expect(403);
    expect(grantRead).not.toHaveBeenCalled();
    support = false;
    granted = false;
    await call(path, body).expect(403);
    granted = true;
    tenant = TENANT_A;
    await call(path, body).expect(403);
    tenant = null;
    elevated = false;
    const res = await call(path, body).expect(403);
    expect(res.body.code).toBe('AUTH.ELEVATION.REQUIRED');
    elevated = true;
    expired = true;
    await call(path, body).expect(403);
    expect(db.controls).toHaveLength(0);
  },
);
it('reports an uninstalled roster without disclosing roster entries', async () => {
  delete process.env[OPERATOR_ROSTER_FILE_ENV];
  try {
    const response = await call('/control/cohorts').expect(403);
    expect(response.body.code).toBe('OPERATOR_ROSTER_UNVERIFIED');
  } finally {
    process.env[OPERATOR_ROSTER_FILE_ENV] = join(dir, 'test.json');
  }
});
it('uses the approved trial and the scoped subscription for suspension and lift', async () => {
  elevated = false;
  await call(trials, presented(trialOffer)).expect(403);
  elevated = true;
  await call(trials, presented(trialOffer)).expect(201);
  await call(trials, presented(trialOffer)).expect(201);
  await call(suspend, suspendBody).expect(201);
  // FR-008b AC2: the operator who suspended cannot lift, and nothing moves.
  await call(lift, liftBody).expect(403);
  expect(events.map((e) => e.transition)).toEqual(['suspend']);
  // FR-008b AC1: another operator reads the list and lifts what it names.
  userId = APPROVER;
  const listed = await call(suspend).expect(200);
  expect(listed.body.items).toEqual([
    expect.objectContaining({ id: suspension, lift_allowed: true }),
  ]);
  userId = AUTHOR;
  expect((await call(suspend).expect(200)).body.items[0].lift_allowed).toBe(
    false,
  );
  userId = APPROVER;
  elevated = false;
  await call(lift, liftBody).expect(403);
  elevated = true;
  await call(lift, liftBody).expect(201);
  await call(lift, liftBody).expect(201);
  userId = AUTHOR;
  await call(lift, liftBody).expect(403);
  userId = APPROVER;
  expect((await call(suspend).expect(200)).body.items).toEqual([]);
  expect(events.map((e) => e.transition)).toEqual(['suspend', 'lift']);
  expect(db.trials).toHaveLength(1);
});
it.each([
  ['/platform/tenant-choices'],
  [`/platform/tenants/${TENANT_A}/administrator-invitations`],
  [`/platform/tenants/${TENANT_A}/subscription`],
  [suspend],
  [`/platform/tenants/${TENANT_A}/trial-offers`],
])('admits the operator read and refuses the rest: %s', async (path) => {
  await call(path).expect(200);
  support = true;
  await call(path).expect(403);
  support = false;
  tenant = TENANT_A;
  await call(path).expect(403);
  tenant = null;
  granted = false;
  await call(path).expect(403);
});
it('offers a trial-only choice: approved, current offers of this tenant with trial terms', async () => {
  const res = await call(`/platform/tenants/${TENANT_A}/trial-offers`).expect(
    200,
  );
  expect(res.body.items.map((o: { id: string }) => o.id)).toEqual([
    trialOffer.id,
  ]);
});
it('admits a grant-only operator through the installed roster and rejects self admission', async () => {
  await call(draft, manifest).expect(201);
  expect(drafts[0]).toMatchObject({
    drafted_by: AUTHOR,
    content: manifest.manifest,
  });
  await call('/control/manifests', { ...manifest, signatures: [] }).expect(403);
  expect((await call('/control/manifests').expect(200)).body.items).toEqual([]);
  expect((await call('/control/cohorts').expect(200)).body.items).toEqual([]);
  for (const path of ['/control/manifests', '/control/cohorts']) {
    support = true;
    await call(path).expect(403);
    support = false;
    tenant = TENANT_A;
    await call(path).expect(403);
    tenant = null;
  }
  granted = false;
  await call('/control/manifests').expect(403);
  await call('/control/cohorts').expect(403);
});
it('refuses both drafter and admitter on transition', async () => {
  drafts.length = 0;
  await call(draft, { ...manifest, intent_id: 'transition-draft' }).expect(201);
  userId = APPROVER;
  const admission = {
    ...manifest,
    intent_id: 'admit-1',
    signatures: [sig(manifest.manifest, 'approver-1')],
  };
  const path = `/control/manifests/${AUTHOR}/transitions`;
  const refuse = async (url: string, data: object) => {
    granted = false;
    await call(url, data).expect(403);
    granted = true;
    support = true;
    await call(url, data).expect(403);
    support = false;
    tenant = TENANT_A;
    await call(url, data).expect(403);
    tenant = null;
    elevated = false;
    await call(url, data).expect(403);
    elevated = true;
  };
  await refuse('/control/manifests', admission);
  await call('/control/manifests', admission).expect(201);
  userId = promoter;
  const transition = {
    intent_id: 'activate-1',
    expected_state: 'ADMITTED',
    target_state: 'ACTIVE',
    signatures: [
      sig(
        `${admitted?.manifest_digest}:ADMITTED->ACTIVE:activate-1`,
        'promoter-1',
      ),
    ],
  };
  await refuse(path, transition);
  await call(path, transition).expect(201);
  expect(admitted?.state).toBe('ACTIVE');
  for (const actor of [AUTHOR, APPROVER]) {
    userId = actor;
    await call(`/control/manifests/${AUTHOR}/transitions`, {
      intent_id: 'transition-1',
      expected_state: 'ACTIVE',
      target_state: 'SUSPENDED',
      signatures: [],
    }).expect(403);
  }
});
it('projects only masked administrator invitation references for one tenant', async () => {
  const result = await call(
    `/platform/tenants/${TENANT_A}/administrator-invitations`,
  ).expect(200);
  expect(result.body.items).toEqual([
    {
      id: AUTHOR,
      version: 1,
      state: 'pending',
      created_at: new Date(0).toISOString(),
      masked_email: '***@***',
    },
  ]);
  expect(tables.identity_invitations.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        tenant_id: TENANT_A,
        purpose: 'staff',
        capability_ceiling_ref: 'ceiling:school_administrator',
      },
      select: { id: true, version: true, state: true, created_at: true },
    }),
  );
});
it.each([
  ['/control/manifests', undefined],
  ['/control/cohorts', undefined],
  ['/control/manifests', { ...manifest, signatures: [] }],
  [`/control/manifests/${AUTHOR}/transitions`, { intent_id: 'transition-1' }],
  [trials, presented(trialOffer)],
  [suspend, suspendBody],
  [lift, liftBody],
  [`/platform/tenants/${TENANT_A}/administrator-invitations`, undefined],
] as const)(
  'rejects a label alone and a grant in another tenant: %s',
  async (path, body) => {
    label = true;
    granted = false;
    await call(path, body).expect(403);
    granted = true;
    label = false;
    tenant = '22222222-2222-4222-8222-222222222222';
    await call(path, body).expect(403);
  },
);

it.each([
  ['/control/manifests', undefined],
  ['/control/cohorts', undefined],
  [draft, manifest],
  ['/control/manifests', { ...manifest, signatures: [] }],
  [trials, presented(trialOffer)],
  [suspend, suspendBody],
  [suspend, undefined],
  [lift, liftBody],
  [`/platform/tenants/${TENANT_A}/trial-offers`, undefined],
  [`/platform/tenants/${TENANT_A}/administrator-invitations`, undefined],
] as const)(
  'refuses a live operator whose signed roster entry lacks the duty: %s',
  async (path, body) => {
    userId = onlooker;
    await call(path, body).expect(403);
  },
);

it('searches the tenant names on the server and bounds the term', async () => {
  const path = '/platform/tenant-choices';
  await call(`${path}?limit=5&search=%20scho%20&after=${sub}`).expect(200);
  expect(tables.tenants.findMany).toHaveBeenLastCalledWith(
    expect.objectContaining({
      where: {
        id: { gt: sub },
        name: { contains: 'scho', mode: 'insensitive' },
      },
      take: 6,
    }),
  );
  await call(`${path}?search=${'x'.repeat(101)}`).expect(400);
});
