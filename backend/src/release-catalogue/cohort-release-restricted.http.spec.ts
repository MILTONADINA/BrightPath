import { Reflector } from '@nestjs/core';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ControlPlanePrerequisiteAdmission } from '../release-authority/control-plane-prerequisite-admission.helper';
import { RELEASE_AUTHORITY_BOOT } from '../release-authority/release-authority-gate.helper';
import * as runtimeAdmission from '../release-authority/release-control-runtime-admission.helper';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import type { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { ReleaseCatalogueGateService } from './release-catalogue-gate.service';
import type { ReleaseCatalogueAdmissionService } from './release-catalogue-admission.service';
import { discoverReleaseControllers } from './adr007-release-inventory.helper';
import { buildExecutionRegistry } from '../release-authority/release-authority-execution-registry.helper';
import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_V2_OPERATIONS,
} from '../release-authority/boot-policy-v2.helper';
import { COHORT_CHANGE_OPERATION } from '../release-authority/boot-policy-v4.helper';
/** Amendment 7 transport through real control authentication and D-CP-8 effect. */
import { ValidationPipe, type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import type { Prisma } from '@prisma/client';
import {
  controlPlaneHttpSession,
  P10_ACTOR,
} from '../release-authority/testing/control-plane-http.fixtures';
import {
  ctx,
  doc,
  membership,
  fakeTx,
} from '../release-authority/testing/cohort-route.spec-helper';
import {
  BOOT_POLICY_V4_SCHEMA,
  CONTROL_PLANE_V4_OPERATIONS,
  COHORT_CHANGE_ROUTE_ID,
} from '../release-authority/boot-policy-v4.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_OPERATIONS,
} from '../release-authority/boot-policy-v3.helper';
import { scheduledObservation } from '../release-authority/testing/scheduled-admission.spec-helper';
import { verifyInstalledBootPolicy } from '../release-authority/installed-boot-policy.helper';
import { sha256Digest } from '../release-authority/release-authority-canonical.helper';
import { cohortChangeIdempotencyKey } from '../release-authority/release-authority-control-document.helper';
import { ReleaseAuthorityCohortController } from '../release-authority/release-authority-cohort.controller';
import { ReleaseAuthorityControlController } from '../release-authority/release-authority-control.controller';
import { ReleaseAuthorityControlService } from '../release-authority/release-authority-control.service';
import { ReleaseAuthorityControlStore } from '../release-authority/release-authority-control-store.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { deploymentTargetKey } from '../release-authority/release-authority.types';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

