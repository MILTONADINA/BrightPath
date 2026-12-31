/**
 * Feature 32 staff routes (PENDING REGISTRATION
 * BP-RECRUITMENT-STAFF-OPERATE-001, ledger BM-242): one disabled row per
 * route, and the routes refused by the real admission guards of a
 * release-restricted runtime.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request = require('supertest');
import { AuditModule } from '../../audit/audit.module';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { RecruitmentModule } from '../../recruitment/recruitment.module';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue-admission.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { ReleaseCatalogueGateService } from '../release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue.tokens';
import { RECRUITMENT_STAFF_CATALOGUE_ENTRIES as ROWS } from './recruitment-staff.entries';

jest.setTimeout(120_000);

/**
 * The paged list reads: their 200 bodies state no paging mode yet, which
 * INV-VERIFY-202 requires of a catalogued list read, so they have no row.
 */
const HELD_LIST_READS = [
  'GET /api/v1/recruitment/applications/:id/checks',
  'GET /api/v1/recruitment/decisions/:id/appeals',
  'GET /api/v1/recruitment/offers',
  'GET /api/v1/recruitment/policies',
  'GET /api/v1/recruitment/requisitions',
  'GET /api/v1/recruitment/requisitions/:id/applications',
];

/**
 * Every staff recruitment route the API publishes. Read from the OpenAPI file,
 * not the unmapped baseline: a catalogued route leaves that baseline.
 */
const openApiPaths = (
  JSON.parse(
    readFileSync(resolve(__dirname, '../../../openapi.json'), 'utf8'),
  ) as { paths: Record<string, object> }
).paths;
const staffRoutes = Object.entries(openApiPaths)
  .filter(([path]) => path.includes('/api/v1/recruitment/'))
  .filter(([path]) => !path.includes('/recruitment/public/'))
  .flatMap(([path, methods]) =>
    Object.keys(methods).map(
      (method) =>
        `${method.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ':$1')}`,
    ),
  )
  .sort();
const catalogued = staffRoutes.filter(
  (binding) => !HELD_LIST_READS.includes(binding),
);

const ID = '40000000-0000-4000-8000-000000000001';

describe('the recruitment staff catalogue rows (PENDING REGISTRATION)', () => {
  it('holds one valid row per catalogued staff route, equal to the shared file, each disabled', () => {
    expect(staffRoutes).toHaveLength(34);
    expect(ROWS.map((row) => row.binding).sort()).toEqual(catalogued);
    expect(new Set(ROWS.map((row) => row.catalogue_operation_id)).size).toBe(
      28,
    );
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const row of ROWS) {
      expect(row.requirement_id).toBe('BP-RECRUITMENT-STAFF-OPERATE-001');
      expect(validateCatalogueEntry(row)).toEqual([]);
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (entry) =>
            entry.catalogue_operation_id === row.catalogue_operation_id,
        ),
      ).toEqual([row]);
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index,
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
  });

  describe('through the admission guards of a release runtime', () => {
    let app: INestApplication;
    let restricted: { restore: () => void };

    beforeAll(async () => {
      const module = await Test.createTestingModule({
        imports: [PrismaModule, AuditModule, RecruitmentModule],
        providers: [
          // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
          { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
          { provide: APP_GUARD, useClass: ReleaseOperationGuard },
          { provide: APP_FILTER, useClass: HttpExceptionFilter },
          ReleaseAuthorityGate,
          {
            provide: RELEASE_AUTHORITY_GATE,
            useExisting: ReleaseAuthorityGate,
          },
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
        .overrideGuard(SupabaseGuard)
        .useValue({
          canActivate: (context: ExecutionContext) => {
            context.switchToHttp().getRequest<{ user: object }>().user = {
              sub: ID,
              tenant_id: ID,
            };
            return true;
          },
        })
        .compile();
      app = module.createNestApplication();
      app.setGlobalPrefix('api/v1');
      await app.init();
      restricted = jest.replaceProperty(process.env, 'NODE_ENV', 'production');
    });
    afterAll(async () => {
      restricted.restore();
      await app.close();
    });

    it.each(staffRoutes)('refuses %s', async (binding) => {
      const [verb, template] = binding.split(' ');
      const method = verb.toLowerCase() as 'get' | 'post' | 'patch';
      const response = await request(app.getHttpServer())
        [method](template.replace(/:\w+/g, ID))
        .set('Idempotency-Key', 'intent-release-0001');
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(
        (response.body as { error?: { code?: string } }).error?.code,
      ).toMatch(/^RELEASE/);
    });
  });
});
