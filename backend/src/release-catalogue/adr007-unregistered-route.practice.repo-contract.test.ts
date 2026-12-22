/**
 * Gap 3 (finding 5.3 of p2-production-mode-practice-run-20261127.md) on the
 * practice release root: a build-absent route answers the registered
 * `404 RELEASE.OPERATION.DISABLED` (O-53-4), the same error member as a path
 * that never existed in any build, for every boot and profile variant, and the
 * admitted operation still serves only under the good practice profile.
 *
 * Material: deploy/selfhost/practice/gen-practice-release-root.mjs writes a
 * throwaway production-format root into a mkdtemp directory outside the git
 * tree (it refuses a git tree itself). Its keys live only in the generator
 * process. Evidence only; never satisfies RELEASE-AUTH-AC-012.
 *
 * Real: configureApp (prefix, validation pipe, the not-found wiring under
 * test), HttpExceptionFilter, the production boot provider with the
 * production loader and the practice-stack check, the execution registry,
 * ReleaseAdmissionGuard, ReleaseOperationGuard, ReleaseAuthorityGate and its
 * fence, the release catalogue with its build exclusion and startup totality
 * check, and the academic-publication admission. Stand-ins, as in
 * release-auth-p2-serve.e2e.spec.ts: authentication (SupabaseGuard and the
 * BFF intake marker), PrismaService (boot clock, boot-installation row,
 * emergency-disable row, one grant row), the domain services, and
 * ReleaseAuthorityStore, whose rows are built from the generated profile bytes
 * exactly as the generated standin-<variant>.sql writes them.
 */
import { mkdtempSync } from '../../test/temp-root';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  Controller,
  Get,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test, type TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { configureApp } from '../app-setup';
import { AcademicPublicationReadsController } from '../academic-publication/academic-publication-reads.controller';
import { GradePublishedReadService } from '../academic-publication/grade-published-read.service';
import { GradeReviewQueueService } from '../academic-publication/grade-review-queue.service';
import { APP_ROLES } from '../auth/app-roles';
import {
  attachAuthorizationSnapshot,
  buildRequestAuthorizationSnapshot,
} from '../auth/authorization-snapshot.helper';
import {
  attachSnapshot,
  type AuthorizationSnapshot,
} from '../auth-ceremonies/authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CacheService } from '../cache/cache.service';
import { ErrorCode } from '../common/errors/error-codes';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { cronAuthenticationHealth } from '../common/cron-authentication-health.helper';
import {
  CRON_AUTHENTICATION_HEALTH,
  HealthController,
} from '../common/health.controller';
import { FinanceExportsService } from '../finance-adjustments/finance-exports.service';
import { FinanceLedgerReportsController } from '../finance-adjustments/finance-ledger-reports.controller';
import { FinanceReportsService } from '../finance-adjustments/finance-reports.service';
import { PrismaService } from '../prisma/prisma.service';
import { manifestDigest } from '../release-authority/manifest-admission.helper';
import { syntheticPracticeSelection } from '../release-authority/testing/practice-selection.fixtures';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
} from '../release-authority/practice-release-stack.helper';
import type { CohortAssignment } from '../release-authority/profile-selector.helper';
import { ReleaseAdmissionSetModule } from '../release-authority/release-admission-set.provider';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityModule } from '../release-authority/release-authority.module';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import type {
  ProfileManifestBody,
  SelectableManifest,
} from '../release-authority/release-authority.types';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { ReleaseCatalogueGateService } from './release-catalogue-gate.service';
import { ReleaseCatalogueModule } from './release-catalogue.module';
import { unregisteredRouteRefusal } from './adr007-unregistered-route.helper';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

/** BFF cookie intake stand-in (as in release-auth-p2-serve.e2e.spec.ts). */
const mockValidated = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidated.has(input),
}));

