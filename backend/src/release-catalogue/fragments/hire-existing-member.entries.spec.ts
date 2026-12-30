/**
 * Feature 17 D17-HIRE (PENDING REGISTRATION BP-EMPLOYMENT-HIRE-001, BM-070):
 * one disabled row per route, and both routes refused by the real admission
 * guards of a release-restricted runtime.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../../auth/supabase.guard';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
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
import { StaffHireModule } from '../../staff/hire/hire-existing-member.module';
import {
  ADMIN,
  hireWorld,
  MEMBER,
  SCHOOL,
  TENANT,
} from '../../staff/hire/hire-world.spec-helper';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue-admission.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { ReleaseCatalogueGateService } from '../release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue.tokens';
import { HIRE_EXISTING_MEMBER_CATALOGUE_ENTRIES as ROWS } from './hire-existing-member.entries';

jest.setTimeout(120_000);

describe('the hire catalogue rows (PENDING REGISTRATION BP-EMPLOYMENT-HIRE-001)', () => {
  it('holds one valid row per route, equal to the shared file', () => {
    expect(ROWS.map((row) => row.binding)).toEqual([
      'GET /api/v1/schools/:organizationId/staff-candidates',
      'POST /api/v1/schools/:organizationId/staff-records',
    ]);
    for (const row of ROWS) {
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
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
  });

  describe('through the admission guards of a release runtime', () => {
    let app: INestApplication;
    let restricted: { restore: () => void };
    const world = hireWorld();

    beforeAll(async () => {
      const module = await Test.createTestingModule({
        imports: [PrismaModule, StaffHireModule],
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
        .useValue(world.db)
        .overrideGuard(SupabaseGuard)
        .useValue({
          canActivate: (context: ExecutionContext) => {
            context.switchToHttp().getRequest<{ user: object }>().user = {
              sub: ADMIN,
              tenant_id: TENANT,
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

    it.each([
      ['get', `/api/v1/schools/${SCHOOL}/staff-candidates`],
      ['post', `/api/v1/schools/${SCHOOL}/staff-records`],
    ] as const)('refuses %s %s and writes nothing', async (method, path) => {
      const before = world.tables.staff.rows.length;
      const response = await request(app.getHttpServer())
        [method](path)
        .set('Idempotency-Key', 'intent-release-0001')
        .send(method === 'post' ? { userId: MEMBER } : undefined);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(
        (response.body as { error?: { code?: string } }).error?.code,
      ).toMatch(/^RELEASE/);
      expect(world.tables.staff.rows).toHaveLength(before);
    });
  });
});
