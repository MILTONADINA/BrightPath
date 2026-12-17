/**
 * P2 serve test (plan P8 "test that proves it wrong", refusal chain R1-R9).
 *
 * A release-restricted runtime (NODE_ENV=production for this module only)
 * boots the real ReleaseAuthorityModule from disposable STAGING-ONLY inputs
 * (TRUST-R2 item 4: in-memory Ed25519 keys, throwaway read-only files in a
 * mkdtemp dir; never satisfies AC-012), then drives ONE operation that is
 * both a mapped PROFILE-R1 row and a BUSINESS_HTTP entry with SCHOOL scope:
 *
 *   row 42 BP-FIN-VIEW-001 -> finance.report.view
 *   GET /api/v1/finance/ledger-reports/:kind (FinanceLedgerReportsController.view)
 *
 * End state the plan names: that op returns 2xx for a cohort member; one
 * non-enabled op (finance.export.retrieve, GET /api/v1/finance/exports/:id)
 * returns the registered 503; GET /health returns 200.
 *
 * It does NOT serve. The GREEN block asserts each refusal step that clears
 * and the first one that stops. P7 made the feature-39 ReleaseOperationGuard
 * deny-only in a restricted runtime (INV-AUTHZ-028), so R9 now clears; the
 * finance admission guard defers to the ADR-007 decision but keeps its
 * deny-only FR-008 check, and register row 55 (BP-FIN-VIEW-001) carries
 * BP_GLOBAL_AC_005 PENDING, which no engineering change may pre-empt
 * (feature-18 STRUCT-GLOBAL-AC-PENDING, OWNER-ONLY). That is the stop. The
 * RED end state is an `it.failing` test: its body asserts the 2xx, jest runs
 * it, and the suite stays green only while that assertion fails. When P2
 * really serves, it turns red and must become a plain `it`.
 *
 * Replaced: SupabaseGuard (authentication stand-in), the domain services,
 * PrismaService (boot clock, boot-installation row, emergency-disable row,
 * one CURRENT school grant for the finance principal)
 * and ReleaseAuthorityStore (durable manifest/cohort rows). The store
 * stand-in is the ONLY way this tree can hold a STAGED cohort row: the
 * control-plane admission/transition path refuses (asserted below), so the
 * owner admission and activation acts are simulated, not performed.
 * Real: ReleaseAdmissionGuard, ReleaseOperationGuard, ReleaseAuthorityGate,
 * ReleaseAuthorityFenceInterceptor, the boot factory, the execution
 * registry, both catalogues, the staging admission-set resolution and the
 * finance admission guard.
 */
import { mkdtempSync } from '../../test/temp-root';
import { chmodSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  Controller,
  Get,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  type Provider,
  type Type,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR, Reflector } from '@nestjs/core';