const BACKEND = resolve(__dirname, '..', '..');
const GENERATOR = resolve(
  BACKEND,
  '..',
  'deploy',
  'selfhost',
  'practice',
  'gen-practice-release-root.mjs',
);
const TENANT = '20000000-0000-4000-8000-00000000000a';
const SCHOOL = '20000000-0000-4000-8000-0000000000b1';
const OTHER_TENANT = '30000000-0000-4000-8000-00000000000a';
const OTHER_SCHOOL = '30000000-0000-4000-8000-0000000000b1';
const INSTANCE = 'practice-gap3-1';
const OMIT = 'publication.grade.history.read';
/**
 * This artifact's build allowlist: a subset of the practice allowlist. The
 * finance ledger reports (finance.report.view is in the signed practice
 * profile) and the review-queue sibling are left out, so they are absent from
 * this build. The history read is compiled but outside the signed profile
 * (the generator's --omit).
 */
const BUILD = [
  'meta.health.liveness',
  'meta.health.readiness',
  'publication.grade.published.read',
  OMIT,
];
const ASSESSMENT = '20000000-0000-4000-8000-0000000000a5';
const LEARNER = '20000000-0000-4000-8000-0000000000c1';
const PUBLISHED = `/api/v1/academic-publication/grades/published?assessment_id=${ASSESSMENT}`;
const HISTORY = `/api/v1/academic-publication/grades/history/${LEARNER}`;
/** Build-absent: a profile-enabled finance read, an uncatalogued sibling. */
const ABSENT = [
  '/api/v1/finance/ledger-reports/settlements',
  `/api/v1/academic-publication/grades/review-queue?assessment_id=${ASSESSMENT}`,
];
const NEVER = '/api/v1/no-such-route-in-any-build';
const UNSET_ENV = [
  'VERCEL',
  'VERCEL_ENV',
  'RELEASE_BOOT_POLICY_FILE',
  'RELEASE_BOOT_POLICY_SHA256',
  'RELEASE_PROFILE_MANIFEST_FILE',
  'RELEASE_ENVIRONMENT_ID',
];

const out = join(mkdtempSync(join(tmpdir(), 'bp-gap3-practice-')), 'root');
const read = (name: string) => readFileSync(join(out, name), 'utf8');
let practice: Record<string, string> = {};
let fixtureRows: SelectableManifest[] | null = null;

function generate(): void {
  const run = spawnSync(
    process.execPath,
    [
      '-r',
      'ts-node/register/transpile-only',
      GENERATOR,
      ...['--backend', join(BACKEND, 'src'), '--out', out],
      ...['--instance', INSTANCE, '--environment', 'practice-local'],
      ...['--tenant', TENANT, '--school', SCHOOL, '--omit', OMIT],
    ],
    {
      cwd: BACKEND,
      encoding: 'utf8',
      env: { ...process.env, TS_NODE_PROJECT: join(BACKEND, 'tsconfig.json') },
    },
  );
  expect(run.stderr).toBe('');
  expect(run.status).toBe(0);
  practice = Object.fromEntries(
    read('practice.env')
      .trim()
      .split('\n')
      .map((line) => {
        const at = line.indexOf('=');
        return [line.slice(0, at), line.slice(at + 2, -1)];
      }),
  );
}

