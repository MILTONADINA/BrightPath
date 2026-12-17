/** SEC-127: exercise the real gate and installed registry, not a scope double. */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import request from 'supertest';
import type { Request, Response, NextFunction } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ElevationProofCeremony } from '../auth/web-ceremonies/elevation-proof.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { provisioningElevationFixture } from '../domain-persistence/tenant-provisioning-elevation.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import {
  buildRequestAuthorizationSnapshot,
  type RequestAuthorizationSnapshot,
} from '../auth/request-authorization-snapshot.helper';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import {
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { decideMfaPolicy } from '../auth/mfa-policy.guard';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { BffMfaChallengeController } from '../auth/web-ceremonies/bff-mfa-challenge.controller';
import { WebSessionMfaCeremonyController } from '../auth/web-ceremonies/mfa-ceremony.controller';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  selectionAssignment,
  selectionBaseline,
  selectionProfileBody,
  selectionRow,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
import {
  TEST_TARGET,
  TEST_CATALOGUE_DIGEST,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (input: object) => mockValidatedBff.has(input),
}));
const mockValidatedBff = new WeakSet<object>();
const TENANT = '10000000-0000-4000-8000-00000000000a';
const SCHOOL = '10000000-0000-4000-8000-00000000000b';
let administrator: RequestAuthorizationSnapshot;
const savedVercel = process.env.VERCEL;
afterAll(() => {
  if (savedVercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = savedVercel;
});
beforeAll(async () => {
  const grants = grantStoreFake();
  seedGrant(grants, {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    principal_id: 'test-school-administrator',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    role: 'school_administrator',
    scope_kind: 'SCHOOL',
  });
  const prisma = {
    ...requestSnapshotReads({ tenantId: TENANT, roles: [] }),
    access_grants: grants.access_grants,
    access_grant_revocations: grants.access_grant_revocations,
  };
  administrator = await buildRequestAuthorizationSnapshot(asPrisma(prisma), {
    subjectId: 'test-school-administrator',
    sessionId: 'session-1',
  });
  process.env.VERCEL = '1';
});
const scope = {
  kind: 'SCHOOL',
  tenant_id: TENANT,
  leaf_school_id: SCHOOL,
} as const;
const owner = testSigner('test-owner-1');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const policyDigest = sha256Digest(policyBytes);
const artifact = sha256Digest('sec127-test-artifact');
const target = deploymentTargetKey(TEST_TARGET);
const routes = [
  [
    ElevationCeremonyController,
    ElevationCeremonyController.prototype.elevate,
    'auth.bff.web_session_elevate',
    'POST /api/v1/auth/web-session/elevate',
  ],
  [
    BffMfaChallengeController,
    BffMfaChallengeController.prototype.challenge,
    'auth.bff.web_session_mfa_challenge',
    'POST /api/v1/auth/web-session/mfa/challenge',
  ],
  [
    WebSessionMfaCeremonyController,
    WebSessionMfaCeremonyController.prototype.verify,
    'auth.bff.web_session_mfa_verify',
    'POST /api/v1/auth/web-session/mfa/verify',
  ],
  [
    BffMfaChallengeController,
    BffMfaChallengeController.prototype.factors,
    'auth.bff.web_session_mfa_factors',
    'GET /api/v1/auth/web-session/mfa/factors',
  ],
  [
    WebSessionMfaCeremonyController,
    WebSessionMfaCeremonyController.prototype.enroll,
    'auth.bff.web_session_mfa_enroll',
    'POST /api/v1/auth/web-session/mfa/enroll',
  ],
  [
    WebSessionMfaCeremonyController,
    WebSessionMfaCeremonyController.prototype.replace,
    'auth.bff.web_session_mfa_replace',
    'POST /api/v1/auth/web-session/mfa/replace',
  ],
  [
    BffWebSessionController,
    BffWebSessionController.prototype.status,
    'auth.bff.web_session_status',
    'GET /api/v1/auth/web-session/status',
  ],
] as const;
const fiveMfaOperations = [
  'backend:GET /api/v1/auth/web-session/mfa/factors',
  'backend:POST /api/v1/auth/web-session/mfa/enroll',
  'backend:POST /api/v1/auth/web-session/mfa/replace',
  'backend:POST /api/v1/auth/web-session/mfa/challenge',
  'backend:POST /api/v1/auth/web-session/mfa/verify',
];

function gate(entries: readonly CatalogueEntry[], omitted?: string) {
  const enabled = [
    ...fiveMfaOperations,
    `backend:${routes[0][3]}`,
    `backend:${routes[6][3]}`,
  ].filter((id) => id !== omitted);
  const body = selectionProfileBody(artifact, {
    profile_manifest_id: 'FIRST_SCHOOL_PORTAL_V1',
    scope,
    cohort: TEST_SELECTION_COHORT,
    enabled_operations: enabled,
    dependencies: {},
    credential_channels: Object.fromEntries(
      enabled.map((id) => [id, ['BFF_SESSION']]),
    ),
  });
  const store = {
    snapshot: async () => ({
      target_key: target,
      generation: 1n,
      manifests: [
        selectionBaseline(artifact, policyDigest, owner),
        selectionRow(body, 'STAGED', policyDigest, owner),
      ],
      now: new Date('2026-06-02T00:00:00Z'),
    }),
    generation: async () => 1n,
    cohortAssignments: async () => [selectionAssignment(scope)],
  };
  return new ReleaseAuthorityGate(store as ReleaseAuthorityStore, {
    policy_bytes: policyBytes,
    anchor_digest: policyDigest,
    observation: testObservation(),
    catalogue: {
      digest: TEST_CATALOGUE_DIGEST,
      ids: new Set([
        ...body.enabled_operations,
        ...routes.map((r) => `backend:${r[3]}`),
      ]),
    },
    target: TEST_TARGET,
    artifact_manifest_digest: artifact,
    execution: buildExecutionRegistry(
      entries,
      discoverReleaseControllers([
        ElevationCeremonyController,
        BffMfaChallengeController,
        WebSessionMfaCeremonyController,
        BffWebSessionController,
      ]),
      target,
    ),
  });
}

function context(
  controller: (typeof routes)[number][0],
  handler: (typeof routes)[number][1],
  binding: string,
  snapshot: RequestAuthorizationSnapshot = administrator,
) {
  const [method, path] = binding.split(' ');
  const req = {
    method,
    route: { path },
    headers: {},
    user: { sub: 'test-school-administrator' },
  };
  attachSnapshot(req, snapshot);
  mockValidatedBff.add(req);
  return new ExecutionContextHost([req], controller, handler);
}

describe('SEC-127 SCHOOL profile admission', () => {
  it('INV-SEC-268 production HTTP admits SCHOOL ceremonies, refuses platform purposes and profile omission', async () => {
    const persistence = provisioningElevationFixture(administrator.subjectId);
    const prisma = asPrisma({
      ...persistence,
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(persistence),
    });
    const elevations = new SessionElevationStore(prisma);
    const runtime = {
      context: {
        policy: { sessionHandle: () => 'handle-1' },
        store: {
          load: async () => ({
            binding: {
              userId: administrator.subjectId,
              tenantId: TENANT,
              sessionId: 'session-1',
              generation: 1,
            },
          }),
        },
        crypto: { digestHandle: () => 'digest-1' },
      },
      elevation: new ElevationProofCeremony({
        bindings: {
          active: async () => [
            {
              id: '00000000-0000-4000-8000-000000000006',
              providerFactorId: 'factor',
              factorVersion: 1,
            },
          ],
          recordStep: async () => true,
        } as never,
        budget: {
          reserve: async () => 'reservation-1',
          release: async () => undefined,
          fail: async () => undefined,
        } as never,
        provider: {
          verifyPassword: async () => true,
          verifyTotp: async () => true,
        } as never,
        signals: { emit: () => undefined },
        elevations,
        platformOperator: async () => false,
      }),
    };
    const module = await Test.createTestingModule({
      controllers: [ElevationCeremonyController],
      providers: [{ provide: WEB_CEREMONIES_RUNTIME, useValue: runtime }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    let admission = gate(RELEASE_CATALOGUE_ENTRIES);
    let snapshot = administrator;
    app.use((req: Request, _res: Response, next: NextFunction) => {
      Object.assign(req, {
        user: {
          sub: administrator.subjectId,
          userId: administrator.subjectId,
          tenant_id: snapshot.tenantId,
          role: 'authenticated',
        },
      });
      attachSnapshot(req, snapshot);
      mockValidatedBff.add(req);
      next();
    });
    app.useGlobalGuards({
      canActivate: async (ctx) => {
        const ingress = new ReleaseAdmissionGuard(
          new Reflector(),
          undefined,
          undefined,
          admission,
        );
        await ingress.canActivate(ctx);
        await admission.completeAdmission(ctx);
        return true;
      },
    });
    await app.init();
    const body = {
      password: 'test-password-1',
      factor_ref: '00000000-0000-4000-8000-000000000006',
      code: '000000',
    };
    try {
      for (const purpose of [
        'FACTOR_CHANGE',
        'ROLE_GRANT',
        'TENANT_LIFECYCLE',
      ]) {
        const response = await request(app.getHttpServer())
          .post('/api/v1/auth/web-session/elevate')
          .send({ ...body, purpose })
          .expect(200);
        expect(response.body.purpose).toBe(purpose);
      }
      for (const purpose of [
        'PLATFORM_ROLE_GRANT',
        'PLATFORM_TENANT_LIFECYCLE',
        'PLATFORM_RELEASE_CONTROL',
      ]) {
        await request(app.getHttpServer())
          .post('/api/v1/auth/web-session/elevate')
          .send({
            ...body,
            purpose,
            idempotency_key: sha256Digest('idem-0001'),
            evidence_digest: sha256Digest('evidence-1'),
          })
          .expect(403);
      }
      expect(persistence.session_elevations.rows).toHaveLength(3);
      admission = gate(RELEASE_CATALOGUE_ENTRIES, `backend:${routes[0][3]}`);
      await request(app.getHttpServer())
        .post('/api/v1/auth/web-session/elevate')
        .send({ ...body, purpose: 'FACTOR_CHANGE' })
        .expect(503);
      admission = gate(RELEASE_CATALOGUE_ENTRIES);
      snapshot = { ...administrator, tenantId: null, leafSchoolId: null };
      await request(app.getHttpServer())
        .post('/api/v1/auth/web-session/elevate')
        .send({ ...body, purpose: 'FACTOR_CHANGE' })
        .expect(503);
      expect(persistence.session_elevations.rows).toHaveLength(3);
    } finally {
      await app.close();
    }
  });

  it('live SCHOOL administrator grant requires proof, not a legacy role label', () => {
    expect(administrator.leafSchoolId).toBe(SCHOOL);
    expect(administrator.roleRows).toEqual([]);
    expect(administrator.mfa.grantRequiresMfa).toBe(true);
    expect(decideMfaPolicy(administrator, undefined, undefined)).toBe('deny');
    const proven: RequestAuthorizationSnapshot = {
      ...administrator,
      mfa: {
        ...administrator.mfa,
        sessionProven: true,
        factor: { id: 'test-factor-1', version: 1, verifiedAtMs: 1 },
      },
    };
    expect(decideMfaPolicy(proven, undefined, undefined)).toBe('allow');
  });
  it.each(routes)(
    'current catalogue admits %#',
    async (controller, handler, _id, binding) => {
      const admission = gate(RELEASE_CATALOGUE_ENTRIES);
      const ctx = context(controller, handler, binding);
      await expect(admission.admitRestricted(ctx)).resolves.toBe(true);
      await expect(admission.completeAdmission(ctx)).resolves.toBeUndefined();
    },
  );

  it.each(routes)(
    'school-field candidate admits %#',
    async (controller, handler, id, binding) => {
      // The SCHOOL-scoped candidate retains the same explicit profile boundary.
      const entries = RELEASE_CATALOGUE_ENTRIES.map((entry): CatalogueEntry =>
        entry.catalogue_operation_id === id
          ? {
              ...entry,
              operation_class: 'AUTHENTICATION_BFF',
              scope_kind: 'TENANT_SCHOOL',
              authentication_class: 'USER',
              data_class: 'CREDENTIAL',
            }
          : entry,
      );
      const admission = gate(entries);
      const ctx = context(controller, handler, binding);
      await expect(admission.admitRestricted(ctx)).resolves.toBe(true);
      await expect(admission.completeAdmission(ctx)).resolves.toBeUndefined();
    },
  );

  it.each(routes)(
    'profile omission refuses %#',
    async (controller, handler, _id, binding) => {
      const admission = gate(RELEASE_CATALOGUE_ENTRIES, `backend:${binding}`);
      const ctx = context(controller, handler, binding);
      await expect(admission.admitRestricted(ctx)).rejects.toThrow();
      await expect(admission.completeAdmission(ctx)).rejects.toThrow();
    },
  );

  it.each(routes)(
    'bearer refuses %#',
    async (controller, handler, _id, binding) => {
      const admission = gate(RELEASE_CATALOGUE_ENTRIES);
      const ctx = context(controller, handler, binding);
      mockValidatedBff.delete(ctx.switchToHttp().getRequest<object>());
      await expect(admission.admitRestricted(ctx)).resolves.toBe(true);
      await expect(admission.completeAdmission(ctx)).rejects.toThrow();
    },
  );

  it.each(routes)(
    'caller scope fields cannot replace the durable SCHOOL relationship %#',
    async (controller, handler, _id, binding) => {
      const admission = gate(RELEASE_CATALOGUE_ENTRIES);
      const ctx = context(controller, handler, binding);
      Object.assign(ctx.switchToHttp().getRequest<object>(), {
        headers: {
          'x-tenant-id': 'other-tenant',
          'x-school-id': 'other-school',
        },
        query: { tenant_id: 'other-tenant', school_id: 'other-school' },
        body: { tenant_id: 'other-tenant', school_id: 'other-school' },
        user: {
          sub: 'test-school-administrator',
          tenant_id: 'other-tenant',
          school_id: 'other-school',
        },
      });
      await expect(admission.admitRestricted(ctx)).resolves.toBe(true);
      await expect(admission.completeAdmission(ctx)).resolves.toBeUndefined();
    },
  );

  it.each([
    { leafSchoolId: null },
    { leafSchoolId: 'other-school' },
    { tenantId: 'other-tenant' },
    { userActive: false },
    { tenantActive: false },
    { revoked: true },
  ])(
    'refuses unresolved, foreign or inactive durable relationship %j',
    async (overrides) => {
      const [controller, handler, , binding] = routes[3];
      const admission = gate(RELEASE_CATALOGUE_ENTRIES);
      const ctx = context(controller, handler, binding, {
        ...administrator,
        ...overrides,
      });
      await expect(admission.admitRestricted(ctx)).resolves.toBe(true);
      await expect(admission.completeAdmission(ctx)).rejects.toThrow();
    },
  );
});
