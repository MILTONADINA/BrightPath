import { TenantPlatformLifecycleController } from './tenant-platform-lifecycle.controller';
import { Controller, Post, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.runtime';
import { APP_GUARD } from '@nestjs/core';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import { PurposeElevationGuard } from '../auth/web-credentials/purpose-elevation.guard';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { PrismaService } from '../prisma/prisma.service';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { TenantLifecycleService } from './tenant-lifecycle.service';
import { TenantProvisioningStepUpGuard } from './tenant-provisioning-step-up.guard';
import { provisioningElevationFixture } from './tenant-provisioning-elevation.spec-helper';
import {
  consumeProvisioningElevation,
  consumeRecoveryElevation,
  type ProvisioningElevationUse,
} from './tenant-provisioning-elevation.helper';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';

const validated = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: object) => validated.has(req),
}));

jest.mock('./tenant-provisioning-operator.helper', () => ({
  assertProvisioningOperator: jest.fn(async () => undefined),
}));

/** A mapped sibling controller proves delegation does not bypass all lifecycle uses. */
@Controller('platform/elevation-preservation')
class PlatformTenantsController {
  @Post()
  updateTenant() {
    return { state: 'UPDATED' };
  }
}

describe('P2 composed global and provisioning lifecycle step-up HTTP boundary', () => {
  let app: INestApplication;
  let tenantCount: number;
  let bff: boolean;
  let db: PrismaService;
  const elevation = provisioningElevationFixture('operator');
  const body: DomainPersistenceProvisionTenantDto = {
    intent_id: '00000000-0000-4000-8000-0000000000ab',
    country_code: 'KE',
    institution_type: 'secondary',
    institution_name: 'Fixture',
    owner_contact_email: 'owner@fixture.example',
    topology: 'STANDALONE',
    legal_ack: true,
  };
  const provision = jest.fn(
    async (
      _actor: string,
      dto: DomainPersistenceProvisionTenantDto,
      use?: ProvisioningElevationUse,
    ) => {
      if (tenantCount === 0) await consumeProvisioningElevation(db, use, dto);
      else await consumeRecoveryElevation(db, use, dto);
      return { state: 'COMMITTED' };
    },
  );
  const grant = (purpose: string) => {
    elevation.issue(body);
    elevation.session_elevations.rows[0].purpose = purpose;
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        TenantPlatformLifecycleController,
        PlatformTenantsController,
      ],
      providers: [
        { provide: APP_GUARD, useClass: PurposeElevationGuard },
        TenantProvisioningStepUpGuard,
        { provide: TenantProvisioningService, useValue: { provision } },
        { provide: TenantLifecycleService, useValue: {} },
        {
          provide: PrismaService,
          useValue: {
            bff_sessions: elevation.bff_sessions,
            mfa_factor_bindings: elevation.mfa_factor_bindings,
            session_elevations: elevation.session_elevations,
            control_plane_audit_facts: {
              create: () => Promise.resolve({ id: 'audit' }),
            },
            $executeRaw: () => Promise.resolve(1),
            $transaction: (run: (tx: PrismaService) => Promise<void>) =>
              run(db),
            tenants: { count: () => Promise.resolve(tenantCount) },
          },
        },
        {
          provide: WEB_CEREMONIES_RUNTIME,
          inject: [PrismaService],
          useFactory: (prisma: PrismaService) => ({
            purposeElevation: new PurposeElevationVerifier({
              bindings: new MfaBindingStore(prisma),
              elevations: new SessionElevationStore(prisma),
              platformOperator: async () => true,
            }),
            context: {
              policy: { sessionHandle: () => 'opaque-handle' },
              store: {
                load: async () => ({
                  binding: {
                    userId: 'operator',
                    tenantId: null,
                    sessionId: elevation.use.sessionId,
                    generation: 1,
                  },
                }),
              },
              crypto: { digestHandle: () => 'handle-digest' },
            },
          }),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    db = module.get(PrismaService);
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.user = {
        sub: 'operator',
        userId: 'operator',
        role: 'platform_operator',
      };
      if (bff) validated.add(req);
      next();
    });
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    elevation.session_elevations.rows.length = 0;
    tenantCount = 0;
    bff = true;
    provision.mockClear();
  });

  it('P2 provisioning without lifecycle step-up is refused before the handler', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(response.status).toBe(403);
    expect(provision).not.toHaveBeenCalled();
  });
  it('P2 provisioning with the wrong purpose is refused before the handler', async () => {
    grant('PLATFORM_RELEASE_CONTROL');
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(response.status).toBe(403);
    expect(provision).not.toHaveBeenCalled();
  });
  it('P2 provisioning with its fresh lifecycle purpose invokes the handler', async () => {
    grant('PLATFORM_TENANT_LIFECYCLE');
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(response.status).toBe(201);
    expect(provision).toHaveBeenCalledTimes(1);
  });
  it('P2 a bound provisioning proof cannot satisfy another lifecycle controller', async () => {
    grant('PLATFORM_TENANT_LIFECYCLE');
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/elevation-preservation')
      .send(body);
    expect(response.status).toBe(403);
    expect(provision).not.toHaveBeenCalled();
  });
  it('P2 the general verifier still admits an unbound lifecycle proof on its own route', async () => {
    grant('PLATFORM_TENANT_LIFECYCLE');
    Object.assign(elevation.session_elevations.rows[0], {
      bound_idempotency_key: null,
      bound_evidence_digest: null,
    });
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/elevation-preservation')
      .send(body);
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ state: 'UPDATED' });
    expect(provision).not.toHaveBeenCalled();
  });
  it('P2 a bearer principal cannot substitute a purpose-free proof', async () => {
    grant('PLATFORM_TENANT_LIFECYCLE');
    bff = false;
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(response.status).toBe(403);
    expect(provision).not.toHaveBeenCalled();
  });
  it('B1 same-intent post-commit recovery reaches the handler with a fresh matching proof', async () => {
    grant('PLATFORM_TENANT_LIFECYCLE');
    const first = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(first.status).toBe(201);
    const committedProof = { ...elevation.session_elevations.rows[0] };
    tenantCount = 1;
    grant('PLATFORM_TENANT_LIFECYCLE');
    elevation.session_elevations.rows.push(committedProof);
    const retry = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    console.log(
      `VERIFIER_RECOVERY first=${first.status} fresh_same_intent=${retry.status} handler_calls=${provision.mock.calls.length}`,
    );
    expect(retry.status).toBe(201);
    expect(retry.body).toEqual(first.body);
    expect(provision).toHaveBeenCalledTimes(2);
    expect(elevation.session_elevations.rows[0]).toMatchObject({
      consumed_at: expect.any(Date),
      revoked_at: expect.any(Date),
    });
    const replay = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(replay.status).toBe(403);
    expect(provision).toHaveBeenCalledTimes(2);
  });
  it.each([
    ['different input', { institution_name: 'Another School' }],
    ['different owner', { owner_contact_email: 'other@fixture.example' }],
    ['different country', { country_code: 'UG' }],
    ['different institution type', { institution_type: 'primary' }],
    ['different legal acknowledgement', { legal_ack: false }],
    ['different topology', { topology: 'GROUP' as const }],
    ['different intent', { intent_id: '00000000-0000-4000-8000-0000000000ac' }],
  ])(
    'B1 recovery refuses %s even with a freshly matching proof',
    async (_name, change) => {
      grant('PLATFORM_TENANT_LIFECYCLE');
      const first = await request(app.getHttpServer())
        .post('/api/v1/platform/tenants/provision')
        .send(body);
      expect(first.status).toBe(201);
      const committedProof = { ...elevation.session_elevations.rows[0] };
      tenantCount = 1;
      const changed = { ...body, ...change };
      elevation.issue(changed);
      elevation.session_elevations.rows.push(committedProof);
      const retry = await request(app.getHttpServer())
        .post('/api/v1/platform/tenants/provision')
        .send(changed);
      expect(retry.status).toBe(403);
      expect(provision).toHaveBeenCalledTimes(1);
    },
  );
  it.each([
    ['missing proof', null],
    ['wrong purpose', { purpose: 'PLATFORM_RELEASE_CONTROL' }],
    ['expired proof', { expires_at: new Date(0) }],
    ['replayed proof', { consumed_at: new Date(), revoked_at: new Date() }],
  ])('B1 recovery refuses %s', async (_name, change) => {
    grant('PLATFORM_TENANT_LIFECYCLE');
    const first = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(first.status).toBe(201);
    const committedProof = { ...elevation.session_elevations.rows[0] };
    tenantCount = 1;
    if (change === null) elevation.session_elevations.rows.length = 0;
    else {
      elevation.issue(body);
      Object.assign(elevation.session_elevations.rows[0], change);
    }
    elevation.session_elevations.rows.push(committedProof);
    const retry = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(retry.status).toBe(403);
    expect(provision).toHaveBeenCalledTimes(1);
  });
  it('P2 first-school bootstrap closes when a tenant already exists', async () => {
    grant('PLATFORM_TENANT_LIFECYCLE');
    tenantCount = 1;
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(response.status).toBe(403);
    expect(provision).not.toHaveBeenCalled();
  });
  it.each([
    [
      'unbound lifecycle elevation',
      { bound_idempotency_key: null, bound_evidence_digest: null },
    ],
    ['wrong operation', { bound_evidence_digest: `sha256:${'f'.repeat(64)}` }],
    ['wrong intent', { bound_idempotency_key: `sha256:${'e'.repeat(64)}` }],
    ['expired elevation', { expires_at: new Date(0) }],
    ['consumed elevation', { consumed_at: new Date(), revoked_at: new Date() }],
    ['rotated session', { session_generation: 0 }],
    ['replaced factor', { factor_version: 0 }],
  ])('P2 %s is refused before the handler', async (_name, changes) => {
    grant('PLATFORM_TENANT_LIFECYCLE');
    Object.assign(elevation.session_elevations.rows[0], changes);
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(response.status).toBe(403);
    expect(provision).not.toHaveBeenCalled();
  });
  it('P2 a successful provisioning spends once and refuses replay', async () => {
    grant('PLATFORM_TENANT_LIFECYCLE');
    const first = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(first.status).toBe(201);
    expect(elevation.session_elevations.rows[0]).toMatchObject({
      consumed_at: expect.any(Date),
      revoked_at: expect.any(Date),
    });
    const replay = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .send(body);
    expect(replay.status).toBe(403);
    expect(provision).toHaveBeenCalledTimes(1);
  });
});

