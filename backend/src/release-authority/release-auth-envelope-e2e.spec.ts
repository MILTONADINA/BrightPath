/**
 * Roadmap P2 falsifier: one REAL catalogued business handler served (or
 * refused) end to end by the ADR-007 envelope, both stages from one installed
 * boot source.
 *
 * Nothing in the existing batteries joins the two stages over real production
 * wiring: `release-auth-ac-006-007.gate.spec.ts` hand-builds an execution
 * registry and calls the gate directly, and `release-auth-ac-012.*` stop at
 * the boot source. This spec installs the boot through the real
 * ReleaseAuthorityModule factory (disposable in-memory Ed25519 keys, the real
 * backend/operation-catalogue.json, measured TCB module bytes, throwaway
 * read-only files) so the registry is the one
 * `release-authority-execution-registry.helper.ts` builds from
 * `RELEASE_CATALOGUE_ENTRIES` and this process's own controllers.
 *
 * Served route: `LearnerBatchController.options`
 * (`GET /api/v1/enrollments/batches/options`), catalogue entry
 * `enrolment.batch.options.read`, class BUSINESS_HTTP, scope_kind
 * TENANT_SCHOOL_RESOURCE. Only the authentication machinery (SupabaseGuard /
 * SchoolCapabilityGuard), the domain service and the durable authority store
 * are replaced; the global ReleaseAdmissionGuard, ReleaseAuthorityGate,
 * ReleaseAuthorityFenceInterceptor, execution registry and catalogue are the
 * real objects.
 */
import { mkdtempSync } from '../../test/temp-root';
import { chmodSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { BffResponseFenceInterceptor } from './release-response-scope.interceptor';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { APP_ROLES } from '../auth/app-roles';
import {
  attachAuthorizationSnapshot,
  buildRequestAuthorizationSnapshot,
  getNamedOrganizationIds,
} from '../auth/authorization-snapshot.helper';
import {
  attachSnapshot,
  type AuthorizationSnapshot,
} from '../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { LearnerBatchController } from '../enrollments/learner-batch/learner-batch.controller';
import { LearnerBatchService } from '../enrollments/learner-batch/learner-batch.service';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseActivationState } from '../release-activation/release-activation-states';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { BOOT_INSTALLATION_RECEIPT_SCHEMA } from './boot-installation-receipt.helper';
import { readBuildCatalogue } from './build-artifact-identity.helper';
import { manifestDigest } from './manifest-admission.helper';
import {
  BUILD_CATALOGUE_PATH,
  TCB_MODULES,
  measureModules,
} from './production-boot-probe.helper';
import type { CohortAssignment } from './profile-selector.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import type { ExecutionBoundaryDefinition } from './release-authority-execution-boundary.helper';
import { executionOperationId } from './release-authority-execution-registry.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  catalogueOperationIdForRoute,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityModule } from './release-authority.module';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  RELEASE_AUTHORITY_TCB,
  type ArtifactManifestBody,
  type ProfileManifestBody,
  type SelectableManifest,
  type TaggedProfileScope,
} from './release-authority.types';
import {
  signEnvelope,
  testArtifactBody,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

/**
 * Stands in for the BFF cookie intake: `hasValidatedBffPrincipal` is a WeakMap
 * bound to the request object. Only this exact-request stamp makes
 * `deriveCredentialChannel` answer BFF_SESSION. Native installation does not
 * change this portal fixture's signed surface or credential channel.
 */
const mockValidated = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidated.has(input),
}));

