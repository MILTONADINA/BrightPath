/**
 * Feature 33 FR-017 (PENDING REGISTRATION BP-FACILITY-WORKTYPE-DRAFT-001): the
 * three draft routes cite their own pending id, are refused by the real
 * admission guards of every restricted runtime, and are served in development
 * and test.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue.tokens';
import { PrismaService } from '../../prisma/prisma.service';
import { SecurityWorkOrderTypeDraftsController } from '../../security-ops/security-work-order-type-drafts.controller';
import { SecurityWorkOrderTypeDraftsService } from '../../security-ops/security-work-order-type-drafts.service';
import { SecurityActorService } from '../../security-ops/security-actor.service';
import { ELEVATION_ROW } from '../../security-ops/security-step-up.spec-helper';
import { SecurityOperationsCapabilityGuard } from '../../security-ops/security-operations-capability.guard';
import { FACILITY_TYPE_DRAFT_CATALOGUE_ENTRIES as ROWS } from './facility-work-order-type-drafts.entries';

jest.setTimeout(120_000);

const reached = jest.fn().mockResolvedValue({});
const DRAFTS = '/api/v1/security-ops/work-order-types/drafts';
const ROUTES = [
  ['post', DRAFTS, {}],
  ['get', DRAFTS, undefined],
  ['post', `${DRAFTS}/${randomUUID()}/publish`, {}],
] as const;

const RESTRICTED = [
  ['a production build', { NODE_ENV: 'production' }],
  ['a hosted runtime', { NODE_ENV: 'test', VERCEL_ENV: 'production' }],
  ['an unknown marker', { NODE_ENV: 'staging' }],
  ['no marker', { NODE_ENV: undefined }],
] as const;

let app: INestApplication;
const saved = {
  NODE_ENV: process.env.NODE_ENV,
  VERCEL: process.env.VERCEL,
  VERCEL_ENV: process.env.VERCEL_ENV,
};

function runtime(env: Partial<Record<keyof typeof saved, string>>): void {
  for (const key of Object.keys(saved) as (keyof typeof saved)[]) {
    const value = env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [SecurityWorkOrderTypeDraftsController],
    providers: [
      // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      {
        provide: SecurityWorkOrderTypeDraftsService,
        useValue: { draft: reached, list: reached, publish: reached },
      },
      {
        provide: SecurityActorService,
        useValue: {
          resolve: jest.fn().mockResolvedValue({ tenantId: 't', userId: 'u' }),
        },
      },
      {
        provide: PrismaService,
        useValue: {
          // The publication's fresh step-up (b0101).
          $queryRaw: () => Promise.resolve([ELEVATION_ROW()]),
          session_reauth_proofs: {
            findFirst: () =>
              Promise.resolve({
                authenticated_at: new Date(),
                method: 'password',
              }),
          },
        },
      },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      {
        provide: RELEASE_AUTHORITY_BOOT,
        useValue: uninstalledBootSource({ NODE_ENV: 'production' }),
      },
      {
        provide: ReleaseAuthorityStore,
        useValue: {
          snapshot: jest.fn(),
          generation: jest.fn(),
          cohortAssignments: jest.fn(),
        },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: () => Promise.resolve(false),
          isDisabledFresh: () => Promise.resolve(false),
        },
      },
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: {
          admittedOperationIds: () => Promise.resolve(new Set<string>()),
        },
      },
      ReleaseCatalogueGateService,
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: randomUUID(),
          tenant_id: randomUUID(),
          sessionId: 'session',
        };
        return true;
      },
    })
    .overrideGuard(SecurityOperationsCapabilityGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
});
afterAll(async () => {
  runtime(saved);
  await app.close();
});
beforeEach(() => reached.mockClear());
afterEach(() => runtime(saved));

describe('the work-order type draft rows (PENDING REGISTRATION)', () => {
  it('cite their own pending id, never a borrowed one', () => {
    expect(ROWS).toHaveLength(ROUTES.length);
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
        ROWS.some(
          (row) => row.catalogue_operation_id === entry.catalogue_operation_id,
        ),
      ).map((entry) => [entry.requirement_id, ...entry.acceptance_ids]),
    ).toEqual(
      ROWS.map(() => [
        'BP-FACILITY-WORKTYPE-DRAFT-001',
        'BP-FACILITY-WORKTYPE-DRAFT-AC-001',
      ]),
    );
  });

  it('is copied into the registry unchanged', () => {
    for (const row of ROWS) {
      expect(RELEASE_CATALOGUE_ENTRIES).toContainEqual(row);
    }
  });

  describe.each(RESTRICTED)('in %s', (_name, env) => {
    it.each(ROUTES)('%s %s is refused', async (method, path, body) => {
      runtime(env);
      const response = await request(app.getHttpServer())
        [method](path)
        .send(body);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect((response.body as { code?: string }).code).toMatch(/^RELEASE/);
      expect(reached).not.toHaveBeenCalled();
    });
  });

  describe.each(['test', 'development'])('outside, in %s', (marker) => {
    it.each(ROUTES)('%s %s reaches its service', async (method, path, body) => {
      runtime({ NODE_ENV: marker });
      const response = await request(app.getHttpServer())
        [method](path)
        .set('Idempotency-Key', randomUUID())
        .send(body);
      expect(response.status).toBeLessThan(300);
      expect(reached).toHaveBeenCalledTimes(1);
    });
  });
});