describe('TenantPlatformLifecycleController', () => {
  const provisioning = {
    provision: jest.fn().mockResolvedValue({ id: 't' }),
    status: jest.fn().mockResolvedValue({ state: 'done' }),
  };
  const lifecycle = {
    archive: jest.fn().mockResolvedValue({ state: 'archived' }),
    restore: jest.fn().mockResolvedValue({ state: 'active' }),
  };
  const controller = new TenantPlatformLifecycleController(
    provisioning as never,
    lifecycle as never,
  );
  const req = {
    user: { sub: 'actor-1', tenant_id: 'tenant-1' },
    authorizedRoleRows: [],
  };

  it('forwards provision, status, archive and restore with the operator id', async () => {
    await controller.provision(
      req as never,
      { intent_id: 'idem-test-1' } as never,
    );
    await controller.status({ intentId: 'idem-test-1' } as never);
    await controller.archive(req as never, 'tenant-2', {
      intent_id: 'idem-test-2',
    } as never);
    await controller.restore(req as never, 'tenant-2', {
      intent_id: 'idem-test-3',
    } as never);
    expect(provisioning.provision).toHaveBeenCalledWith(
      'actor-1',
      {
        intent_id: 'idem-test-1',
      },
      undefined,
    );
    expect(provisioning.status).toHaveBeenCalledWith(
      expect.objectContaining({ catalogueClasses: ['PROVISIONING'] }),
      'idem-test-1',
    );
    expect(lifecycle.archive).toHaveBeenCalledWith('actor-1', 'tenant-2', {
      intent_id: 'idem-test-2',
    });
    expect(lifecycle.restore).toHaveBeenCalledWith('actor-1', 'tenant-2', {
      intent_id: 'idem-test-3',
    });
  });
});
