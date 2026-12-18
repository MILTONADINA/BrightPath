/**
 * Feature 57 FR-029 (features/feature-57-api-sync.md): "the server MUST refuse
 * offline operations that the signed profile does not list". The signed
 * profile is the ADR-007 profile manifest (feature 57 "Decisions applied
 * 2026-10-09", PROFILE-R1-ENVELOPE: "the ADR-007 signed envelope ... Until
 * signed, ADR-007 stays Proposed and no row is ENABLED"). Its
 * `enabled_operations` lists catalogue operation ids, which for the offline
 * write path are the `backend:<METHOD> <route>` ids of the sync intake routes
 * in the deployed operation catalogue.
 *
 * Real: the deployed operation catalogue (backend/operation-catalogue.json),
 * ReleaseAdmissionGuard, ReleaseAuthorityGate and its fence interceptor, the
 * Ed25519 profile-manifest verification and the real SyncOperationController.
 * Replaced: the manifest store (rows exactly as the store returns them, signed
 * with disposable in-memory keys: TRUST-R2 item 4, never a production key),
 * SupabaseGuard/RolesGuard (authentication stand-in), the feature 28
 * OfflineRecoveryAdmissionGuard (a separate, later refusal layer with its own
 * proofs; allowed here so the positive control isolates the signed-profile
 * layer) and the three domain services (call recorders).
 *
 * The owner keys (TRUST-R1/TRUST-R2) are not installed in production, so the
 * production state is the `uninstalled` case below: every offline operation is
 * refused. Installing keys enables nothing by itself; only a signed listing
 * does, and an operation the signed listing omits stays refused.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import { ReleaseAuthorityFenceInterceptor } from '../release-authority/release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import type {
  ExecutionBoundaryDefinition,
  ExecutionIdentity,
} from '../release-authority/release-authority-execution-boundary.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
  type SelectableManifest,
} from '../release-authority/release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  manifestDigest,
  signEnvelope,
  testObservation,
  testPolicy,
  testProfileBody,
  testSigner,
} from '../release-authority/testing/release-authority.fixtures';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationStatusService } from './sync-operation-status.service';

const TENANT = '10000000-0000-4000-8000-00000000057a';
const USER = '20000000-0000-4000-8000-00000000057b';
const INTENT = '33333333-3333-4333-8333-333333333333';
/** Fixture idempotency value derived from the intent (not a credential). */
const FIXTURE_IDEMPOTENCY = `fr029-signed-${INTENT.slice(0, 8)}`;
const TARGET_KEY = deploymentTargetKey(TEST_TARGET);
const SUBMIT = 'backend:POST /api/v1/sync/intents';
const BATCH = 'backend:POST /api/v1/sync/intents/batch';
const STATUS = 'backend:GET /api/v1/sync/intents/:intentId/status';
/** The offline surface (FR-029 / LB-18: only the native app is admitted offline). */
const NATIVE_CHANNEL = { surface: 'NATIVE', channel: 'native-production' };

/** The offline intake ids as the deployed catalogue declares them. */
const DEPLOYED_IDS = new Set<string>(
  (
    JSON.parse(
      readFileSync(join(__dirname, '../../operation-catalogue.json'), 'utf8'),
    ) as { operations: { id: string }[] }
  ).operations.map((operation) => operation.id),
);
const OFFLINE_IDS = [SUBMIT, BATCH, STATUS].filter((id) =>
  DEPLOYED_IDS.has(id),
);
const CATALOGUE = new Set<string>([...TEST_CATALOGUE_IDS, ...OFFLINE_IDS]);

const authenticated = new WeakMap<object, ExecutionIdentity>();
const state = { manifests: [] as SelectableManifest[] };
/**
 * ADR-007 section 6 (D10-3): "no cohort-free `ENABLED` manifest may serve a
 * `TENANT` or `SCHOOL` operation". The listing reaches TENANT as the STAGED
 * manifest of the cohort the tenant is durably assigned to.
 */
