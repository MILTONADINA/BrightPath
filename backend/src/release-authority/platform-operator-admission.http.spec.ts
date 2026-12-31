/**
 * Feature 30 FR-101 / AS-B1231-AC1..AC3: platform routes in a release-restricted
 * runtime. Real controllers, operator guards, release admission guard, gate,
 * execution registry and roster loader. Only the signed-in session is stubbed.
 * The policy, profile and roster keys are made here and never stored.
 */
import {
  type CanActivate,
  type ExecutionContext,
  INestApplication,
  Logger,
  Provider,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR, ModuleRef } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { OPERATOR_ROSTER_SCHEMA } from '../auth/role-grants/authority-operator-roster.helper';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { RoleGrantsService } from '../auth/role-grants/role-grants.service';
import {
  grantStoreFake,
  seedOperator,
  OPERATOR,
  STAFF,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RedirectAllowlistLifecycleController } from '../common/security-content/redirect-allowlist-lifecycle.controller';
import { RedirectAllowlistLifecycleService } from '../common/security-content/redirect-allowlist-lifecycle.service';
import { SecurityProfileLifecycleController } from '../common/session-custody/security-profile-lifecycle.controller';
import { SecurityProfileLifecycleService } from '../common/session-custody/security-profile-lifecycle.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { ProviderContractSourcesController } from '../integrations/provider-contract-sources.controller';
import { LocalePolicyVariantLifecycleController } from '../locale-policy/locale-policy-variant-lifecycle.controller';
import { LocalePolicyVariantLifecycleService } from '../locale-policy/locale-policy-variant-lifecycle.service';
import { CataloguePublicationService } from '../platform/catalogue-publication.service';
import { PlatformOperatorActs } from '../platform/platform-operator-acts';
import { PriceListController } from '../platform-pricing/price-list.controller';
import { PriceListService } from '../platform-pricing/price-list.service';
import { SchoolOfferController } from '../platform-pricing/school-offer.controller';
import { SchoolOfferService } from '../platform-pricing/school-offer.service';
import { PrismaService } from '../prisma/prisma.service';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import {
  bffFixture,
  principal,
} from '../release-catalogue/catalogue-owner-pass1.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { SubscriptionPolicyController } from '../subscriptions/policies/subscription-policy.controller';
import { SubscriptionPolicyService } from '../subscriptions/policies/subscription-policy.service';
import { sha256Digest } from './release-authority-canonical.helper';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import { resolveExecutionBoundary } from './release-authority-execution-boundary.helper';
import {
  buildExecutionRegistry,
  installExecutionRegistry,
} from './release-authority-execution-registry.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { deploymentTargetKey } from './release-authority.types';
import { platformOperatorIdentity } from './platform-operator-execution.helper';
import {
  selectionProfileBody,
  selectionRow,
} from './testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_TARGET,
  signEnvelope,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

import { PlatformOperatorIdentityGuard } from './platform-operator-identity.guard';
const VARIABLE = 'BRIGHTPATH_OPERATOR_ROSTER_FILE';
const ID = '10000000-0000-4000-8000-000000000001';
const V1 = '/api/v1/';

/** [method, path under /api/v1, controller path the app serves] */
const ROUTES = [
  ['get', 'platform/pricing/versions'],
  ['get', 'platform/pricing/versions/in-force'],
  ['post', 'platform/pricing/versions'],
  ['post', `platform/pricing/versions/${ID}/approve`],
  ['post', `platform/pricing/schools/${ID}/offers`],
  ['post', `platform/pricing/school-offers/${ID}/approve`],
  ['post', 'platform/institution-schema-variants/drafts'],
  ['post', `platform/institution-schema-variants/drafts/${ID}/publish`],
  ['get', 'platform/institution-schema-variants/drafts'],
  ['get', 'platform/institution-schema-variants'],
  ['get', 'platform/subscription-policies'],
  ['get', 'platform/subscription-policies/drafts'],
  ['post', 'platform/provider-contracts/sources'],
  ['get', 'platform/provider-contracts/sources/ref-1/versions/1'],
  ['post', 'platform/provider-contracts/sources/ref-1/versions/1/decisions'],
  ['post', 'platform/provider-contracts/sources/ref-1/versions/1/publications'],
  ['post', 'platform/security-profiles/drafts'],
  ['post', `platform/security-profiles/drafts/${ID}/publish`],
  ['get', 'platform/security-profiles/drafts'],
  ['get', 'platform/security-profiles/versions'],
  ['get', 'platform/security-profiles/in-force'],
  ['post', 'platform/redirect-allowlist/drafts'],
  ['post', `platform/redirect-allowlist/drafts/${ID}/publish`],
  ['get', 'platform/redirect-allowlist/drafts'],
  ['get', 'platform/redirect-allowlist/versions'],
  ['get', 'platform/redirect-allowlist/in-force'],
] as const;

