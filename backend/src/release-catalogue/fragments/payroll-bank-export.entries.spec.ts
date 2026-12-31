/**
 * Feature 29 AC-J167-8 and AC-J167-9 (PENDING REGISTRATION
 * BP-PAYROLL-STAFF-EXPORT-001, BM-242): one disabled row per bank-file route,
 * refused by the real admission guards of a release-restricted runtime, and
 * refused without a stored grant by the real capability guard elsewhere.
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
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
} from '../../release-authority/release-authority-gate.helper';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { PayrollExportController } from '../../staff/payroll.export.controller';
import {
  DenyAllPayrollGrantSource,
  PAYROLL_GRANT_SOURCE,
  PayrollCapabilityGuard,
} from '../../staff/payroll/payroll-capability.guard';
import { PayrollExportService } from '../../staff/payroll/payroll-export.service';
import {
  PAYROLL_PRINCIPAL_COUNTER,
  PayrollPrincipalLimitGuard,
} from '../../staff/payroll/payroll-principal-limit';
import {
  PAYROLL_STEP_UP_READER,
  PayrollStepUpGuard,
} from '../../staff/payroll/payroll-step-up';
import { ConfigService } from '@nestjs/config';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue-admission.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { ReleaseCatalogueGateService } from '../release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue.tokens';

jest.setTimeout(120_000);

const BINDINGS = [
  'POST /api/v1/payroll/runs/:runId/bank-exports',
  'GET /api/v1/payroll/runs/:runId/bank-exports/:exportId',
];
const RUN = '/api/v1/payroll/runs/run-1/bank-exports';
const CALLS = [
  ['post', RUN],
  ['get', `${RUN}/export-1?purpose=payroll.bank_file`],
] as const;

describe('AC-J167-8 the bank-file catalogue rows (PENDING REGISTRATION)', () => {
  it('holds one valid, unadmitted row per route', () => {
    const rows = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
      BINDINGS.includes(entry.binding),
    );
    expect(rows.map((row) => row.catalogue_operation_id)).toEqual([
      'payroll.bank_export.generate',
      'payroll.bank_export.retrieve',
    ]);
    for (const row of rows) {
      expect(validateCatalogueEntry(row)).toEqual([]);
      expect(row.requirement_id).toBe('BP-PAYROLL-STAFF-EXPORT-001');
      expect(row.acceptance_ids).toEqual(['BP-PAYROLL-STAFF-EXPORT-AC-001']);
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

describe('AC-J167-9 the bank-file routes through the real guards', () => {
  let app: INestApplication;
  const exportsService = {
    generateBankFile: jest.fn(),
    retrieveBankFile: jest.fn(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PayrollExportController],
      providers: [
        { provide: PayrollExportService, useValue: exportsService },
        PayrollCapabilityGuard,
        { provide: PAYROLL_GRANT_SOURCE, useClass: DenyAllPayrollGrantSource },
        PayrollStepUpGuard,
        { provide: PAYROLL_STEP_UP_READER, useValue: {} },
        PayrollPrincipalLimitGuard,
        { provide: PAYROLL_PRINCIPAL_COUNTER, useValue: {} },
        { provide: ConfigService, useValue: new ConfigService() },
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
            sub: 'principal-without-grant',
            tenant_id: 'tenant-1',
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
  afterEach(() => {
    expect(exportsService.generateBankFile).not.toHaveBeenCalled();
    expect(exportsService.retrieveBankFile).not.toHaveBeenCalled();
  });

  const call = async (method: 'get' | 'post', path: string) => {
    const response = await request(app.getHttpServer())
      [method](path)
      .set('Idempotency-Key', 'intent-release-0001')
      .send(method === 'post' ? {} : undefined);
    return {
      status: response.status,
      code: (response.body as { error?: { code?: string } }).error?.code,
    };
  };

  it.each(CALLS)(
    'a release-restricted runtime refuses %s %s as not enabled',
    async (method, path) => {
      const restricted = jest.replaceProperty(
        process.env,
        'NODE_ENV',
        'production',
      );
      try {
        const answer = await call(method, path);
        expect(answer.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      } finally {
        restricted.restore();
      }
    },
  );

  it.each(CALLS)(
    'elsewhere %s %s refuses a caller with no stored grant',
    async (method, path) => {
      expect(await call(method, path)).toEqual({
        status: 403,
        code: 'payroll.capability_required',
      });
    },
  );
});