async function fixture(version = 4) {
  const session = controlPlaneHttpSession();
  const db = fakeTx();
  const members = membership('10000000-0000-4000-8000-00000000000a');
  const document = doc(members);
  const intent = cohortChangeIdempotencyKey(
    deploymentTargetKey(ctx.target),
    'pilot',
    1,
    sha256Digest(document),
  );
  const policy = {
    ...ctx.policy,
    schema:
      version === 4
        ? BOOT_POLICY_V4_SCHEMA
        : version === 3
          ? BOOT_POLICY_V3_SCHEMA
          : BOOT_POLICY_V2_SCHEMA,
    runtime: {
      profile_contract_digest: sha256Digest('profile'),
      bootstrap_baseline_digest: sha256Digest('baseline'),
      bootstrap_contract_digest: sha256Digest('contract'),
    },
    control_plane_operations:
      version === 4
        ? CONTROL_PLANE_V4_OPERATIONS
        : version === 3
          ? CONTROL_PLANE_V3_OPERATIONS
          : CONTROL_PLANE_V2_OPERATIONS,
  };
  const bytes = JSON.stringify(policy);
  const observation = scheduledObservation();
  const observed = {
    ...observation,
    catalogue_ids: new Set([
      ...observation.catalogue_ids,
      COHORT_CHANGE_ROUTE_ID,
    ]),
  };
  const verified = verifyInstalledBootPolicy(
    bytes,
    sha256Digest(bytes),
    observed,
  );
  expect(verified).toMatchObject({ ok: true });
  let owner = true;
  let elevated = true;
  let lookup = false;
  const consume = jest.fn(async () => elevated);
  const prisma = asPrisma({
    $transaction: async (
      body: (tx: Prisma.TransactionClient) => Promise<unknown>,
    ) => body(db.tx),
    release_authority_audit: db.tx.release_authority_audit,
    release_authority_cohort_revisions:
      db.tx.release_authority_cohort_revisions,
  });
  jest
    .spyOn(db.tx.release_authority_audit, 'findUnique')
    .mockResolvedValue(null);
  jest
    .spyOn(db.tx.release_authority_cohort_revisions, 'findFirst')
    .mockImplementation(async ({ where }) => {
      if (where?.idempotency_key) {
        return (
          db.db.revisions.find((row) =>
            Object.entries(where).every(
              ([column, value]) => row[column] === value,
            ),
          ) ?? null
        );
      }
      return db.db.revisions[0] ?? null;
    });
  const service = new ReleaseAuthorityControlService(
    { admitArtifact: jest.fn(), admitProfile: jest.fn() },
    new ReleaseAuthorityStore(prisma),
    {
      session: async () => ({
        principal: P10_ACTOR,
        owner,
        platform_operator: owner,
        mfa_stepped_up: elevated,
        channel: 'BFF',
        csrf_verified: true,
        rate_limit_allowed: true,
        idempotency_key: intent,
        evidence_digest: lookup ? sha256Digest(intent) : sha256Digest(document),
      }),
      context: async () =>
        verified.ok ? { ...ctx, policy: verified.policy } : null,
      consume,
    },
    new ReleaseAuthorityControlStore(prisma),
  );
  const registry = buildExecutionRegistry(
    RELEASE_CATALOGUE_ENTRIES,
    discoverReleaseControllers([ReleaseAuthorityCohortController]),
    deploymentTargetKey(ctx.target),
  );
  const definition = registry.definitions.get(
    ReleaseAuthorityCohortController.prototype.changeCohort,
  );
  if (!definition)
    throw new Error(
      'UNMAPPED_ROUTE POST /api/v1/release-authority/cohorts/changes',
    );
  expect(definition.scope_kind).toBe('CONTROL_PLANE');
  const store = new ReleaseAuthorityStore(prisma);
  jest.spyOn(store, 'snapshot').mockImplementation(async () => ({
    target_key: deploymentTargetKey(ctx.target),
    generation: db.db.fence.generation,
    now: ctx.now,
    manifests: [],
  }));
  const boot = {
    policy_bytes: bytes,
    anchor_digest: sha256Digest(bytes),
    observation: observed,
    catalogue: { digest: ctx.catalogue_digest, ids: observed.catalogue_ids },
    target: ctx.target,
    artifact_manifest_digest: sha256Digest('artifact'),
    execution: registry,
  };
  const module = await Test.createTestingModule({
    controllers: [
      ReleaseAuthorityCohortController,
      ReleaseAuthorityControlController,
    ],
    providers: [
      { provide: ReleaseAuthorityControlService, useValue: service },
      { provide: PrismaService, useValue: prisma },
      { provide: ReleaseAuthorityStore, useValue: store },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      ControlPlanePrerequisiteAdmission,
      ReleaseAuthorityGate,
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: async (context: ExecutionContext) => {
        const req = context
          .switchToHttp()
          .getRequest<AuthenticatedRequest & { method: string }>();
        req.user = await session.authenticator.authenticate('test-handle-1');
        if (!owner) {
          req.user.tenant_id = '10000000-0000-4000-8000-00000000000a';
          req.user.role = 'principal';
        }
        lookup = req.method === 'GET';
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const reflector = new Reflector();
  const gate = new ReleaseCatalogueGateService(RELEASE_CATALOGUE_ENTRIES, {
    admittedOperationIds: async () => new Set<string>(),
  } as ReleaseCatalogueAdmissionService);
  app.useGlobalGuards(
    new ReleaseOperationGuard(
      reflector,
      {
        isDisabled: async () => false,
        isDisabledFresh: async () => false,
      } as ReleaseDisableStateService,
      gate,
    ),
    new ReleaseAdmissionGuard(
      reflector,
      undefined,
      undefined,
      module.get(ReleaseAuthorityGate),
    ),
  );
  await app.init();
  return {
    app,
    db,
    consume,
    body: {
      actor_ref: P10_ACTOR,
      document,
      membership: members,
      intent_id: intent,
    },
    setOwner: (value: boolean) => {
      owner = value;
    },
    setElevated: (value: boolean) => {
      elevated = value;
    },
  };
}

const path = '/api/v1/release-authority/cohorts/changes';
const savedEnvironment = process.env.NODE_ENV;
beforeAll(() => {
  process.env.NODE_ENV = 'production';
  // The owner's external acceptance ceremony is not performed by this unit fixture.
  // Policy verification, catalogue lookup, admission and signed effects stay real.
  jest
    .spyOn(runtimeAdmission, 'releaseControlRuntimeRefusal')
    .mockReturnValue(null);
});
afterAll(() => {
  jest.restoreAllMocks();
  if (savedEnvironment === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = savedEnvironment;
});

it('release-restricted v4 owner commits with the catalogued PLATFORM_RELEASE_CONTROL binding', async () => {
  const f = await fixture();
  const entry = RELEASE_CATALOGUE_ENTRIES.find(
    (row) => row.binding === `POST ${path}`,
  );
  expect(entry?.control_plane?.bindings).toEqual([
    {
      operation: COHORT_CHANGE_OPERATION,
      purpose: 'PLATFORM_RELEASE_CONTROL',
      extra_authority: 'LIVE_RELEASE_OWNER',
    },
  ]);
  try {
    const out = await request(f.app.getHttpServer())
      .post(path)
      .send(f.body)
      .expect(201);
    expect(out.body).toMatchObject({
      outcome: 'COMMITTED',
      revision: 1,
      generation: 6,
    });
    expect(f.db.db.written).toHaveLength(1);
    expect(f.consume).toHaveBeenCalledWith(
      expect.any(String),
      {
        idempotency_key: f.body.intent_id,
        evidence_digest: sha256Digest(f.body.document),
      },
      f.db.tx,
    );
  } finally {
    await f.app.close();
  }
});

it.each(['v2', 'v3', 'school principal', 'missing elevation'])(
  'release-restricted runtime refuses %s before any effect',
  async (kind) => {
    const f = await fixture(kind === 'v2' ? 2 : kind === 'v3' ? 3 : 4);
    try {
      if (kind === 'school principal') f.setOwner(false);
      if (kind === 'missing elevation') f.setElevated(false);
      await request(f.app.getHttpServer())
        .post(path)
        .send(f.body)
        .expect(kind === 'v2' || kind === 'v3' ? 503 : 403);
      expect(f.db.db.written).toEqual([]);
      expect(f.db.db.revisions).toEqual([]);
      expect(f.db.db.fence.generation).toBe(5n);
      expect(f.consume).not.toHaveBeenCalled();
    } finally {
      await f.app.close();
    }
  },
);