import { BffResponseFenceInterceptor } from './release-response-scope.interceptor';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test, type TestingModule } from '@nestjs/testing';
import request = require('supertest');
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
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CacheService } from '../cache/cache.service';
import {
  CRON_AUTHENTICATION_HEALTH,
  HealthController,
} from '../common/health.controller';
import { cronAuthenticationHealth } from '../common/cron-authentication-health.helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { FinanceAdjustmentsAdmissionGuard } from '../finance-adjustments/finance-adjustments-admission.guard';
import { adr007AdmittedFinanceOperation } from '../finance-adjustments/finance-adjustments-adr007-admission.helper';
import { isFinanceAdjustmentsOperationAdmitted } from '../finance-adjustments/finance-adjustments.catalogue';
import { legacyFinanceWritersDisposed } from '../finance-adjustments/finance-legacy-writers.inventory';
import { FinanceExportsService } from '../finance-adjustments/finance-exports.service';
import { FinanceLedgerReportsController } from '../finance-adjustments/finance-ledger-reports.controller';
import { FinanceReportsService } from '../finance-adjustments/finance-reports.service';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueModule } from '../release-catalogue/release-catalogue.module';
import { ReleaseCatalogueStartupService } from '../release-catalogue/release-catalogue-startup.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { PRODUCTION_ADMISSION_ACCEPTED } from '../release-control/release-control-runtime.helper';
import { BOOT_INSTALLATION_RECEIPT_SCHEMA } from './boot-installation-receipt.helper';
import { verifyBootPolicy } from './boot-policy-verifier.helper';
import { readBuildCatalogue } from './build-artifact-identity.helper';
import { manifestDigest } from './manifest-admission.helper';
import {
  BUILD_CATALOGUE_PATH,
  TCB_MODULES,
  measureModules,
} from './production-boot-probe.helper';
import type { CohortAssignment } from './profile-selector.helper';
import {
  RELEASE_ADMISSION_SET,
  ReleaseAdmissionSetModule,
} from './release-admission-set.provider';
import { sha256Digest } from './release-authority-canonical.helper';
import type { ControlAuthority } from './release-authority-control.service';
import { RELEASE_AUTHORITY_CONTROL_AUTHORITY } from './release-authority-control.providers';
import {
  RELEASE_AUTHORITY_ADMISSION,
  RELEASE_AUTHORITY_BOOT,
  catalogueOperationIdForRoute,
  usesRawResponse,
  type ReleaseAuthorityAdmission,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityModule } from './release-authority.module';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  RELEASE_AUTHORITY_TCB,
  type ArtifactManifestBody,
  type ProfileManifestBody,
  type SelectableManifest,
  type TaggedProfileScope,
} from './release-authority.types';
import { EMPTY_RELEASE_ADMISSION } from './staging-boot-policy.loader';
import {
  signEnvelope,
  testArtifactBody,
  testPolicy,
  testProfileBody,
  testSigner,
} from './testing/release-authority.fixtures';

/** BFF cookie intake stand-in (as in release-auth-envelope-e2e.spec.ts). */
const mockValidated = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidated.has(input),
}));

const PROFILE_ROW = 'BP-FIN-VIEW-001';
const CATALOGUE_ID = 'finance.report.view';
const ROUTE = '/api/v1/finance/ledger-reports/:kind';
const EXECUTION_ID = `backend:GET ${ROUTE}`;
const OFF_ROUTE = '/api/v1/finance/exports/:id';
const OFF_EXECUTION_ID = `backend:GET ${OFF_ROUTE}`;
const CONTROL_EXECUTION_ID =
  'backend:POST /api/v1/release-authority/manifests/admit-artifact';
const TARGET_KEY = 'self-hosted:test-instance-1:local-test';
const PROVENANCE =
  'disposable staging-only build receipt for the P2 serve test';
const TENANT_ID = '20000000-0000-4000-8000-00000000000a';
const SCHOOL_ID = '20000000-0000-4000-8000-0000000000b1';
const EXPORT_ID = '20000000-0000-4000-8000-0000000000e1';
const COHORT = { cohort_id: 'p2-serve-test-cohort', revision: 1 };
const NOW = new Date('2026-06-02T00:00:00.000Z');
const SCHOOL_SCOPE: TaggedProfileScope = {
  kind: 'SCHOOL',
  tenant_id: TENANT_ID,
  leaf_school_id: SCHOOL_ID,
};

const dir = mkdtempSync(join(tmpdir(), 'bp-p2-serve-'));
const owner = testSigner('disposable-staging-owner');
const root = testSigner('disposable-staging-root');
let seq = 0;

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('unmeasured');
  return value;
}

function file(text: string): string {
  seq += 1;
  const path = join(dir, `f${seq}.json`);
  writeFileSync(path, text);
  chmodSync(path, 0o444);
  return path;
}

const CATALOGUE = (() => {
  const read = readBuildCatalogue(BUILD_CATALOGUE_PATH);
  if (!read.ok) throw new Error(read.findings.join());
  return read.catalogue;
})();

