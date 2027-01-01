/**
 * Feature 96 FR-013.a (PENDING REGISTRATION BP-ENROLMENT-SECTION-LINK-001): the
 * four cohort-to-section link routes cite their own pending id, are refused by
 * the real admission guards of every restricted runtime, and are served in
 * development and test.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import { SchoolCapabilityGuard } from '../../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AcademicDutyGuard } from '../../auth/role-grants/academic-duty.guard';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { SchoolDutyFactorGuard } from '../../common/guards/school-duty-factor.guard';
import { SectionLinkApproverGuard } from '../../enrolment-read/section-link-approver.guard';
import { CohortSectionLinkController } from '../../enrolment-read/cohort-section-link.controller';
import { CohortSectionLinkService } from '../../enrolment-read/cohort-section-link.service';
import { CohortSectionOptionsService } from '../../enrolment-read/cohort-section-options.service';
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
import { COHORT_SECTION_LINK_CATALOGUE_ENTRIES as ROWS } from './cohort-section-links.entries';

jest.setTimeout(120_000);

const SCHOOL = randomUUID();
const links = `/api/v1/enrolment/schools/${SCHOOL}/cohort-section-links`;
const reached = jest.fn().mockResolvedValue({});
/** A body each write accepts, so that only the release can refuse it. */
const intent = { intent_id: randomUUID() };
const ROUTES = [
  [
    'post',
    links,
    {
      ...intent,
      cohort_version_id: randomUUID(),
      class_section_id: randomUUID(),
    },
  ],
  ['post', `${links}/${randomUUID()}/publication`, intent],
  ['get', links, undefined],
  [
    'get',
    `${links}/section-options?cohort_version_id=${randomUUID()}`,
    undefined,
  ],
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
    controllers: [CohortSectionLinkController],
    providers: [
      // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      {
        provide: CohortSectionLinkService,
        useValue: { draft: reached, publish: reached, list: reached },
      },
      { provide: CohortSectionOptionsService, useValue: { page: reached } },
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
        };
        return true;
      },
    })
    .overrideGuard(SchoolCapabilityGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(ApproverPathSchoolGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(SectionLinkApproverGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(SchoolDutyFactorGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(AcademicDutyGuard)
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

describe('the cohort-to-section link rows (PENDING REGISTRATION)', () => {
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
        'BP-ENROLMENT-SECTION-LINK-001',
        'BP-ENROLMENT-SECTION-LINK-AC-001',
      ]),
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