function bootEnv(
  overrides: Record<string, string | undefined> = {},
): Record<string, string | undefined> {
  return {
    NODE_ENV: 'production',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: practice.PRACTICE_INSTANCE_ID,
    BRIGHTPATH_RELEASE_ENVIRONMENT: practice.PRACTICE_RELEASE_ENVIRONMENT,
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(out, 'boot-policy.json'),
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST:
      practice.PRACTICE_BOOT_POLICY_DIGEST,
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: join(out, 'boot-receipt.json'),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST:
      practice.PRACTICE_BOOT_RECEIPT_DIGEST,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: practice.PRACTICE_BOOT_ROOT_KEY_ID,
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY:
      practice.PRACTICE_BOOT_ROOT_PUBLIC_KEY,
    BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: join(
      out,
      'build-provenance.txt',
    ),
    BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: join(
      out,
      'artifact-manifest.json',
    ),
    [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE,
    RELEASE_BUILD_ALLOWLIST_JSON: JSON.stringify(BUILD),
    ...overrides,
  };
}

const DAY = 86_400_000;

/** The DISABLED row standin-<variant>.sql writes for one generated profile. */
function stagedRow(variant: string): SelectableManifest {
  const bytes = read(`profile-${variant}.json`);
  const body = (JSON.parse(bytes) as { body: ProfileManifestBody }).body;
  const now = Date.now();
  return {
    manifest_digest: manifestDigest(body),
    target_key: practice.PRACTICE_TARGET_KEY,
    state: fixtureRows ? 'STAGED' : 'DISABLED',
    cohort: { cohort_id: `practice-cohort-${INSTANCE}`, revision: 1 },
    effective_from: new Date(now - DAY),
    effective_to: new Date(now + 30 * DAY),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest:
      fixtureRows?.[0].policy_digest ?? practice.PRACTICE_BOOT_POLICY_DIGEST,
    artifact_manifest_digest: body.artifact_manifest_digest,
    manifest_bytes: bytes,
  };
}

function membership(): CohortAssignment {
  return {
    tenant_id: TENANT,
    school_id: SCHOOL,
    cohort_id: `practice-cohort-${INSTANCE}`,
    revision: 1,
    generation: 1,
    effective_from: new Date(Date.now() - DAY),
    effective_to: new Date(Date.now() + 30 * DAY),
  };
}

const store = {
  manifests: [] as SelectableManifest[],
  members: [] as CohortAssignment[],
  snapshot: async (target_key: string) => ({
    target_key,
    generation: 1n,
    manifests: store.manifests,
    now: new Date(),
  }),
  generation: async () => 1n,
  cohortAssignments: async () => store.members,
};

const controlState: { row: { emergency_disabled: boolean } | null } = {
  row: null,
};
const fakePrisma = {
  $queryRaw: async () => [{ now: new Date() }],
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      release_authority_boot_installations: {
        findUnique: async () => null,
        findFirst: async () => null,
        create: async ({ data }: { data: unknown }) => data,
      },
    }),
  release_control_state: { findUnique: async () => controlState.row },
  access_grants: {
    findMany: async ({ where }: { where: { role: { in: string[] } } }) => [
      { id: 'grant-1', organization_id: SCHOOL, role: where.role.in[0] },
    ],
  },
  access_grant_revocations: { findMany: async () => [] },
  organizations: {
    findMany: async () => [
      { id: SCHOOL, type: 'school', is_active: true, archived_at: null },
    ],
  },
  profiles: {
    findUnique: async () => ({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      school_id: null,
    }),
  },
};

/**
 * Authentication stand-in for SupabaseGuard: a bearer header signs the cohort
 * member in (its server-side leaf is fixed here, never read from the
 * request); no header is a signed-out caller (401).
 */
class StandInAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    if (!req.headers.authorization) throw new UnauthorizedException();
    req.user = { sub: 'cohort-member-1', tenant_id: TENANT };
    mockValidated.add(req);
    const now = new Date();
    attachAuthorizationSnapshot(
      req,
      buildRequestAuthorizationSnapshot({
        principalId: 'cohort-member-1',
        sessionId: 'session-1',
        tenantId: TENANT,
        authorizedRoleRows: [
          { role: APP_ROLES.ADMIN, organization_id: SCHOOL },
        ],
        requiredRoles: [APP_ROLES.ADMIN],
        tenantClaim: undefined,
        declaredCrossTenantTarget: false,
        namedOrganizationIds: [],
        now,
      }),
    );
    const leaf: AuthorizationSnapshot = {
      subjectId: 'cohort-member-1',
      tenantId: TENANT,
      leafSchoolId: SCHOOL,
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      assurance: 'aal2',
      revoked: false,
      capabilities: new Set<string>(),
      takenAt: now.toISOString(),
    };
    attachSnapshot(req, leaf);
    return true;
  }
}

