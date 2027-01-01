/**
 * Feature 88 FR-025 (PENDING REGISTRATION BP-UNIVERSITY-COURSE-*, ledger
 * BM-242): the seven course catalogue routes cite their own pending ids, are
 * refused by the real release admission guards of every restricted runtime,
 * and reach their service in development and test. The authentication and
 * grant guards are opened here, so only the release can refuse.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../release-authority/release-authority-store.service';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { UniversityCourseCatalogueReadController } from './university-course-catalogue-read.controller';
import { UniversityCourseCatalogueReadService } from './university-course-catalogue-read.service';
import { UniversityCourseCatalogueController } from './university-course-catalogue.controller';
import { UniversityCourseCatalogueGuard } from './university-course-catalogue.guard';
import { UniversityCourseWriterService } from './university-course-writer.service';

jest.setTimeout(120_000);

const reached = jest.fn().mockResolvedValue({});
const base = '/api/v1/university/course-catalogue';
const id = randomUUID();
/** Bodies each write accepts, so that only the release can refuse. */
const fields = { code: 'CSC101', name: 'Programming', credits: 3 };
const ROUTES = [
  ['university.course.list', 'get', `${base}/courses`, undefined],
  ['university.course.draft_list', 'get', `${base}/drafts`, undefined],
  [
    'university.course.department_list',
    'get',
    `${base}/departments`,
    undefined,
  ],
  [
    'university.course.draft',
    'post',
    `${base}/drafts`,
    { ...fields, intent_id: id, department_id: id },
  ],
  [
    'university.course.draft_edit',
    'put',
    `${base}/drafts/${id}`,
    { ...fields, expected_revision: 1 },
  ],
  [
    'university.course.publish',
    'post',
    `${base}/drafts/${id}/publish`,
    { expected_revision: 1 },
  ],
  [
    'university.course.draft_discard',
    'post',
    `${base}/drafts/${id}/discard`,
    {},
  ],
  ['university.course.retire', 'post', `${base}/courses/${id}/retire`, {}],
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
    controllers: [
      UniversityCourseCatalogueReadController,
      UniversityCourseCatalogueController,
    ],
    providers: [
      // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      {
        provide: UniversityCourseCatalogueReadService,
        useValue: { courses: reached, drafts: reached, departments: reached },
      },
      {
        provide: UniversityCourseWriterService,
        useValue: {
          createDraft: reached,
          editDraft: reached,
          discard: reached,
          publish: reached,
          retire: reached,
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
        const req = context.switchToHttp().getRequest<{ user: object }>();
        req.user = { sub: id, tenant_id: id };
        return true;
      },
    })
    .overrideGuard(UniversityCourseCatalogueGuard)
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

describe('FR-025 course catalogue rows (PENDING REGISTRATION)', () => {
  it('each route cites its own pending id', () => {
    const cited = ROUTES.map(
      ([operation]) =>
        RELEASE_CATALOGUE_ENTRIES.find(
          (entry) => entry.catalogue_operation_id === operation,
        )?.requirement_id,
    );
    expect(cited.every((r) => /^BP-UNIVERSITY-COURSE-/.test(r ?? ''))).toBe(
      true,
    );
    expect(new Set(cited).size).toBe(ROUTES.length);
  });

  describe.each(RESTRICTED)('in %s', (_name, env) => {
    it.each(ROUTES)('%s is refused', async (_operation, method, path, body) => {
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
    it.each(ROUTES)(
      '%s reaches its service',
      async (_o, method, path, body) => {
        runtime({ NODE_ENV: marker });
        const response = await request(app.getHttpServer())
          [method](path)
          .send(body);
        expect(response.status).toBeLessThan(300);
        expect(reached).toHaveBeenCalledTimes(1);
      },
    );
  });
});