/** Register-level identity of the chosen catalogue entry. */
const CATALOGUE_ID = 'enrolment.batch.options.read';
const BINDING = 'GET /api/v1/enrollments/batches/options';
/** The id both envelope stages derive from the compiled route. */
const EXECUTION_ID = `backend:${BINDING}`;
const TARGET_KEY = 'self-hosted:test-instance-1:local-test';
import {
  selectionAssignment,
  selectionBaseline,
  selectionProfileBody as testProfileBody,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
const PROVENANCE =
  'throwaway reviewed source/build receipt for the envelope e2e';
const TENANT_ID = '10000000-0000-4000-8000-00000000000a';
const SCHOOL_ID = '10000000-0000-4000-8000-0000000000b1';
const OTHER_SCHOOL_ID = '10000000-0000-4000-8000-0000000000b2';
const NOW = new Date('2026-06-02T00:00:00.000Z');
const SCHOOL_SCOPE: TaggedProfileScope = {
  kind: 'SCHOOL',
  tenant_id: TENANT_ID,
  leaf_school_id: SCHOOL_ID,
};

const dir = mkdtempSync(join(tmpdir(), 'bp-envelope-e2e-'));
const owner = testSigner('disposable-owner');
const root = testSigner('test-recovery-root');
let seq = 0;

function must<T>(value: T | null): T {
  if (value === null) throw new Error('unmeasured test module');
  return value;
}

/** The catalogue shipped next to the backend, read exactly as boot reads it. */
const CATALOGUE = (() => {
  const read = readBuildCatalogue(BUILD_CATALOGUE_PATH);
  if (!read.ok) throw new Error(read.findings.join());
  return read.catalogue;
})();

/** Policy bound to the TCB digests measured from THIS process's module bytes. */
const POLICY = testPolicy(
  [
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
    { signer: root, roles: ['RECOVERY_ROOT'] },
  ],
  {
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

function file(text: string, mode = 0o444): string {
  seq += 1;
  const path = join(dir, `f${seq}.json`);
  writeFileSync(path, text);
  chmodSync(path, mode);
  return path;
}

const RECEIPT = signEnvelope(
  {
    schema: BOOT_INSTALLATION_RECEIPT_SCHEMA,
    boot_policy_digest: POLICY_DIGEST,
    verifier_digest: POLICY.verifier_digest,
    build_provenance_digest: sha256Digest(PROVENANCE),
    target_key: TARGET_KEY,
    root_key_id: root.key_id,
    owner_ref: 'owner-person-1',
    issued_at: '2026-01-01T00:00:00.000Z',
    anti_rollback_version: 1,
    idempotency_key: 'boot-install-v1',
  },
  [root],
);

/** Release-restricted runtime plus every protected boot-installation input. */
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

interface FakeAuthorityState {
  generation: bigint;
  manifests: SelectableManifest[];
  assignments: CohortAssignment[];
  /** What the session token claims; stage two must never read it. */
  sessionSchoolId: string | null;
  /** The ADR-006 leaf the authentication boundary resolved (MfaPolicyGuard). */
  leafSchoolId: string | null;
  now: Date;
}

const state: FakeAuthorityState = {
  generation: 0n,
  manifests: [],
  assignments: [],
  sessionSchoolId: SCHOOL_ID,
  leafSchoolId: SCHOOL_ID,
  now: NOW,
};

/**
 * The authentication-boundary snapshot the global MfaPolicyGuard attaches via
 * requestAuthorizationSnapshot. In-process stand-in: the real guard chain is
 * exercised by the staging journey, not by this spec.
 */
function attachPrincipalLeaf(req: object, leafSchoolId: string | null): void {
  const snapshot: AuthorizationSnapshot = {
    subjectId: 'actor-1',
    tenantId: TENANT_ID,
    leafSchoolId,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: NOW.toISOString(),
  };
  attachSnapshot(req, snapshot);
}

/** Only the three durable reads the gate makes; every other store call is unused. */
const fakeStore = {
  snapshot: async (target_key: string) => ({
    target_key,
    generation: state.generation,
    manifests: [
      selectionBaseline(ARTIFACT_DIGEST, POLICY_DIGEST, owner),
      ...state.manifests,
    ],
    now: state.now,
  }),
  generation: async () => state.generation,
  cohortAssignments: async () => state.assignments,
};

const bootRows: unknown[] = [];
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
};

/** The domain read behind the route; its payload names THIS test as the source. */
const handlerService = {
  options: jest.fn(async () => ({
    academic_years: [],
    class_sections: [],
    academic_years_truncated: false,
    class_sections_next_cursor: null,
    marker: 'served-by-the-real-catalogued-handler',
  })),
};

/** Stand-in for SupabaseGuard + SchoolCapabilityGuard: attaches the live snapshot. */
class EnvelopeAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    // The session's own school claim is present but stage two never reads it.
    req.user = Object.assign(
      { sub: 'actor-1', tenant_id: TENANT_ID },
      state.sessionSchoolId === null
        ? {}
        : { school_id: state.sessionSchoolId },
    );
    mockValidated.add(req);
    attachAuthorizationSnapshot(
      req,
      buildRequestAuthorizationSnapshot({
        principalId: 'actor-1',
        sessionId: 'session-1',
        tenantId: TENANT_ID,
        authorizedRoleRows: [
          { role: APP_ROLES.ADMIN, organization_id: SCHOOL_ID },
        ],
        requiredRoles: [APP_ROLES.ADMIN],
        tenantClaim: undefined,
        declaredCrossTenantTarget: false,
        namedOrganizationIds: getNamedOrganizationIds(req, []),
        now: NOW,
      }),
    );
    attachPrincipalLeaf(req, state.leafSchoolId);
    return true;
  }
}