const POLICY = testPolicy(
  [
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
    { signer: root, roles: ['RECOVERY_ROOT'] },
  ],
  {
    recovery_root: root.key_id,
    verifier_digest: must(
      measureModules(__dirname, TCB_MODULES.MANIFEST_VERIFIER),
    ),
    tcb_components: RELEASE_AUTHORITY_TCB.map((component) => ({
      component,
      digest: must(measureModules(__dirname, TCB_MODULES[component])),
    })),
  },
);
const POLICY_BYTES = JSON.stringify(POLICY);
const POLICY_DIGEST = sha256Digest(POLICY_BYTES);
const ARTIFACT_BODY: ArtifactManifestBody = testArtifactBody({
  catalogue_digest: CATALOGUE.digest,
  provenance_digest: sha256Digest(PROVENANCE),
});
const ARTIFACT_DIGEST = manifestDigest(ARTIFACT_BODY);
const RECEIPT = signEnvelope(
  {
    schema: BOOT_INSTALLATION_RECEIPT_SCHEMA,
    boot_policy_digest: POLICY_DIGEST,
    verifier_digest: POLICY.verifier_digest,
    build_provenance_digest: sha256Digest(PROVENANCE),
    target_key: TARGET_KEY,
    root_key_id: root.key_id,
    owner_ref: 'disposable-staging-owner-ref',
    issued_at: '2026-01-01T00:00:00.000Z',
    anti_rollback_version: 1,
    idempotency_key: 'p2-serve-boot-install-v1',
  },
  [root],
);

const BOOT_ENV: Record<string, string> = {
  NODE_ENV: 'production',
  BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'test-instance-1',
  BRIGHTPATH_RELEASE_ENVIRONMENT: 'local-test',
  BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: file(POLICY_BYTES),
  BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: POLICY_DIGEST,
  BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE: file(RECEIPT),
  BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: sha256Digest(RECEIPT),
  BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: root.key_id,
  BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: root.publicKeyB64,
  BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE: file(PROVENANCE),
  BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE: file(
    signEnvelope(ARTIFACT_BODY, [owner]),
  ),
};
/**
 * The runtime build allowlist (P2's only in-tree narrowing step): without it
 * the restricted-runtime startup totality check refuses this module set with
 * RELEASE.CATALOGUE.REFUSED. It removes every handler it does not name, so it
 * is the profile's whole executable surface here.
 */
const ALLOWLIST = [
  'meta.health.liveness',
  'meta.health.readiness',
  CATALOGUE_ID,
  'finance.export.retrieve',
];
BOOT_ENV.RELEASE_BUILD_ALLOWLIST_JSON = JSON.stringify(ALLOWLIST);
/** Inputs that would change what this runtime trusts; absent for the test. */
const UNSET_ENV = [
  'VERCEL',
  'VERCEL_ENV',
  'RELEASE_BOOT_POLICY_FILE',
  'RELEASE_BOOT_POLICY_SHA256',
  'RELEASE_PROFILE_MANIFEST_FILE',
  'RELEASE_ENVIRONMENT_ID',
];

/** The STAGED cohort profile the owner acts would admit and activate. */
function stagedRow(enabled: readonly string[]): SelectableManifest {
  const body: ProfileManifestBody = testProfileBody(ARTIFACT_DIGEST, {
    profile_manifest_id: 'p2-serve-profile',
    cohort: { ...COHORT },
    enabled_operations: [...enabled],
    dependencies: {},
    scope: SCHOOL_SCOPE,
    surface_channel: { surface: 'PORTAL', channel: 'web-production' },
    credential_channels: Object.fromEntries(
      enabled.map((op) => [op, ['BFF_SESSION']]),
    ),
    stream_bounds: Object.fromEntries(
      enabled.map((op) => [op, { max_bytes: 65536, chunk_bytes: 1024 }]),
    ),
  });
  return {
    manifest_digest: manifestDigest(body),
    target_key: TARGET_KEY,
    state: 'STAGED',
    cohort: { ...COHORT },
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: POLICY_DIGEST,
    artifact_manifest_digest: ARTIFACT_DIGEST,
    manifest_bytes: signEnvelope(body, [owner]),
  };
}

const MEMBERSHIP: CohortAssignment = {
  tenant_id: TENANT_ID,
  school_id: SCHOOL_ID,
  ...COHORT,
  generation: 1,
  effective_from: new Date('2026-01-01T00:00:00.000Z'),
  effective_to: new Date('2027-01-01T00:00:00.000Z'),
};

const STAGED = stagedRow([EXECUTION_ID]);
const store = {
  manifests: [STAGED],
  /** The cohort-membership rows; emptied to make the caller a NON-member. */
  members: [MEMBERSHIP],
  snapshot: async (target_key: string) => ({
    target_key,
    generation: 1n,
    manifests: store.manifests,
    now: NOW,
  }),
  generation: async () => 1n,
  cohortAssignments: async () => store.members,
};