/** A handler with no typed catalogue entry; never mounted (startup refuses). */
@Controller('gap3-not-compiled')
class NotCompiledController {
  @Get()
  list(): string {
    return 'never';
  }
}

const published = {
  listPublished: jest.fn(async () => ({ marker: 'served-grade-published' })),
  history: jest.fn(async () => ({ marker: 'served-history' })),
};
const reviewQueue = { list: jest.fn() };
const reports = { view: jest.fn() };
const exportsService = { retrieve: jest.fn(), generate: jest.fn() };

async function boot(
  env: Record<string, string | undefined>,
): Promise<{ app: INestApplication; ref: TestingModule }> {
  for (const key of UNSET_ENV) delete process.env[key];
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  const ref = await Test.createTestingModule({
    imports: [
      ReleaseAuthorityModule,
      ReleaseCatalogueModule,
      ReleaseAdmissionSetModule,
    ],
    controllers: [
      AcademicPublicationReadsController,
      FinanceLedgerReportsController,
      HealthController,
    ],
    providers: [
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ReleaseDisableStateService,
      { provide: CacheService, useValue: { isAvailable: () => true } },
      // The shipped check, as CommonModule provides it to the health controller.
      {
        provide: CRON_AUTHENTICATION_HEALTH,
        useValue: cronAuthenticationHealth,
      },
      { provide: GradePublishedReadService, useValue: published },
      { provide: GradeReviewQueueService, useValue: reviewQueue },
      { provide: FinanceReportsService, useValue: reports },
      { provide: FinanceExportsService, useValue: exportsService },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(fakePrisma)
    .overrideProvider(ReleaseAuthorityStore)
    .useValue(store)
    .overrideGuard(SupabaseGuard)
    .useValue(new StandInAuthGuard())
    .compile();
  const app = ref.createNestApplication({ logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
  return { app, ref };
}

type Body = { error: Record<string, unknown> };

/** The error member without the per-request correlation fields. */
function stableError(body: Body): Record<string, unknown> {
  const { correlation_id, request_id, ...rest } = body.error;
  expect(request_id).toBe(correlation_id);
  return rest;
}

const signedIn = (app: INestApplication, path: string) =>
  request(app.getHttpServer())
    .get(path)
    .set('Authorization', 'Bearer stand-in');

let admission: jest.SpyInstance;
let operation: jest.SpyInstance;

/** Every absent path, signed in and out, with client scope: one error member. */
async function expectAbsentDisabled(app: INestApplication): Promise<void> {
  const answers: Record<string, unknown>[] = [];
  admission.mockClear();
  operation.mockClear();
  for (const path of [...ABSENT, NEVER]) {
    const out = await request(app.getHttpServer()).get(path);
    const inWithScope = await signedIn(
      app,
      `${path}${path.includes('?') ? '&' : '?'}tenant_id=${OTHER_TENANT}&school_id=${OTHER_SCHOOL}`,
    )
      .set('X-Tenant-Id', OTHER_TENANT)
      .set('X-School-Id', OTHER_SCHOOL)
      .set('X-Principal-Id', 'someone-else');
    for (const res of [out, inWithScope]) {
      expect(res.status).toBe(404);
      expect(res.headers['cache-control']).toMatch(/no-store/);
      expect(res.body.error.details).toBeUndefined();
      answers.push(stableError(res.body as Body));
    }
  }
  expect(answers[0]).toMatchObject({
    code: ErrorCode.RELEASE_OPERATION_DISABLED,
    message: 'This operation is not available.',
    retryable: false,
    client_transition: 'not_available_for_school',
  });
  expect(JSON.stringify(answers[0])).not.toMatch(
    /finance|ledger|review|academic|grade|Cannot GET|binding|operation_id/i,
  );
  for (const answer of answers) expect(answer).toEqual(answers[0]);
  // No guard of any absent operation ran, and no domain service.
  expect(admission).not.toHaveBeenCalled();
  expect(operation).not.toHaveBeenCalled();
  expect(reports.view).not.toHaveBeenCalled();
  expect(reviewQueue.list).not.toHaveBeenCalled();
}

const saved = { ...process.env };

beforeAll(() => {
  generate();
  admission = jest.spyOn(ReleaseAdmissionGuard.prototype, 'canActivate');
  operation = jest.spyOn(ReleaseOperationGuard.prototype, 'canActivate');
}, 120_000);

afterAll(() => {
  process.env = saved;
  admission?.mockRestore();
  operation?.mockRestore();
});

beforeEach(() => {
  published.listPublished.mockClear();
  published.history.mockClear();
  store.manifests = fixtureRows ? [...fixtureRows] : [stagedRow('good')];
  store.members = [membership()];
  controlState.row = null;
});

describe('gap 3 signed TEST baseline/cohort fixtures (not generated practice state)', () => {
  let app: INestApplication;
  let ref: TestingModule;

  beforeAll(async () => {
    ({ app, ref } = await boot(bootEnv()));
    const source = ref.get<ReleaseAuthorityBootSource>(RELEASE_AUTHORITY_BOOT);
    const body = (
      JSON.parse(read('profile-good.json')) as { body: ProfileManifestBody }
    ).body;
    fixtureRows = syntheticPracticeSelection(source, body).rows;
  }, 60_000);

  afterAll(async () => {
    fixtureRows = null;
    await app?.close();
  });

  it('the TEST policy is distinct and the build left the finance reads out', () => {
    const source = ref.get<ReleaseAuthorityBootSource>(RELEASE_AUTHORITY_BOOT);
    expect(source.policy_bytes).not.toBe(read('boot-policy.json'));
    const profile = stagedRow('good');
    expect(profile.enabled_operations).toContain(
      'backend:GET /api/v1/finance/ledger-reports/:kind',
    );
    expect(profile.enabled_operations).not.toContain(
      'backend:GET /api/v1/academic-publication/grades/history/:learnerId',
    );
  });

  it('allowed: the good profile serves the admitted read to the cohort member', async () => {
    const res = await signedIn(app, PUBLISHED);
    expect(res.status).toBe(200);
    expect(published.listPublished).toHaveBeenCalledTimes(1);
  });

  it('build-absent routes and a never-existing path answer one 404 RELEASE.OPERATION.DISABLED; nothing runs', async () => {
    await expectAbsentDisabled(app);
  });

  it('a signed-out caller is refused 401 only on a mounted route; on an absent one the answer does not change', async () => {
    const res = await request(app.getHttpServer()).get(PUBLISHED);
    expect(res.status).toBe(401);
    expect(published.listPublished).not.toHaveBeenCalled();
  });

  it('a client-supplied tenant or school does not admit a non-member', async () => {
    store.members = [];
    const res = await signedIn(
      app,
      `${PUBLISHED}&tenant_id=${TENANT}&school_id=${SCHOOL}`,
    )
      .set('X-Tenant-Id', TENANT)
      .set('X-School-Id', SCHOOL);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(published.listPublished).not.toHaveBeenCalled();
  });

  it('a client-supplied other tenant or school does not change what the member is served', async () => {
    const res = await signedIn(
      app,
      `${PUBLISHED}&tenant_id=${OTHER_TENANT}&school_id=${OTHER_SCHOOL}`,
    )
      .set('X-Tenant-Id', OTHER_TENANT)
      .set('X-School-Id', OTHER_SCHOOL);
    // The scope keys are not part of the query contract: the validation
    // pipe refuses them before any read. The header scope is ignored.
    expect(res.status).toBe(400);
    expect(res.body.error.code).toMatch(/^VALIDATION\./);
    expect(published.listPublished).not.toHaveBeenCalled();
    const headerOnly = await signedIn(app, PUBLISHED)
      .set('X-Tenant-Id', OTHER_TENANT)
      .set('X-School-Id', OTHER_SCHOOL);
    expect(headerOnly.status).toBe(200);
  });

  it('an operation outside the signed profile (compiled) keeps its registered refusal', async () => {
    const res = await signedIn(app, HISTORY);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(published.history).not.toHaveBeenCalled();
  });

  it.each(['unsigned', 'tampered', 'expired', 'wrong-key'])(
    'a %s profile serves nothing; absent routes keep the same disabled answer',
    async (variant) => {
      store.manifests = [stagedRow(variant)];
      const res = await signedIn(app, PUBLISHED);
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(published.listPublished).not.toHaveBeenCalled();
      await expectAbsentDisabled(app);
    },
  );

  it('an emergency-disable row refuses the product route 503; an absent route still answers the disabled 404', async () => {
    controlState.row = { emergency_disabled: true };
    const res = await signedIn(app, PUBLISHED);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('RELEASE.AUTHORITY.UNAVAILABLE');
    await expectAbsentDisabled(app);
  });

  it('the refusal is the feature-39 guard denial of a compiled uncatalogued handler', async () => {
    const guard = new ReleaseOperationGuard(
      new Reflector(),
      ref.get(ReleaseDisableStateService),
      ref.get(ReleaseCatalogueGateService),
    );
    const ctx = new ExecutionContextHost(
      [
        { method: 'GET', route: { path: '/api/v1/gap3-not-compiled' } },
        {},
        () => undefined,
      ],
      NotCompiledController,
      NotCompiledController.prototype.list,
    );
    const denied: unknown = await guard
      .canActivate(ctx)
      .catch((e: unknown) => e);
    expect(denied).toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    const refusal = unregisteredRouteRefusal();
    expect((denied as typeof refusal).getResponse()).toEqual(
      refusal.getResponse(),
    );
    expect((denied as typeof refusal).getStatus()).toBe(refusal.getStatus());
  });
});

describe('gap 3 generated practice target without an owner receipt', () => {
  it('refuses service with the registered 503 and keeps the absent-route registered 404', async () => {
    fixtureRows = null;
    store.manifests = [stagedRow('good')];
    const { app, ref } = await boot(bootEnv());
    try {
      const source = ref.get<ReleaseAuthorityBootSource>(
        RELEASE_AUTHORITY_BOOT,
      );
      expect(source.policy_bytes).toBe(read('boot-policy.json'));
      expect(store.manifests[0].state).toBe('DISABLED');
      expect(read('standin-good.sql')).not.toMatch(/SET state = 'STAGED'/);
      const res = await signedIn(app, PUBLISHED);
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(published.listPublished).not.toHaveBeenCalled();
      await expectAbsentDisabled(app);
    } finally {
      await app.close();
    }
  });
});

describe.each([
  ['an unmarked stack', { [PRACTICE_STACK_MARKER]: undefined }],
  ['a staging environment name', { BRIGHTPATH_RELEASE_ENVIRONMENT: 'staging' }],
  [
    'a tampered boot policy',
    {
      BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: join(
        out,
        'boot-policy-tampered.json',
      ),
    },
  ],
])('gap 3 on the practice root: %s (boot refused)', (_name, overrides) => {
  let app: INestApplication;
  let ref: TestingModule;

  beforeAll(async () => {
    ({ app, ref } = await boot(bootEnv(overrides)));
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  it('installs nothing and serves nothing; absent routes keep the same disabled answer', async () => {
    const source = ref.get<ReleaseAuthorityBootSource>(RELEASE_AUTHORITY_BOOT);
    expect(source.policy_bytes).toBeNull();
    const res = await signedIn(app, PUBLISHED);
    expect(res.status).toBe(503);
    expect(published.listPublished).not.toHaveBeenCalled();
    await expectAbsentDisabled(app);
  });
});