const CONTROLLERS = [
  SecurityProfileLifecycleController,
  RedirectAllowlistLifecycleController,
  PriceListController,
  SchoolOfferController,
  LocalePolicyVariantLifecycleController,
  SubscriptionPolicyController,
  ProviderContractSourcesController,
];

const owner = testSigner('owner-1');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const digest = sha256Digest(policyBytes);
const artifact = sha256Digest('b1231-artifact');
const TARGET_KEY = deploymentTargetKey(TEST_TARGET);

const at = (ms: number) => new Date(Date.now() + ms).toISOString();
function roster(people: string[] = [OPERATOR, STAFF]) {
  return signEnvelope(
    {
      schema: OPERATOR_ROSTER_SCHEMA,
      target: TEST_TARGET,
      sequence: 1,
      issued_at: at(-120_000),
      expires_at: at(3_600_000),
      entries: people.map((person_id) => ({
        person_id,
        capabilities: ['platform.subscription_policy.read'],
        effective_from: at(-60_000),
        expires_at: at(3_600_000),
        revoked: false,
      })),
    },
    [owner],
  );
}

const bindings = discoverReleaseControllers(CONTROLLERS);
const entries = RELEASE_CATALOGUE_ENTRIES;
const allIds = entries.map((e) => `backend:${e.binding}`);
let enabled = allIds;

const source = {
  policy_bytes: policyBytes,
  anchor_digest: digest,
  observation: testObservation(),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: new Set(allIds) },
  target: TEST_TARGET,
  artifact_manifest_digest: artifact,
} as ReleaseAuthorityBootSource;

const store = {
  snapshot: () => {
    const body = selectionProfileBody(artifact, {
      scope: { kind: 'PUBLICATION', publication_id: TARGET_KEY },
      cohort: null,
      enabled_operations: enabled,
      dependencies: {},
      stream_bounds: Object.fromEntries(
        enabled.map((id) => [id, { max_bytes: 4096, chunk_bytes: 1024 }]),
      ),
      credential_channels: Object.fromEntries(
        enabled.map((id) => [id, ['BFF_SESSION']]),
      ),
    });
    return Promise.resolve({
      target_key: TARGET_KEY,
      generation: 1n,
      manifests: [selectionRow(body, 'ENABLED', digest, owner)],
      now: new Date('2026-06-02T00:00:00Z'),
    });
  },
  generation: () => Promise.resolve(1n),
  cohortAssignments: () => Promise.resolve([]),
};

const db = grantStoreFake();
const marks: Array<{ sequence: bigint; digest: string }> = [];
const markTable = {
  findFirst: () => Promise.resolve(marks[marks.length - 1] ?? null),
  create: ({ data }: { data: (typeof marks)[number] }) =>
    Promise.resolve(marks.push(data)),
};
Object.assign(db, {
  platform_operator_roster_marks: markTable,
  release_authority_key_revocations: { findMany: () => Promise.resolve([]) },
  $executeRaw: () => Promise.resolve(1),
});
const prisma = asPrisma(db);

const dir = mkdtempSync(join(tmpdir(), 'b1231-'));
const file = join(dir, 'roster.json');
const saved = process.env.VERCEL;

/** Who is signed in: the one stubbed part. */
interface SessionUser {
  sub: string;
  tenant_id: string | null;
  actorSub?: string;
}
let user: SessionUser;
let school: { tenantId: string | null; leafSchoolId: string | null };
const bff = bffFixture(principal(OPERATOR, null));
const session: CanActivate = {
  async canActivate(context: ExecutionContext) {
    await bff.intake.canActivate(context);
    const req = context.switchToHttp().getRequest<{ user: object }>();
    Object.assign(req.user, { actorSub: undefined }, user, {
      userId: user.sub,
    });
    attachSnapshot(req, {
      subjectId: user.sub,
      ...school,
      userActive: true,
      tenantActive: school.tenantId !== null,
      subscriptionActive: true,
      assurance: 'aal2',
      revoked: false,
      capabilities: new Set(),
      takenAt: '2026-06-02T00:00:00Z',
    });
    return true;
  },
};