const bootRows: unknown[] = [];
/** The emergency-disable row the feature-39 guard reads uncached. */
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
        create: async ({ data }: { data: unknown }) => {
          bootRows.push(data);
          return data;
        },
      },
    }),
  release_control_state: { findUnique: async () => controlState.row },
  // Grant store stand-in (OWNER-GRANT-001): the cohort member holds one
  // CURRENT SCHOOL grant at the leaf for the first role the guard asks for.
  access_grants: {
    findMany: async ({ where }: { where: { role: { in: string[] } } }) => [
      { id: 'grant-1', organization_id: SCHOOL_ID, role: where.role.in[0] },
    ],
  },
  access_grant_revocations: { findMany: async () => [] },
  organizations: {
    findMany: async () => [
      { id: SCHOOL_ID, type: 'school', is_active: true, archived_at: null },
    ],
  },
  // Profile school context the academic-publication actor resolves (ADR-006).
  profiles: {
    findUnique: async () => ({
      tenant_id: TENANT_ID,
      organization_id: SCHOOL_ID,
      school_id: null,
    }),
  },
};

/** A mounted handler with no typed catalogue entry in this artifact. */
@Controller('p2-not-compiled')
class NotCompiledController {
  @Get()
  list(): string {
    return 'never';
  }
}

const reports = {
  view: jest.fn(async () => ({ marker: 'served-finance-report-view' })),
};
const exportsService = { retrieve: jest.fn(), generate: jest.fn() };

function attachPrincipal(req: RoleScopedRequest): RoleScopedRequest {
  req.user = { sub: 'cohort-member-1', tenant_id: TENANT_ID };
  mockValidated.add(req);
  attachAuthorizationSnapshot(
    req,
    buildRequestAuthorizationSnapshot({
      principalId: 'cohort-member-1',
      sessionId: 'session-1',
      tenantId: TENANT_ID,
      authorizedRoleRows: [
        { role: APP_ROLES.ADMIN, organization_id: SCHOOL_ID },
      ],
      requiredRoles: [APP_ROLES.ADMIN],
      tenantClaim: undefined,
      declaredCrossTenantTarget: false,
      namedOrganizationIds: [],
      now: NOW,
    }),
  );
  const leaf: AuthorizationSnapshot = {
    subjectId: 'cohort-member-1',
    tenantId: TENANT_ID,
    leafSchoolId: SCHOOL_ID,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: NOW.toISOString(),
  };
  attachSnapshot(req, leaf);
  return req;
}

/** Authentication stand-in for SupabaseGuard: a validated cohort member. */
class CohortMemberGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    attachPrincipal(context.switchToHttp().getRequest<RoleScopedRequest>());
    return true;
  }
}

type GateRequest = RoleScopedRequest & {
  method: string;
  route: { path: string };
  [RELEASE_AUTHORITY_ADMISSION]?: ReleaseAuthorityAdmission;
};

function viewContext(): { req: GateRequest; ctx: ExecutionContextHost } {
  const req = attachPrincipal({
    method: 'GET',
    route: { path: ROUTE },
  } as GateRequest) as GateRequest;
  const ctx = new ExecutionContextHost(
    [req, {}, () => undefined],
    FinanceLedgerReportsController,
    FinanceLedgerReportsController.prototype.view,
  );
  return { req, ctx };
}

let app: INestApplication;
let moduleRef: TestingModule;
let boot: ReleaseAuthorityBootSource;
let savedEnv: NodeJS.ProcessEnv;

/**
 * Boots the restricted runtime from BOOT_ENV with `allowlist` as the build
 * allowlist: the real release modules and global guards, the given
 * controllers, and the shared Prisma, store and authentication stand-ins.
 */
