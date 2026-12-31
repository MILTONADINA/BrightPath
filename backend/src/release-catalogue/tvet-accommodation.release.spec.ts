/**
 * Feature 91 FR-023 (pending registration): every accommodation route cites its
 * own pending id, is refused by the real admission guards of a restricted
 * runtime before any handler runs, and reaches its handler in test.
 */
import { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { TvetAccommodationChoicesService } from '../tvet/competency/tvet-accommodation-choices.service';
import { TvetAccommodationGrantGuard } from '../tvet/competency/tvet-accommodation-grant.guard';
import { TvetAccommodationRequestsService } from '../tvet/competency/tvet-accommodation-requests.service';
import { TvetCompetencyAccommodationsService } from '../tvet/competency/tvet-competency-accommodations.service';
import { TvetAccommodationAssignedController } from '../tvet/tvet-accommodation-assigned.controller';
import { TvetAccommodationChoicesController } from '../tvet/tvet-accommodation-choices.controller';
import { TvetAccommodationRequestsController } from '../tvet/tvet-accommodation-requests.controller';
import { TvetCompetencyAccommodationsController } from '../tvet/tvet-competency-accommodations.controller';
import { ReleaseCatalogueAdmissionService } from './release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from './release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from './release-catalogue.tokens';

jest.setTimeout(120_000);

const base = '/api/v1/tvet';
const id = randomUUID();
const ROUTES = [
  ['get', `${base}/accommodations`],
  ['get', `${base}/accommodation-requests`],
  ['get', `${base}/accommodation-requests/${id}`],
  ['post', `${base}/accommodation-requests`],
  ['post', `${base}/accommodation-requests/${id}/approval`],
  ['get', `${base}/accommodation-choices/learners`],
  ['get', `${base}/accommodation-choices/unit-versions`],
  ['get', `${base}/accommodation-assigned`],
] as const;

const saved = process.env.NODE_ENV;
let app: INestApplication;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [
      TvetCompetencyAccommodationsController,
      TvetAccommodationRequestsController,
      TvetAccommodationChoicesController,
      TvetAccommodationAssignedController,
    ],
    providers: [
      // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      { provide: TvetCompetencyAccommodationsService, useValue: {} },
      { provide: TvetAccommodationRequestsService, useValue: {} },
      { provide: TvetAccommodationChoicesService, useValue: {} },
      { provide: PrismaService, useValue: {} },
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
    .useValue({ canActivate: () => true })
    // Past the release, this stand-in answers: 403 means the handler's chain
    // was reached. It is not an admission case.
    .overrideGuard(TvetAccommodationGrantGuard)
    .useValue({ canActivate: () => false })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
});
afterAll(async () => {
  process.env.NODE_ENV = saved;
  await app.close();
});

describe('accommodation routes and the release', () => {
  it.each(ROUTES)('%s %s is refused in a production build', async (m, path) => {
    process.env.NODE_ENV = 'production';
    const res = await request(app.getHttpServer())[m](path);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.body.code).toMatch(/^RELEASE/);
  });

  it.each(ROUTES)('%s %s passes the release in test', async (m, path) => {
    process.env.NODE_ENV = 'test';
    const res = await request(app.getHttpServer())[m](path);
    expect(String(res.body.code)).not.toMatch(/^RELEASE/);
  });
});