const handled = jest.fn(() => Promise.resolve({}));
const anyMethod = () =>
  new Proxy(
    {},
    {
      get: (_t, name) =>
        typeof name === 'string' && name !== 'then' ? handled : undefined,
    },
  );
const drafterOf = jest.fn(() => Promise.resolve(STAFF));
let app: INestApplication;

beforeAll(async () => {
  process.env.VERCEL = '1';
  process.env[VARIABLE] = file;
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  writeFileSync(file, roster());
  seedOperator(db);
  db.profiles.rows.push({
    id: STAFF,
    tenant_id: null,
    status: 'active',
    archived_at: null,
  });
  const roles = (
    Reflect.getMetadata('providers', RoleGrantsModule) as Provider[]
  ).filter((p) => p !== RoleGrantsService);
  const module = await Test.createTestingModule({
    controllers: CONTROLLERS,
    providers: [
      ...roles,
      PlatformOperatorActs,
      { provide: SecurityProfileLifecycleService, useFactory: anyMethod },
      { provide: RedirectAllowlistLifecycleService, useFactory: anyMethod },
      { provide: PrismaService, useValue: prisma },
      { provide: PriceListService, useFactory: anyMethod },
      { provide: SchoolOfferService, useFactory: anyMethod },
      { provide: LocalePolicyVariantLifecycleService, useFactory: anyMethod },
      { provide: CataloguePublicationService, useFactory: anyMethod },
      {
        provide: SubscriptionPolicyService,
        useValue: {
          versions: handled,
          drafts: handled,
          drafterOf,
          publish: handled,
        },
      },
      { provide: ReleaseAuthorityStore, useValue: store },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: source },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      { provide: APP_GUARD, useValue: session },
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_INTERCEPTOR, useClass: ReleaseAuthorityFenceInterceptor },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();
  installExecutionRegistry(
    source,
    entries,
    () => bindings,
    platformOperatorIdentity(module.get(ModuleRef), prisma),
  );
});

afterAll(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
  delete process.env[VARIABLE];
  if (saved === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = saved;
  jest.restoreAllMocks();
});

beforeEach(() => {
  enabled = allIds;
  process.env[VARIABLE] = file;
  user = { sub: OPERATOR, tenant_id: null };
  school = { tenantId: null, leafSchoolId: null };
  handled.mockClear();
});

async function call(method: 'get' | 'post', path: string) {
  const agent = request(app.getHttpServer());
  const sent = agent[method](`${V1}${path}`)
    .set(bff.headers)
    .set('idempotency-key', ID);
  const response = await (method === 'post'
    ? sent.send({ intent_id: ID })
    : sent);
  return response.status;
}

/** 503 is the release refusal; anything else got past it. */
const REFUSED = 503;

describe('AS-B1231-AC1 a rostered operator reaches the handler', () => {
  // Writes first: only a write records the roster order (FR-056).
  const ordered = [...ROUTES].sort(([a], [b]) => b.localeCompare(a));
  it.each(ordered)('%s %s', async (method, path) => {
    await expect(call(method, path)).resolves.toBeLessThan(300);
    expect(handled).toHaveBeenCalledTimes(1);
  });

  it.each(['drafts', `drafts/${ID}/publication`])(
    'post platform/subscription-policies/%s reaches the handler checks',
    async (path) => {
      await expect(
        call('post', `platform/subscription-policies/${path}`),
      ).resolves.toBe(403);
    },
  );
});

describe('AS-B1231-AC2 refused without a roster or a listed operation', () => {
  it.each(ROUTES)('%s %s with no roster', async (method, path) => {
    delete process.env[VARIABLE];
    // The security configuration routes' own guard answers first (403).
    const guarded = /^platform\/(security-profiles|redirect-allowlist)/.test(
      path,
    );
    await expect(call(method, path)).resolves.toBe(guarded ? 403 : REFUSED);
    expect(handled).not.toHaveBeenCalled();
  });

  it.each(ROUTES)('%s %s on no release list', async (method, path) => {
    enabled = ['backend:GET /api/v1/unrelated'];
    await expect(call(method, path)).resolves.toBe(REFUSED);
    expect(handled).not.toHaveBeenCalled();
  });
});

describe('AS-B1231-AC3 who is refused under a good roster', () => {
  const who: Array<[string, () => void]> = [
    [
      'a school user',
      () => {
        user = { sub: STAFF, tenant_id: 'tenant-a' };
        school = { tenantId: 'tenant-a', leafSchoolId: 'school-a' };
      },
    ],
    ['a support session', () => (user.actorSub = STAFF)],
    ['a rostered person with no live grant', () => (user.sub = STAFF)],
  ];
  it.each(who)('%s', async (_name, arrange) => {
    arrange();
    for (const [method, path] of ROUTES) {
      await expect(call(method, path)).resolves.not.toBeLessThan(400);
    }
    expect(handled).not.toHaveBeenCalled();
  });

  it('the drafter cannot publish their own subscription policy', async () => {
    drafterOf.mockResolvedValueOnce(OPERATOR);
    const response = await request(app.getHttpServer())
      .post(`${V1}platform/subscription-policies/drafts/${ID}/publication`)
      .set(bff.headers)
      .set('idempotency-key', ID)
      .send({ intent_id: ID });
    expect(response.status).toBe(403);
    expect(handled).not.toHaveBeenCalled();
  });
});

describe('AS-B1231-AC3 the identity check itself', () => {
  let identity: ReturnType<typeof platformOperatorIdentity>;
  beforeAll(() => {
    identity = platformOperatorIdentity(app.get(ModuleRef), prisma);
  });

  it('admits the rostered operator with a live grant', async () => {
    await expect(identity(OPERATOR, true)).resolves.toBe(true);
    await expect(identity(OPERATOR, false)).resolves.toBe(true);
  });

  it('the security route guard alone refuses a support session', async () => {
    const guard = new PlatformOperatorIdentityGuard(app.get(ModuleRef), prisma);
    const context = new ExecutionContextHost([
      { method: 'POST', user: { sub: OPERATOR, actorSub: STAFF } },
    ]);
    await expect(guard.canActivate(context)).rejects.toThrow('impersonating');
  });

  it('refuses a rostered person with no live grant', async () => {
    await expect(identity(STAFF, true)).resolves.toBe(false);
  });

  it('refuses a granted person the roster does not name', async () => {
    writeFileSync(file, roster([STAFF]));
    await expect(identity(OPERATOR, true)).resolves.toBe(false);
    writeFileSync(file, roster());
  });

  it.each<[string, object]>([
    ['a tenant principal', { tenantId: 'tenant-a' }],
    ['a school principal', { leafSchoolId: 'school-a' }],
    ['a revoked session', { revoked: true }],
    ['a support session', { actorSub: STAFF }],
    ['a native caller', { bearer: true }],
    ['another subject', { sub: STAFF }],
  ])('the adapter resolves nothing for %s', async (_name, change) => {
    const admits = jest.fn(() => Promise.resolve(true));
    const definition = buildExecutionRegistry(
      entries,
      bindings,
      TARGET_KEY,
      admits,
    ).definitions.get(PriceListController.prototype.list);
    const { actorSub, bearer, sub, ...authority } = change as {
      actorSub?: string;
      bearer?: boolean;
      sub?: string;
    };
    const req = {
      method: 'GET',
      route: { path: '/api/v1/platform/pricing/versions' },
      headers: { ...bff.headers },
      rawHeaders: Object.entries(bff.headers).flat(),
    };
    const context = new ExecutionContextHost([req, { set: jest.fn() }]);
    if (!bearer) await bff.intake.canActivate(context);
    Object.assign(req, {
      user: {
        ...(req as { user?: object }).user,
        sub: sub ?? OPERATOR,
        actorSub,
      },
    });
    attachSnapshot(req, {
      subjectId: OPERATOR,
      tenantId: null,
      leafSchoolId: null,
      userActive: true,
      tenantActive: false,
      subscriptionActive: true,
      assurance: 'aal2',
      revoked: false,
      capabilities: new Set(),
      takenAt: '2026-06-02T00:00:00Z',
      ...authority,
    });
    await expect(
      resolveExecutionBoundary(
        { definitions: new Map([[definition!.resolve, definition!]]) },
        definition!.resolve,
        req,
      ),
    ).rejects.toThrow();
    expect(admits).not.toHaveBeenCalled();
  });
});