async function bootServeApp(
  allowlist: readonly string[],
  controllers: Type[],
  providers: Provider[],
): Promise<{ app: INestApplication; moduleRef: TestingModule }> {
  for (const key of UNSET_ENV) delete process.env[key];
  Object.assign(process.env, BOOT_ENV, {
    RELEASE_BUILD_ALLOWLIST_JSON: JSON.stringify(allowlist),
  });
  const ref = await Test.createTestingModule({
    imports: [
      ReleaseAuthorityModule,
      ReleaseCatalogueModule,
      ReleaseAdmissionSetModule,
    ],
    controllers: [...controllers, HealthController],
    providers: [
      // INV-SEC-236: AppModule, not ReleaseAuthorityModule, owns global order.
      {
        provide: APP_INTERCEPTOR,
        useClass: BffResponseFenceInterceptor,
      },
      {
        provide: CRON_AUTHENTICATION_HEALTH,
        useValue: cronAuthenticationHealth,
      },
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      ReleaseDisableStateService,
      { provide: CacheService, useValue: { isAvailable: () => true } },
      ...providers,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(fakePrisma)
    .overrideProvider(ReleaseAuthorityStore)
    .useValue(store)
    .overrideGuard(SupabaseGuard)
    .useValue(new CohortMemberGuard())
    .compile();
  const nest = ref.createNestApplication({ logger: false });
  nest.setGlobalPrefix('api/v1');
  await nest.init();
  return { app: nest, moduleRef: ref };
}

describe('P2 serve: restricted runtime, disposable staging-only keys, one mapped PROFILE-R1 op', () => {
  beforeAll(async () => {
    savedEnv = { ...process.env };
    ({ app, moduleRef } = await bootServeApp(
      ALLOWLIST,
      [FinanceLedgerReportsController],
      [
        { provide: FinanceReportsService, useValue: reports },
        { provide: FinanceExportsService, useValue: exportsService },
      ],
    ));
    boot = moduleRef.get<ReleaseAuthorityBootSource>(RELEASE_AUTHORITY_BOOT);
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    process.env = savedEnv;
  });

  beforeEach(() => {
    reports.view.mockClear();
    exportsService.retrieve.mockClear();
    store.manifests = [STAGED];
    controlState.row = null;
  });

  const operationGuard = () =>
    new ReleaseOperationGuard(
      new Reflector(),
      moduleRef.get(ReleaseDisableStateService),
      moduleRef.get(ReleaseCatalogueGateService),
    );

  const viewReport = () =>
    request(app.getHttpServer()).get(
      '/api/v1/finance/ledger-reports/settlements',
    );

  describe('GREEN: refusal chain up to the first stop', () => {
    it('picks a mapped PROFILE-R1 row whose entry is BUSINESS_HTTP with SCHOOL scope', () => {
      const entry = must(
        RELEASE_CATALOGUE_ENTRIES.find(
          (e) => e.catalogue_operation_id === CATALOGUE_ID,
        ),
      );
      expect(entry.requirement_id).toBe(PROFILE_ROW);
      expect(entry.operation_class).toBe('BUSINESS_HTTP');
      expect(entry.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
      expect(`backend:${entry.binding}`).toBe(EXECUTION_ID);
      expect(catalogueOperationIdForRoute('GET', ROUTE)).toBe(EXECUTION_ID);
    });

    it('startup (before R1): the catalogue totality check passes only under the runtime allowlist', () => {
      const startup = moduleRef.get(ReleaseCatalogueStartupService);
      expect(startup.report()).toMatchObject({ ok: true, entry_count: 4 });
      // The same compiled set with no allowlist refuses to start.
      expect(() => startup.check({ NODE_ENV: 'production' })).toThrow(
        /^RELEASE\.CATALOGUE\.REFUSED: /,
      );
    });

    it('R1 cleared: the installed boot policy verifies against its anchor and observation', () => {
      expect(boot.policy_bytes).toBe(POLICY_BYTES);
      expect(boot.anchor_digest).toBe(POLICY_DIGEST);
      const verdict = verifyBootPolicy(
        boot.policy_bytes,
        boot.anchor_digest,
        boot.observation,
      );
      expect(verdict.ok).toBe(true);
    });

    it('R2 + R3 cleared: the root-signed receipt was recorded and the artifact manifest admitted', () => {
      expect(bootRows).toEqual([
        expect.objectContaining({
          target_key: TARGET_KEY,
          boot_policy_digest: POLICY_DIGEST,
        }),
      ]);
      expect(boot.artifact_manifest_digest).toBe(ARTIFACT_DIGEST);
    });

    it('R4 cleared: catalogue, target and artifact identity are all known', () => {
      expect(boot.catalogue?.digest).toBe(CATALOGUE.digest);
      expect(boot.target).toEqual(ARTIFACT_BODY.target);
    });

    it('R5 cleared: the op, the off op and the control route are in the shipped catalogue', () => {
      expect(boot.catalogue?.ids.has(EXECUTION_ID)).toBe(true);
      expect(boot.catalogue?.ids.has(OFF_EXECUTION_ID)).toBe(true);
      expect(boot.catalogue?.ids.has(CONTROL_EXECUTION_ID)).toBe(true);
    });

    it('P5 not admitted by this fixture: mapped controls remain excluded by its narrow allowlist and resolve no operator session', async () => {
      // Amendment 4 OD-RUNTIME-4 maps the controls, but this fixture's
      // allowlist does not admit them. Mapping alone grants no authority.
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter((e) =>
          e.binding.includes('/release-authority/'),
        ).map((e) => e.catalogue_operation_id),
      ).toEqual([
        'release.authority.admit_artifact',
        'release.authority.admit_profile',
        'release.authority.transition',
        'release.authority.recover',
        // Amendment 7: mapping the v4 cohort control does not admit it here.
        'release.authority.change_cohort',
        'release.authority.lookup',
      ]);
      const res = await request(app.getHttpServer())
        .post('/api/v1/release-authority/manifests/admit-artifact')
        .send({});
      expect(res.status).toBe(404);
      // Even if mounted: the installed ControlAuthority resolves no session.
      // The owner's signed Amendment 4 receipt verifies (commit c543aecf4e), so
      // the operator-session adapter is installed for this verified boot and
      // knows its verified context; with no operator session every control
      // still refuses before any store.
      const authority = moduleRef.get<ControlAuthority>(
        RELEASE_AUTHORITY_CONTROL_AUTHORITY,
      );
      await expect(authority.session('session-1')).resolves.toBeNull();
      await expect(authority.context()).resolves.toEqual(
        expect.objectContaining({
          catalogue_digest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
        }),
      );
    });

    it('R6 cleared at ingress with the stand-in STAGED cohort row: the op is admitted provisionally', async () => {
      const { req, ctx } = viewContext();
      const gate = moduleRef.get(ReleaseAuthorityGate);
      await expect(gate.admitRestricted(ctx)).resolves.toBe(true);
      expect(req[RELEASE_AUTHORITY_ADMISSION]).toMatchObject({
        operation_id: EXECUTION_ID,
        manifest_digest: null,
      });
    });

    it('R7 cleared: the execution registry defines the handler with SCHOOL scope from the principal leaf', async () => {
      const definition = must(
        boot.execution?.definitions.get(
          FinanceLedgerReportsController.prototype.view,
        ),
      );
      expect(definition.operation_id).toBe(EXECUTION_ID);
      expect(definition.scope_kind).toBe('SCHOOL');
      expect(await definition.resolve(viewContext().req)).toMatchObject({
        scope: SCHOOL_SCOPE,
        surface_channel: { surface: 'PORTAL', channel: 'web-production' },
      });
    });

    it('R6 (stage two) + R8 cleared: the cohort member selects the STAGED profile; no raw response', async () => {
      expect(
        usesRawResponse(
          FinanceLedgerReportsController,
          FinanceLedgerReportsController.prototype.view,
        ),
      ).toBe(false);
      const { req, ctx } = viewContext();
      const gate = moduleRef.get(ReleaseAuthorityGate);
      await gate.admitRestricted(ctx);
      await gate.completeAdmission(ctx);
      expect(req[RELEASE_AUTHORITY_ADMISSION]).toMatchObject({
        operation_id: EXECUTION_ID,
        manifest_digest: STAGED.manifest_digest,
        stream_bound: { max_bytes: 65536, chunk_bytes: 1024 },
      });
    });

    it('R9 cleared (P7): the feature-39 guard defers to ADR-007; PRODUCTION_ADMISSION_ACCEPTED stays false', async () => {
      expect(PRODUCTION_ADMISSION_ACCEPTED).toBe(false);
      const { ctx } = viewContext();
      await expect(operationGuard().canActivate(ctx)).resolves.toBe(true);
    });

    it('after R9 STOPS: the finance guard takes the ADR-007 decision but denies on the PENDING BP_GLOBAL_AC_005 cell (FR-008)', async () => {
      const res = await viewReport();
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
      expect(reports.view).not.toHaveBeenCalled();
      const { req, ctx } = viewContext();
      const gate = moduleRef.get(ReleaseAuthorityGate);
      await gate.admitRestricted(ctx);
      await gate.completeAdmission(ctx);
      const operation = must(adr007AdmittedFinanceOperation(CATALOGUE_ID, req));
      expect(operation).toMatchObject({ row: PROFILE_ROW, release: 'ENABLED' });
      expect(operation.globalAc[4]).toBe('PENDING');
      expect(legacyFinanceWritersDisposed()).toBe(true);
      expect(isFinanceAdjustmentsOperationAdmitted(operation, true)).toBe(
        false,
      );
    });

    it('after R9: the empty staging set is not the authority; without the ADR-007 decision the finance guard refuses 404', async () => {
      const set = moduleRef.get(RELEASE_ADMISSION_SET);
      expect(set).toBe(EMPTY_RELEASE_ADMISSION);
      const guard = new FinanceAdjustmentsAdmissionGuard(
        new Reflector(),
        fakePrisma as never,
        set,
      );
      await expect(guard.canActivate(viewContext().ctx)).rejects.toMatchObject({
        code: 'RELEASE.OPERATION.DISABLED',
      });
    });

    it('deny-only: an emergency-disable row (read uncached) gives the registered 503; probes stay up', async () => {
      controlState.row = { emergency_disabled: true };
      const res = await viewReport();
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('RELEASE.AUTHORITY.UNAVAILABLE');
      expect(reports.view).not.toHaveBeenCalled();
      const health = await request(app.getHttpServer()).get('/api/v1/health');
      expect(health.status).toBe(200);
      controlState.row = { emergency_disabled: false };
      await expect(
        operationGuard().canActivate(viewContext().ctx),
      ).resolves.toBe(true);
    });

    it('deny-only: an operation that is not a typed catalogue entry of this artifact is denied 404', async () => {
      const req = { method: 'GET', route: { path: '/api/v1/p2-not-compiled' } };
      const ctx = new ExecutionContextHost(
        [req, {}, () => undefined],
        NotCompiledController,
        NotCompiledController.prototype.list,
      );
      await expect(operationGuard().canActivate(ctx)).rejects.toMatchObject({
        code: 'RELEASE.OPERATION.DISABLED',
      });
    });

    // Outside a restricted runtime the guard is unchanged: covered by
    // common/guards/release-operation.guard.spec.ts ("outside a restricted
    // runtime: the cached disable read and the report-only catalogue verdict
    // are unchanged", "FR-010 ... is report-only in development and test",
    // "FR-008 an uncatalogued route is report-only in development and test").

    it('end state, met: the non-enabled op returns the registered 503', async () => {
      const res = await request(app.getHttpServer()).get(
        `/api/v1/finance/exports/${EXPORT_ID}`,
      );
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(exportsService.retrieve).not.toHaveBeenCalled();
    });

    it('end state, met: GET /health returns 200 in the restricted runtime', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health');
      expect(res.status).toBe(200);
    });
  });

  describe('RED: the P2 end state (expected to fail until P5 and the BP_GLOBAL_AC_005 owner disposition land)', () => {
    it.failing(
      'NOT_PROVEN P2 serve: stops at the finance guard, BP-FIN-VIEW-001 BP_GLOBAL_AC_005 PENDING (FR-008)',
      async () => {
        const res = await viewReport();
        expect(res.status).toBe(200);
        expect(res.body.marker).toBe('served-finance-report-view');
      },
    );
  });
});

/**
 * Second serve case, on a NON-finance operation.
 *
 * Choice: amended PROFILE-R1 row 33 BP-GRADE-PUBLISH-001 ->
 * publication.grade.published.read, GET
 * /api/v1/academic-publication/grades/published
 * (AcademicPublicationReadsController.listPublished). Of the 12 mapped rows
 * in docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md, only rows 30, 32
 * and 33 are not finance; all three are BUSINESS_HTTP academic-publication
 * read-backs with scope TENANT_SCHOOL_RESOURCE (SCHOOL in the execution
 * registry), effect_class NONE, so they are read-only. None is guarded by
 * FinanceAdjustmentsAdmissionGuard or another register-cell (PENDING) guard:
 * the handler carries only SupabaseGuard and admits through
 * admitAcademicOperation (grant store + profile school, OWNER-GRANT-001).
 * Row 33 is the simplest of the three: one handler, no path parameter, and
 * its sibling on the controller (review-queue) carries no typed entry, so the
 * build allowlist excludes it.
 */
const SERVE_ROW = 'BP-GRADE-PUBLISH-001';
const SERVE_CATALOGUE_ID = 'publication.grade.published.read';
const SERVE_ROUTE = '/api/v1/academic-publication/grades/published';
const SERVE_EXECUTION_ID = `backend:GET ${SERVE_ROUTE}`;
const SERVE_ALLOWLIST = [
  'meta.health.liveness',
  'meta.health.readiness',
  SERVE_CATALOGUE_ID,
];
const SERVE_STAGED = stagedRow([SERVE_EXECUTION_ID]);
const ASSESSMENT_ID = '20000000-0000-4000-8000-0000000000a5';

const published = {
  listPublished: jest.fn(async () => ({
    marker: 'served-grade-published-read',
  })),
  history: jest.fn(),
};

describe('P2 serve: non-finance op publication.grade.published.read (row 33) in the restricted runtime', () => {
  let serveApp: INestApplication;
  let serveEnv: NodeJS.ProcessEnv;

  beforeAll(async () => {
    serveEnv = { ...process.env };
    ({ app: serveApp } = await bootServeApp(
      SERVE_ALLOWLIST,
      [AcademicPublicationReadsController],
      [
        { provide: GradePublishedReadService, useValue: published },
        { provide: GradeReviewQueueService, useValue: { list: jest.fn() } },
      ],
    ));
  }, 60_000);

  afterAll(async () => {
    await serveApp?.close();
    process.env = serveEnv;
    store.manifests = [STAGED];
    store.members = [MEMBERSHIP];
  });

  beforeEach(() => {
    published.listPublished.mockClear();
    store.manifests = [SERVE_STAGED];
    store.members = [MEMBERSHIP];
    controlState.row = null;
  });

  const readPublished = () =>
    request(serveApp.getHttpServer())
      .get('/api/v1/academic-publication/grades/published')
      .query({ assessment_id: ASSESSMENT_ID });

  it('the row is a BUSINESS_HTTP, school-scoped, effect-free typed entry', () => {
    const entry = must(
      RELEASE_CATALOGUE_ENTRIES.find(
        (e) => e.catalogue_operation_id === SERVE_CATALOGUE_ID,
      ),
    );
    expect(entry.requirement_id).toBe(SERVE_ROW);
    expect(entry.operation_class).toBe('BUSINESS_HTTP');
    expect(entry.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
    expect(entry.effect_class).toBe('NONE');
    expect(`backend:${entry.binding}`).toBe(SERVE_EXECUTION_ID);
    expect(catalogueOperationIdForRoute('GET', SERVE_ROUTE)).toBe(
      SERVE_EXECUTION_ID,
    );
  });

  it('P2 serve: BP-GRADE-PUBLISH-001 returns 2xx for a cohort member under ADR-007 admission', async () => {
    const res = await readPublished();
    expect(res.status).toBe(200);
    expect(res.body.marker).toBe('served-grade-published-read');
    expect(published.listPublished).toHaveBeenCalledTimes(1);
  });

  it('the same call by a cohort NON-member gets the registered 503', async () => {
    store.members = [];
    const res = await readPublished();
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(published.listPublished).not.toHaveBeenCalled();
  });

  it('the same call with the op absent from the STAGED profile gets the registered 503', async () => {
    store.manifests = [stagedRow([EXECUTION_ID])];
    const res = await readPublished();
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(published.listPublished).not.toHaveBeenCalled();
  });
});
