/**
 * Feature 93 BPR-1 (PENDING REGISTRATION BP-SAAS-BILLING-READ-001, BM-242): the
 * billing periods read cites its own pending id, is refused by the real
 * admission guards of every restricted runtime, and is served in development
 * and test.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { BillingPeriodReadService } from './billing-period-read.service';
import { PlatformBillingModule } from './platform-billing.module';

jest.setTimeout(120_000);

const BINDING =
  'GET /api/v1/platform/tenants/:tenantId/schools/:schoolId/billing-periods';
const PATH = `/api/v1/platform/tenants/${randomUUID()}/schools/${randomUUID()}/billing-periods`;
const reached = jest.fn().mockResolvedValue({ items: [], next_after: null });

let app: INestApplication;
const saved = process.env.NODE_ENV;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    imports: [PrismaModule, PlatformBillingModule],
    providers: [
      // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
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
    .overrideProvider(PrismaService)
    .useValue({})
    .overrideProvider(BillingPeriodReadService)
    .useValue({ list: reached })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: (_context: ExecutionContext) => true })
    .overrideGuard(PlatformOperatorGrantGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
});
afterAll(async () => {
  process.env.NODE_ENV = saved;
  await app.close();
});
beforeEach(() => reached.mockClear());
afterEach(() => {
  process.env.NODE_ENV = saved;
});

describe('the billing periods read row (PENDING REGISTRATION)', () => {
  it('cites its own pending id', () => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((e) => e.binding === BINDING).map(
        (e) => [e.requirement_id, ...e.acceptance_ids],
      ),
    ).toEqual([['BP-SAAS-BILLING-READ-001', 'BP-SAAS-BILLING-READ-AC-001']]);
  });

  it.each(['production', 'staging'])('is refused in %s', async (marker) => {
    process.env.NODE_ENV = marker;
    const response = await request(app.getHttpServer()).get(PATH);
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect((response.body as { code?: string }).code).toMatch(/^RELEASE/);
    expect(reached).not.toHaveBeenCalled();
  });

  it('reaches its service in test', async () => {
    process.env.NODE_ENV = 'test';
    const response = await request(app.getHttpServer()).get(PATH);
    expect(response.status).toBe(200);
    expect(reached).toHaveBeenCalledTimes(1);
  });
});