const COHORT = { cohort_id: 'cohort-57', revision: 1 };
const store = {
  snapshot: async (target_key: string) => ({
    target_key,
    generation: 0n,
    manifests: state.manifests,
    now: new Date('2026-06-02T00:00:00Z'),
  }),
  generation: async () => 0n,
  cohortAssignments: async () => [
    {
      tenant_id: TENANT,
      school_id: null,
      ...COHORT,
      generation: 1,
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: new Date('2027-01-01T00:00:00Z'),
    },
  ],
};
const calls = { submit: 0, batch: 0, status: 0 };
const operations = {
  submit: async () => {
    calls.submit += 1;
    return { intent_id: INTENT, status: 'COMMITTED' };
  },
};
const batch = {
  submitBatch: async () => {
    calls.batch += 1;
    return [];
  },
};
const statuses = {
  status: async () => {
    calls.status += 1;
    return { intent_id: INTENT, status: 'COMMITTED' };
  },
};

/** Authentication stand-in: a session for one staff principal of TENANT. */
class FakeSession implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    req.user = { sub: USER, tenant_id: TENANT };
    req.userRoles = ['teacher'];
    authenticated.set(req, {
      scope: { kind: 'TENANT', tenant_id: TENANT },
      surface_channel: NATIVE_CHANNEL,
      authentication: 'USER',
      checks: 'PERMITTED',
    });
    return true;
  }
}
const allow: CanActivate = { canActivate: () => true };

const owner = testSigner('feature-57-profile-signer');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const ARTIFACT = sha256Digest('feature-57-running-artifact');
const handlers: [Function, string][] = [
  [SyncOperationController.prototype.submit, SUBMIT],
  [SyncOperationController.prototype.submitBatch, BATCH],
  [SyncOperationController.prototype.status, STATUS],
];
const installed: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: CATALOGUE },
  target: TEST_TARGET,
  artifact_manifest_digest: ARTIFACT,
  execution: {
    definitions: new Map<Function, ExecutionBoundaryDefinition>(
      handlers.map(([handler, operation_id]) => [
        handler,
        {
          operation_id,
          kind: 'HTTP',
          scope_kind: 'TENANT',
          authentication: 'USER',
          dependencies: [],
          resolve: async (input: object) => authenticated.get(input) ?? null,
        },
      ]),
    ),
  },
};

/** A stored row exactly as the store returns it: real signed bytes for the running artifact. */
function signedProfile(
  enabled_operations: string[],
  signer = owner,
  over: Partial<SelectableManifest> = {},
  artifact = ARTIFACT,
): SelectableManifest {
  const body: ProfileManifestBody = testProfileBody(artifact, {
    enabled_operations,
    dependencies: {},
    cohort: COHORT,
    scope: { kind: 'TENANT', tenant_id: TENANT },
    surface_channel: NATIVE_CHANNEL,
    credential_channels: Object.fromEntries(
      [...CATALOGUE].map((op) => [op, ['BEARER']]),
    ),
    stream_bounds: Object.fromEntries(
      [...CATALOGUE].map((op) => [op, { max_bytes: 4096, chunk_bytes: 1024 }]),
    ),
  });
  return {
    manifest_digest: manifestDigest(body),
    target_key: TARGET_KEY,
    state: 'STAGED',
    cohort: COHORT,
    effective_from: new Date(body.effective_from),
    effective_to: new Date(body.effective_to),
    enabled_operations: body.enabled_operations,
    sequence: body.sequence,
    policy_digest: sha256Digest(policyBytes),
    artifact_manifest_digest: ARTIFACT,
    manifest_bytes: signEnvelope(body, [signer]),
    ...over,
  };
}

