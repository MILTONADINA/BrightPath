/** INV-AUTHZ-160 / P10: production-mode HTTP with real gate, BFF, roles and step-up guards.
 * Only provider validation, durable stores and domain services are doubles.
 */
import {
  Controller,
  Logger,
  Post,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { BffRequestIntakeGuard } from '../auth/bff-request-intake.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { TenantProvisioningService } from '../domain-persistence/tenant-provisioning.service';
import { TenantLifecycleService } from '../domain-persistence/tenant-lifecycle.service';
import { TenantProvisioningStepUpGuard } from '../domain-persistence/tenant-provisioning-step-up.guard';

import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { ReleaseAuthorityControlController } from './release-authority-control.controller';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
} from './release-authority-gate.helper';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import { resolveExecutionBoundary } from './release-authority-execution-boundary.helper';
import { CONTROL_PLANE_V2_ROUTES } from './boot-policy-v2.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { TENANT_PROVISION_OPERATION } from './signed-profile-opens.helper';
import { isControlPlaneExecution } from './control-plane-execution.helper';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import {
  controlPlaneHttpAuthority,
  controlPlaneHttpSession,
  P10_ACTOR,
  P10_BODY,
  P10_CONTROLLERS,
} from './testing/control-plane-http.fixtures';

@Controller('release-authority')
class UnlistedControlController {
  @Post('not-approved')
  unlisted() {
    return { ok: true };
  }
}

const operations = CONTROL_PLANE_V2_ROUTES.map(
  ([method, path]) => `backend:${method} ${path}`,
);

