/**
 * Feature 30 FR-039 (PENDING REGISTRATION BP-NAMED-CAPABILITY-001, BM-139):
 * the five routes that name an approver or grant a school capability cite their
 * own pending id, are refused by the real admission guards of every restricted
 * runtime, and are served as before in development and test.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { ApproverGrantsHttpModule } from '../../approver-grants/approver-grants-http.module';
import { ApproverNominationsService } from '../../approver-grants/approver-nominations.service';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import { RecentReauthGuard } from '../../auth/recent-reauth.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { SchoolCapabilityGrantsModule } from '../../school-capability-grants/school-capability-grants.module';
import { SchoolCapabilityGrantsService } from '../../school-capability-grants/school-capability-grants.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue.tokens';
import { APPROVER_NOMINATION_CATALOGUE_ENTRIES } from './approver-nominations.entries';
import { SCHOOL_CAPABILITY_GRANT_CATALOGUE_ENTRIES } from './school-capability-grants.entries';

jest.setTimeout(120_000);

const ROWS = [
  ...APPROVER_NOMINATION_CATALOGUE_ENTRIES,
  ...SCHOOL_CAPABILITY_GRANT_CATALOGUE_ENTRIES,
];
const SCHOOL = randomUUID();
const approvers = `/api/v1/access/schools/${SCHOOL}/approvers`;
const capabilities = `/api/v1/access/schools/${SCHOOL}/capabilities`;

const reached = jest.fn().mockResolvedValue({});
/** A body each write accepts, so that only the release can refuse it. */
const written = {
  intent_id: randomUUID(),
  person_id: randomUUID(),
  effective_to: '2999-01-01T00:00:00.000Z',
  reason: 'Appointed by the school board',
};
const withdrawn = { intent_id: written.intent_id, reason: written.reason };
const FAMILY = 'evidence_hold';
const ROUTES = [
  ['get', approvers, undefined],
  ['post', approvers, { ...written, family: FAMILY }],
  [
    'post',
    `${approvers}/${randomUUID()}/withdrawals`,
    { ...withdrawn, family: FAMILY },
  ],
  ['post', capabilities, { ...written, capability: 'staff.directory.read' }],
  ['post', `${capabilities}/${randomUUID()}/withdrawals`, withdrawn],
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
    imports: [
      PrismaModule,
      ApproverGrantsHttpModule,
      SchoolCapabilityGrantsModule,
    ],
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
    .overrideProvider(ApproverNominationsService)
    .useValue({ list: reached, name: reached, withdraw: reached })
    .overrideProvider(SchoolCapabilityGrantsService)
    .useValue({ grant: reached, withdraw: reached })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: (_context: ExecutionContext) => true })
    .overrideGuard(RecentReauthGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(ApproverPathSchoolGuard)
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

describe('the named capability and approver rows (PENDING REGISTRATION)', () => {
  it('cite their own pending id, never a borrowed one', () => {
    expect(ROWS).toHaveLength(ROUTES.length);
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
        ROWS.some(
          (row) => row.catalogue_operation_id === entry.catalogue_operation_id,
        ),
      ).map((entry) => [entry.requirement_id, ...entry.acceptance_ids]),
    ).toEqual(
      ROWS.map(() => ['BP-NAMED-CAPABILITY-001', 'BP-NAMED-CAPABILITY-AC-001']),
    );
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
