/**
 * AC-J166-6 (PENDING REGISTRATION BP-OFFLINE-VERSION-001, BM-242): one disabled
 * row per operator route, refused by the real admission guards of a
 * release-restricted runtime.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import {
  grantStoreFake,
  OPERATOR,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { OfflineBoundaryAdminController } from '../../offline/offline-boundary-admin.controller';
import { OfflineBoundaryAdminService } from '../../offline/offline-boundary-admin.service';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { PrismaService } from '../../prisma/prisma.service';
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

jest.setTimeout(120_000);

/** The real platform guard over a store holding one live operator grant. */
function operatorStore() {
  const store = grantStoreFake();
  seedOperator(store);
  return store;
}

const ROOT = '/api/v1/platform/offline-boundaries';
const BINDINGS = [
  `GET ${ROOT}`,
  `GET ${ROOT}/options`,
  `POST ${ROOT}`,
  `POST ${ROOT}/:id/withdrawal`,
];
const ID = '7f000000-0000-4000-8000-000000000001';
const CALLS = [
  ['get', ROOT],
  ['get', `${ROOT}/options`],
  ['post', ROOT],
  ['post', `${ROOT}/${ID}/withdrawal`],
] as const;

describe('AC-J166-6 the offline version rows (PENDING REGISTRATION)', () => {
  it('holds one valid, unadmitted row per route', () => {
    const rows = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
      BINDINGS.includes(entry.binding),
    );
    expect(rows.map((row) => row.catalogue_operation_id)).toEqual([
      'platform.offline_boundary.list',
      'platform.offline_boundary.options.read',
      'platform.offline_boundary.publish',
      'platform.offline_boundary.withdraw',
    ]);
    for (const row of rows) {
      expect(validateCatalogueEntry(row)).toEqual([]);
      expect(row.requirement_id).toBe('BP-OFFLINE-VERSION-001');
      expect(row.acceptance_ids).toEqual(['BP-OFFLINE-VERSION-AC-001']);
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
  });
});

describe('AC-J166-6 the routes in a release-restricted runtime', () => {
  let app: INestApplication;
  const service = {
    list: jest.fn(),
    options: jest.fn(),
    publish: jest.fn(),
    withdraw: jest.fn(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OfflineBoundaryAdminController],
      providers: [
        { provide: OfflineBoundaryAdminService, useValue: service },
        PlatformOperatorGrantGuard,
        { provide: PrismaService, useValue: operatorStore() },
        // AppModule order: ReleaseAdmissionGuard, then ReleaseOperationGuard.
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        { provide: APP_GUARD, useClass: ReleaseOperationGuard },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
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
            sub: OPERATOR,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });

  it.each(CALLS)('refuses %s %s before the handler', async (method, path) => {
    const restricted = jest.replaceProperty(
      process.env,
      'NODE_ENV',
      'production',
    );
    try {
      const response = await request(app.getHttpServer())[method](path);
      expect((response.body as { error?: { code?: string } }).error?.code).toBe(
        'RELEASE_AUTHORITY_UNAVAILABLE',
      );
      for (const handler of Object.values(service)) {
        expect(handler).not.toHaveBeenCalled();
      }
    } finally {
      restricted.restore();
    }
  });
});