/**
 * A stored profile row whose signed bytes carry every authority fact. The
 * operation keys are the compiled `backend:<binding>` ids both stages derive
 * from the route; the dotted catalogue id is a register-level identity that
 * never appears in the envelope vocabulary.
 */
function profileRow(over: {
  enabled: readonly string[];
  scope: TaggedProfileScope;
  state?: ReleaseActivationState;
  /** false omits the declared byte bound, so the fence must discard the result. */
  bounds?: boolean;
}): SelectableManifest {
  const body: ProfileManifestBody = testProfileBody(ARTIFACT_DIGEST, {
    cohort: over.scope.kind === 'PUBLICATION' ? null : TEST_SELECTION_COHORT,
    enabled_operations: [...over.enabled],
    dependencies: {},
    scope: over.scope,
    surface_channel: { surface: 'PORTAL', channel: 'web-production' },
    credential_channels: { [EXECUTION_ID]: ['BFF_SESSION'] },
    stream_bounds:
      over.bounds === false
        ? {}
        : { [EXECUTION_ID]: { max_bytes: 4096, chunk_bytes: 1024 } },
  });
  return {
    manifest_digest: manifestDigest(body),
    target_key: TARGET_KEY,
    state:
      over.state ?? (over.scope.kind === 'PUBLICATION' ? 'ENABLED' : 'STAGED'),
    cohort: body.cohort,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: POLICY_DIGEST,
    artifact_manifest_digest: ARTIFACT_DIGEST,
    manifest_bytes: signEnvelope(body, [owner]),
  };
}

const enabledRow = () =>
  profileRow({ enabled: [EXECUTION_ID], scope: SCHOOL_SCOPE });

let app: INestApplication;
let boot: ReleaseAuthorityBootSource;
let savedEnv: NodeJS.ProcessEnv;

/** The installed definition of the real handler, or a hard failure. */
function definitionOf(): ExecutionBoundaryDefinition {
  const definition = boot.execution?.definitions.get(
    LearnerBatchController.prototype.options,
  );
  if (!definition)
    throw new Error('the registry has no definition for the handler');
  return definition;
}

/** A request-shaped object carrying one live snapshot (as the auth guard leaves it). */
function attestedRequest(named: readonly string[]): RoleScopedRequest {
  const req: RoleScopedRequest = {
    user: { sub: 'actor-1', tenant_id: TENANT_ID },
  };
  mockValidated.add(req);
  attachAuthorizationSnapshot(
    req,
    buildRequestAuthorizationSnapshot({
      principalId: 'actor-1',
      sessionId: 'session-1',
      tenantId: TENANT_ID,
      authorizedRoleRows: [
        { role: APP_ROLES.ADMIN, organization_id: SCHOOL_ID },
      ],
      requiredRoles: [APP_ROLES.ADMIN],
      tenantClaim: undefined,
      declaredCrossTenantTarget: false,
      namedOrganizationIds: [...named],
      now: NOW,
    }),
  );
  attachPrincipalLeaf(req, state.leafSchoolId);
  return req;
}