async function appWith(
  boot: ReleaseAuthorityBootSource,
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [SyncOperationController],
    providers: [
      { provide: SyncOperationService, useValue: operations },
      { provide: SyncOperationBatchService, useValue: batch },
      { provide: SyncOperationStatusService, useValue: statuses },
      { provide: ReleaseAuthorityStore, useValue: store },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_INTERCEPTOR, useClass: ReleaseAuthorityFenceInterceptor },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(new FakeSession())
    .overrideGuard(RolesGuard)
    .useValue(allow)
    .overrideGuard(OfflineRecoveryAdmissionGuard)
    .useValue(allow)
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

const RECORD = {
  operation_id: 'attendance_records.upsert',
  intent_id: INTENT,
  idempotency_key: FIXTURE_IDEMPOTENCY,
  semantic_digest: 'sem.v1:fixture',
  sequence: 1,
  dependencies: [],
  record_id: '11111111-1111-4111-8111-111111111111',
};

describe('feature 57 FR-029 NOT_PROVEN (signed-profile refusal facet only, with disposable test keys; the apps/portal queue and service-worker purge half is not asserted here) the signed profile decides which offline operation the server accepts', () => {
  const original = { ...process.env };
  let withKeys: INestApplication;
  let withoutKeys: INestApplication;

  beforeAll(async () => {
    withKeys = await appWith(installed);
    withoutKeys = await appWith(uninstalledBootSource({}));
  });
  afterAll(async () => {
    process.env = original;
    await withKeys.close();
    await withoutKeys.close();
  });
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    calls.submit = 0;
    calls.batch = 0;
    calls.status = 0;
  });

  /** One offline write through every intake route, answered as [status, code]. */
  async function attempt(app: INestApplication) {
    const server = app.getHttpServer();
    const single = await request(server)
      .post('/api/v1/sync/intents')
      .send(RECORD);
    const many = await request(server)
      .post('/api/v1/sync/intents/batch')
      .send({ items: [RECORD] });
    return [single, many].map((res) => [res.status, res.body.code]);
  }

  it('BP-OFFLINE-JOURNEY-ADMISSION-001 BP-OFFLINE-INTENT-001 FR-029 NOT_PROVEN (signed-profile refusal facet only, with disposable test keys; the apps/portal queue and service-worker purge half is not asserted here): an offline write the signed profile does not list is refused before the handler runs; the listed read is served', async () => {
    // The offline intake routes are operations of the deployed catalogue.
    expect(OFFLINE_IDS).toEqual([SUBMIT, BATCH, STATUS]);
    state.manifests = [signedProfile([STATUS])];

    const writes = await attempt(withKeys);
    const read = await request(withKeys.getHttpServer()).get(
      `/api/v1/sync/intents/${INTENT}/status`,
    );

    expect({ writes, read: read.status, calls }).toEqual({
      writes: [
        [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
        [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
      ],
      read: 200,
      calls: { submit: 0, batch: 0, status: 1 },
    });
  });

  it('BP-OFFLINE-JOURNEY-ADMISSION-001 BP-OFFLINE-SEND-001 FR-029 NOT_PROVEN (signed-profile refusal facet only, with disposable test keys; the apps/portal queue and service-worker purge half is not asserted here): a listing the trusted signature does not cover enables no offline write, and only the signed listing does', async () => {
    const results: unknown[] = [];
    // Production today: no owner key is installed, so even a signed listing
    // of every offline route is refused.
    state.manifests = [signedProfile([SUBMIT, BATCH, STATUS])];
    results.push(await attempt(withoutKeys));
    // Signed by a key the installed policy does not trust.
    state.manifests = [
      signedProfile([SUBMIT, BATCH], testSigner('untrusted-signer')),
    ];
    results.push(await attempt(withKeys));
    // The stored column widened without re-signing the profile.
    state.manifests = [
      signedProfile([STATUS], owner, {
        enabled_operations: [STATUS, SUBMIT, BATCH],
      }),
    ];
    results.push(await attempt(withKeys));
    // Signed for another build: the per-record operation allowlist
    // (SYNC_OFFLINE_RELEASE_PROFILE) ships in the artifact this signature
    // binds, so a profile signed for a different artifact enables nothing.
    state.manifests = [
      signedProfile(
        [SUBMIT, BATCH],
        owner,
        {},
        sha256Digest('another-build-with-another-allowlist'),
      ),
    ];
    results.push(await attempt(withKeys));
    const refusedCalls = { ...calls };
    // Positive control: the trusted signed listing of exactly these routes.
    state.manifests = [signedProfile([SUBMIT, BATCH])];
    const listed = await attempt(withKeys);

    const refused = [
      [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
      [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
    ];
    expect({ results, refusedCalls, listed, calls }).toEqual({
      results: [refused, refused, refused, refused],
      refusedCalls: { submit: 0, batch: 0, status: 0 },
      listed: [
        [201, undefined],
        [201, undefined],
      ],
      calls: { submit: 1, batch: 1, status: 0 },
    });
  });
});
