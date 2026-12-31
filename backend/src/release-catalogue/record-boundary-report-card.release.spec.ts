/**
 * Feature 31 report-card issue routes (pending registration): each cites its
 * own pending id and is refused by the real admission guards of a restricted
 * runtime before any handler runs; in test it reaches its own guard.
 */
import { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { StoredSchoolCapabilityGuard } from '../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { PrismaService } from '../prisma/prisma.service';
import { RecordBoundariesReportCardIssueReadService } from '../record-boundaries/report-cards/report-card-issue-read.service';
import { RecordBoundariesReportCardIssuesController } from '../record-boundaries/report-cards/report-card-issues.controller';
import { RecordBoundariesReportCardIssuesService } from '../record-boundaries/report-cards/report-card-issues.service';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { ReleaseCatalogueAdmissionService } from './release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from './release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from './release-catalogue.tokens';

jest.setTimeout(120_000);

const base = '/api/v1/report-cards/issues';
const id = randomUUID();
const ROUTES = [
  ['post', base],
  ['post', `${base}/${id}/reissues`],
  ['get', base],
  ['get', `${base}/${id}`],
] as const;

const saved = process.env.NODE_ENV;
let app: INestApplication;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [RecordBoundariesReportCardIssuesController],
    providers: [
      // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      { provide: RecordBoundariesReportCardIssuesService, useValue: {} },
      { provide: RecordBoundariesReportCardIssueReadService, useValue: {} },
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
    .overrideGuard(StoredSchoolCapabilityGuard)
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

describe('report-card issue routes and the release', () => {
  it.each(ROUTES)('%s %s is refused in a production build', async (m, path) => {
    process.env.NODE_ENV = 'production';
    const res = await request(app.getHttpServer())[m](path);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.body.code).toMatch(/^RELEASE/);
  });

  it.each(ROUTES)('%s %s passes the release in test', async (m, path) => {
    process.env.NODE_ENV = 'test';
    const res = await request(app.getHttpServer())[m](path);
    expect(res.status).toBe(403);
    expect(String(res.body.code)).not.toMatch(/^RELEASE/);
  });
});