describe('ADR-007 envelope end to end over one real catalogued business read', () => {
  beforeAll(async () => {
    savedEnv = { ...process.env };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    Object.assign(process.env, BOOT_ENV);
    const moduleRef = await Test.createTestingModule({
      imports: [ReleaseAuthorityModule],
      controllers: [LearnerBatchController],
      providers: [
        // INV-SEC-236: mirror AppModule's outermost fence registration.
        {
          provide: APP_INTERCEPTOR,
          useClass: BffResponseFenceInterceptor,
        },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        { provide: LearnerBatchService, useValue: handlerService },
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .overrideProvider(ReleaseAuthorityStore)
      .useValue(fakeStore)
      .overrideGuard(SupabaseGuard)
      .useValue(new EnvelopeAuthGuard())
      .overrideGuard(SchoolCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
    boot = moduleRef.get<ReleaseAuthorityBootSource>(RELEASE_AUTHORITY_BOOT);
  }, 60_000);

  afterAll(async () => {
    await app.close();
    process.env = savedEnv;
  });

  beforeEach(() => {
    handlerService.options.mockClear();
    state.generation = 0n;
    state.manifests = [enabledRow()];
    state.assignments = [selectionAssignment(SCHOOL_SCOPE)];
    state.sessionSchoolId = SCHOOL_ID;
    state.leafSchoolId = SCHOOL_ID;
    state.now = NOW;
  });

  const read = (query: Record<string, string> = {}) =>
    request(app.getHttpServer())
      .get('/api/v1/enrollments/batches/options')
      .query(query);

  it('the module factory installs a boot source from the disposable receipt', () => {
    expect(boot.policy_bytes).toBe(POLICY_BYTES);
    expect(boot.anchor_digest).toBe(POLICY_DIGEST);
    expect(boot.catalogue?.digest).toBe(CATALOGUE.digest);
    expect(boot.catalogue?.ids.has(EXECUTION_ID)).toBe(true);
    expect(boot.artifact_manifest_digest).toBe(ARTIFACT_DIGEST);
    expect(bootRows).toHaveLength(1);
  });

  it('stage one and stage two derive the same operation id for the real binding', () => {
    const definition = definitionOf();
    expect(
      catalogueOperationIdForRoute(
        'GET',
        '/api/v1/enrollments/batches/options',
      ),
    ).toBe(EXECUTION_ID);
    expect(executionOperationId(BINDING)).toBe(EXECUTION_ID);
    expect(definition.operation_id).toBe(EXECUTION_ID);
    expect(definition.kind).toBe('HTTP');
    expect(definition.dependencies).toEqual([]);
    expect(enabledRow().enabled_operations).toContain(definition.operation_id);
  });

  it('serves the catalogued read when the ENABLED profile admits the operation', async () => {
    const res = await read({ organization_id: SCHOOL_ID });
    expect(res.status).toBe(200);
    expect(res.text).toContain('served-by-the-real-catalogued-handler');
    expect(handlerService.options).toHaveBeenCalledTimes(1);
  });

  it('discards a served result when no byte bound is declared (stage two releases it)', async () => {
    state.manifests = [
      profileRow({
        enabled: [EXECUTION_ID],
        scope: SCHOOL_SCOPE,
        bounds: false,
      }),
    ];
    const res = await read({ organization_id: SCHOOL_ID });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    // The handler ran; only the fence's release step refused the bytes.
    expect(handlerService.options).toHaveBeenCalledTimes(1);
  });

  it('refuses the same request with the documented code when the operation is not enabled', async () => {
    state.manifests = [profileRow({ enabled: [], scope: SCHOOL_SCOPE })];
    const res = await read({ organization_id: SCHOOL_ID });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(handlerService.options).not.toHaveBeenCalled();
  });

  it('refuses the same request when the activation is DISABLED', async () => {
    state.manifests = [
      profileRow({
        enabled: [EXECUTION_ID],
        scope: SCHOOL_SCOPE,
        state: 'DISABLED',
      }),
    ];
    const res = await read({ organization_id: SCHOOL_ID });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(handlerService.options).not.toHaveBeenCalled();
  });

  it('resolves the TENANT_SCHOOL_RESOURCE read from the principal leaf; a named school only confirms it', async () => {
    const definition = definitionOf();
    expect(definition.scope_kind).toBe('SCHOOL');
    const served = {
      scope: SCHOOL_SCOPE,
      surface_channel: { surface: 'PORTAL', channel: 'web-production' },
      authentication: 'USER',
      checks: 'PERMITTED',
    };
    expect(await definition.resolve(attestedRequest([]))).toEqual(served);
    expect(await definition.resolve(attestedRequest([SCHOOL_ID]))).toEqual(
      served,
    );
    expect(
      await definition.resolve(attestedRequest([OTHER_SCHOOL_ID])),
    ).toBeNull();
    state.leafSchoolId = null;
    expect(await definition.resolve(attestedRequest([SCHOOL_ID]))).toBeNull();
  });

  it('serves a school-scoped read that names no school from the principal leaf', async () => {
    state.sessionSchoolId = null;
    const res = await read();
    expect(res.status).toBe(200);
    expect(handlerService.options).toHaveBeenCalledTimes(1);
  });

  it('refuses when the principal has no single leaf, whatever the token claims', async () => {
    state.leafSchoolId = null;
    state.sessionSchoolId = SCHOOL_ID;
    const res = await read({ organization_id: SCHOOL_ID });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(handlerService.options).not.toHaveBeenCalled();
  });

  it('pins the tenant business read separately from this school-scoped read', () => {
    const businessHttp = RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) => entry.operation_class === 'BUSINESS_HTTP',
    );
    expect(businessHttp.length).toBeGreaterThan(0);
    // SEC-090/092 adds the first TENANT business read; re-measured from the
    // merged catalogue, not a new grant or a change to this school boundary.
    expect(
      businessHttp
        .filter((entry) => entry.scope_kind === 'TENANT')
        .map((entry) => [entry.catalogue_operation_id, entry.binding]),
    ).toEqual([
      // Listed, not enabled: the recorded owner's school-type list (feature 24 SV-8).
      [
        'school.institution_type.list',
        'GET /api/v1/organization/school-institution-types',
      ],
      ['security.lockouts.read', 'GET /api/v1/security/lockouts'],
      // Listed, not enabled: the grant-only teacher's by-id assessment read.
      ['assessments.assessment.read', 'GET /api/v1/assessments/:id'],
      // Listed, not enabled: the assessment list the grades screen reads.
      ['assessments.assessment.list', 'GET /api/v1/assessments'],
      // Feature 09 inbox (pull request 1007): notification.inbox.list,
      // notification.inbox.unread-count and notification.inbox.mark-read are the
      // caller's own rows, tenant scope, listed DISABLED; measured on the joined
      // tree. Ledger BM-207;
      // review merge-receipts/verifier-integration-5-98e3509d21.json;
      // supervisor ruling 2026-12-23, owner confirms before main.
      ['notification.inbox.list', 'GET /api/v1/notifications'],
      [
        'notification.inbox.unread-count',
        'GET /api/v1/notifications/unread-count',
      ],
      ['notification.inbox.mark-read', 'POST /api/v1/notifications/:id/read'],
      // P5-44: the recorded owner creates a school of the tenant, listed
      // DISABLED. merge-receipts/verifier-b0101-institution-setup.json;
      // supervisor ruling 2026-12-23, owner confirms before main.
      ['institution.setup.create', 'POST /api/v1/organization/institutions'],
    ]);
    expect(
      businessHttp.find(
        (entry) => entry.catalogue_operation_id === CATALOGUE_ID,
      )?.scope_kind,
    ).toBe('TENANT_SCHOOL_RESOURCE');
  });
});