describe('INV-AUTHZ-160 production-mode closed control-plane admission (P10)', () => {
  const env = { ...process.env };
  const authority = controlPlaneHttpAuthority();
  const session = controlPlaneHttpSession();
  const provision = jest.fn(() => Promise.resolve({ state: 'COMMITTED' }));
  let app: INestApplication;
  let signals: jest.SpyInstance;
  let stepUp: jest.SpyInstance;
  let gate: ReleaseAuthorityGate;
  let intake: jest.SpyInstance;
  let completion: jest.SpyInstance;

  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    signals = jest.spyOn(Logger.prototype, 'warn');
    stepUp = jest.spyOn(TenantProvisioningStepUpGuard.prototype, 'canActivate');
    intake = jest.spyOn(session.authenticator, 'authenticate');
    const module = await Test.createTestingModule({
      controllers: P10_CONTROLLERS,
      providers: [
        { provide: PrismaService, useValue: session.db },
        { provide: TenantProvisioningService, useValue: { provision } },
        { provide: TenantLifecycleService, useValue: {} },
        { provide: ReleaseAuthorityControlService, useValue: {} },
        {
          provide: WEB_CEREMONIES_RUNTIME,
          useValue: {
            context: {
              policy: session.policy,
              store: session.store,
              crypto: session.crypto,
            },
            purposeElevation: new PurposeElevationVerifier({
              bindings: { active: () => Promise.resolve([]) },
              elevations: {
                decide: () =>
                  Promise.resolve({ elevated: false, reason: 'NONE' }),
              },
            }),
          },
        },
        { provide: ReleaseAuthorityStore, useValue: authority.store },
        { provide: RELEASE_AUTHORITY_BOOT, useValue: authority.boot },
        ReleaseAuthorityGate,
        { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        {
          provide: APP_GUARD,
          useValue: new BffRequestIntakeGuard(
            session.policy,
            session.authenticator,
          ),
        },
        {
          provide: APP_INTERCEPTOR,
          useClass: ReleaseAuthorityFenceInterceptor,
        },
        SupabaseGuard,
        RolesGuard,
      ],
    }).compile();
    gate = module.get(ReleaseAuthorityGate);
    completion = jest.spyOn(gate, 'completeAdmission');
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    jest.restoreAllMocks();
    process.env = env;
  });
  beforeEach(() => {
    authority.setEnabled([...operations]);
    session.elevation.issue(P10_BODY);
    session.tenants.count.mockResolvedValue(0);
    session.access_grants.rows[0].status = 'ACTIVE';
    Object.assign(session.snapshot, {
      userActive: true,
      revoked: false,
      tenantId: null,
      leafSchoolId: null,
    });
    jest.clearAllMocks();
  });

  it('provisioning with a bound step-up reaches the real handler, not a pre-handler 503', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .set(session.headers)
      .send(P10_BODY);
    console.info(
      `P10 provisioning status=${response.status} step_up_calls=${stepUp.mock.calls.length} domain_calls=${provision.mock.calls.length}`,
    );
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ state: 'COMMITTED' });
    expect(stepUp).toHaveBeenCalledTimes(1);
    expect(provision).toHaveBeenCalledWith(P10_ACTOR, P10_BODY, {
      ...session.elevation.use,
      beyondBaseline: true,
    });
    expect(signals).not.toHaveBeenCalled();
  });

  it('the signed profile lifts only the first-school condition, not the bound step-up', async () => {
    session.tenants.count.mockResolvedValue(1);
    await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .set(session.headers)
      .send(P10_BODY)
      .expect(201);
    expect(provision).toHaveBeenCalledTimes(1);
    expect(session.tenants.count).not.toHaveBeenCalled();
  });

  it('control-plane scope refuses a dead, revoked, tenant-bound or school-bound snapshot', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .set(session.headers)
      .send(P10_BODY)
      .expect(201);
    const context = completion.mock.calls[0][0];
    for (const change of [
      { userActive: false },
      { revoked: true },
      { tenantId: 'other-tenant' },
      { leafSchoolId: 'other-school' },
    ]) {
      Object.assign(session.snapshot, change);
      await expect(
        resolveExecutionBoundary(
          authority.boot.execution,
          context.getHandler(),
          context.switchToHttp().getRequest(),
        ),
      ).rejects.toBeDefined();
      Object.assign(session.snapshot, {
        userActive: true,
        revoked: false,
        tenantId: null,
        leafSchoolId: null,
      });
    }
  });

  it.each(['missing', 'wrong binding', 'consumed'])(
    '%s step-up is refused by the real step-up guard, not the release gate',
    async (state) => {
      const row = session.elevation.session_elevations.rows[0];
      if (state === 'missing')
        session.elevation.session_elevations.rows.splice(0);
      if (state === 'wrong binding')
        row.bound_evidence_digest = 'wrong-operation';
      if (state === 'consumed')
        Object.assign(row, { consumed_at: new Date(), revoked_at: new Date() });
      const response = await request(app.getHttpServer())
        .post('/api/v1/platform/tenants/provision')
        .set(session.headers)
        .send(P10_BODY)
        .expect(403);
      expect(response.body.code).toBe('AUTH.ELEVATION.REQUIRED');
      expect(stepUp).toHaveBeenCalledTimes(1);
      expect(provision).not.toHaveBeenCalled();
      expect(signals).not.toHaveBeenCalled();
    },
  );

  it('a profile omitting provisioning refuses at ingress with the release gate own NOT_ENABLED reason', async () => {
    authority.setEnabled(
      operations.filter((op) => op !== TENANT_PROVISION_OPERATION),
    );
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .set(session.headers)
      .send(P10_BODY)
      .expect(503);
    expect(response.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    console.info(
      `P10 omitted-profile status=${response.status} code=${response.body.code} intake_calls=${intake.mock.calls.length}`,
    );
    expect(signals).toHaveBeenCalledWith(
      'release_authority_denied_total{reason=NOT_ENABLED}',
    );
    expect(intake).not.toHaveBeenCalled();
    expect(stepUp).not.toHaveBeenCalled();
    expect(provision).not.toHaveBeenCalled();
  });

  it('BFF CSRF and live platform-operator checks are not bypassed', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .set({ ...session.headers, 'X-BP-CSRF': 'test-token-1' })
      .send(P10_BODY)
      .expect(403);
    expect(stepUp).not.toHaveBeenCalled();
    session.access_grants.rows[0].status = 'REVOKED';
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .set(session.headers)
      .send(P10_BODY)
      .expect(403);
    expect(response.body.code).toBe('ACCESS.AUTHORITY.DENIED');
    expect(stepUp).toHaveBeenCalledTimes(1);
    expect(provision).not.toHaveBeenCalled();
  });

  it.each(CONTROL_PLANE_V2_ROUTES.slice(0, 5))(
    '%s %s shares the same installed CONTROL_PLANE execution path',
    async (method, path) => {
      const controller = discoverReleaseControllers([
        ReleaseAuthorityControlController,
      ])[0];
      const definition = [
        ...authority.boot.execution!.definitions.entries(),
      ].find(([, entry]) => entry.operation_id === `backend:${method} ${path}`);
      expect(definition).toBeDefined();
      const principal =
        await session.authenticator.authenticate('test-handle-1');
      const intakeRequest = { user: principal, headers: {} };
      // Resolve through the real BFF intake; caller fields cannot stamp a channel.
      const response = await request(app.getHttpServer())
        [method === 'GET' ? 'get' : 'post'](
          path.replace(':intentId', 'invalid!intent'),
        )
        .set(session.headers)
        .send({})
        .expect(400);
      expect(response.body.message).toBeDefined();
      expect(controller.handlers).toContain(definition![0]);
      expect(definition![1]).toMatchObject({
        scope_kind: 'CONTROL_PLANE',
        authentication: 'USER',
      });
      const context = completion.mock.calls[0][0];
      const resolved = await resolveExecutionBoundary(
        authority.boot.execution,
        context.getHandler(),
        context.switchToHttp().getRequest(),
      );
      expect(resolved.identity.scope).toEqual({
        kind: 'CONTROL_PLANE',
        target_key: 'self-hosted:test-instance-1:local-test',
      });
      await expect(
        resolveExecutionBoundary(
          authority.boot.execution,
          definition![0],
          intakeRequest,
        ),
      ).rejects.toBeDefined();
    },
  );

  it('an unlisted RELEASE_CONTROL / CONTROL_PLANE binding stays undeclared', () => {
    const provisionEntry = RELEASE_CATALOGUE_ENTRIES.find(
      (entry) => entry.catalogue_operation_id === 'platform.tenant.provision',
    );
    if (!provisionEntry)
      throw new Error('provisioning catalogue entry missing');
    const registry = buildExecutionRegistry(
      [
        {
          ...provisionEntry,
          catalogue_operation_id: 'test.unlisted',
          binding: 'POST /api/v1/release-authority/not-approved',
        },
      ],
      discoverReleaseControllers([UnlistedControlController]),
      'test-target',
    );
    expect(
      registry.definitions.has(UnlistedControlController.prototype.unlisted),
    ).toBe(false);
  });

  it('sweeps the catalogue without admitting other control, callback, byte or job classes', () => {
    const provisionEntry = RELEASE_CATALOGUE_ENTRIES.find(
      (entry) => entry.catalogue_operation_id === 'platform.tenant.provision',
    );
    if (!provisionEntry)
      throw new Error('provisioning catalogue entry missing');
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(isControlPlaneExecution).map(
        (entry) => `backend:${entry.binding}`,
      ),
    ).toEqual([
      ...operations.slice(0, 4),
      // Amendment 7: mapped v4-only cohort control, not admitted by v2.
      'backend:POST /api/v1/release-authority/cohorts/changes',
      ...operations.slice(4),
    ]);
    const changes: Partial<CatalogueEntry>[] = [
      { operation_class: 'PROVIDER_CALLBACK' },
      { operation_class: 'FILE_BYTE_CONTROL' },
      { operation_class: 'SCHEDULED_JOB' },
      { scope_kind: 'TENANT' },
      { authentication_class: 'USER' },
      { boot_rule: 'MANIFEST_ADMITTED' },
      { deny_only: true },
      { control_plane: undefined },
    ];
    for (const change of changes) {
      expect(isControlPlaneExecution({ ...provisionEntry, ...change })).toBe(
        false,
      );
    }
    const withoutTarget = buildExecutionRegistry(
      RELEASE_CATALOGUE_ENTRIES,
      discoverReleaseControllers(P10_CONTROLLERS),
    );
    expect(
      [...withoutTarget.definitions.values()].some(
        (entry) => entry.scope_kind === 'CONTROL_PLANE',
      ),
    ).toBe(false);
  });

  it('a v1 boot policy never opens v2 control-plane execution', async () => {
    const original = authority.boot.policy_bytes;
    const anchor = authority.boot.anchor_digest;
    authority.boot.policy_bytes = JSON.stringify(authority.v1);
    authority.boot.anchor_digest = sha256Digest(authority.boot.policy_bytes);
    try {
      await request(app.getHttpServer())
        .post('/api/v1/platform/tenants/provision')
        .set(session.headers)
        .send(P10_BODY)
        .expect(503);
      expect(provision).not.toHaveBeenCalled();
    } finally {
      authority.boot.policy_bytes = original;
      authority.boot.anchor_digest = anchor;
    }
    expect(gate).toBeDefined();
  });
});
