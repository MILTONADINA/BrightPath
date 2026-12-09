import request from 'supertest';
import { Test } from '@nestjs/testing';
import {
  RequestMethod,
  type INestApplication,
  type Type,
} from '@nestjs/common';
import {
  GUARDS_METADATA,
  INTERCEPTORS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { AuthIdentityController } from '../../auth/auth-identity.controller';
import { FinanceGatewayPaymentsController } from '../../finance/finance-gateway-payments.controller';
import { FinancialController } from '../../financial/financial.controller';
import { GradesTeacherStatsController } from '../../grades/grades-teacher-stats.controller';
import { GradesController } from '../../grades/grades.controller';
import { ResultMappingController } from '../../grades/result-mapping.controller';
import { TranscriptIssuanceController } from '../../grades/transcript-issuance.controller';
import { TranscriptIssuerKeyController } from '../../grades/transcript-issuer-key.controller';
import { TranscriptRetrievalController } from '../../grades/transcript-retrieval.controller';
import { InvitationsController } from '../../onboarding/invitations.controller';
import { OrganizationConfigController } from '../../organization/organization-config.controller';
import { PlatformSettingsItemsController } from '../../platform/platform-settings-items.controller';
import { PlatformController } from '../../platform/platform.controller';
import { SettingsIntegrationsExtController } from '../../settings/settings-integrations-ext.controller';
import { PayrollAggregateController } from '../../staff/payroll.aggregate.controller';
import { PayrollController } from '../../staff/payroll.controller';
import { PayrollCorrectionController } from '../../staff/payroll.correction.controller';
import { PayrollDocumentsController } from '../../staff/payroll.documents.controller';
import { PayrollExportController } from '../../staff/payroll.export.controller';
import { PayrollPayslipController } from '../../staff/payroll.payslip.controller';
import { PayrollRecoveryController } from '../../staff/payroll.recovery.controller';
import { PayrollReturnController } from '../../staff/payroll.return.controller';
import { PayrollRunsReadController } from '../../staff/payroll.runs-read.controller';
import { TeacherClassesController } from '../../teacher/teacher-classes.controller';
import { TeacherGradesController } from '../../teacher/teacher-grades.controller';

const controllers = [
  AuthIdentityController,
  FinanceGatewayPaymentsController,
  FinancialController,
  GradesTeacherStatsController,
  GradesController,
  ResultMappingController,
  TranscriptIssuanceController,
  TranscriptIssuerKeyController,
  TranscriptRetrievalController,
  InvitationsController,
  OrganizationConfigController,
  PlatformSettingsItemsController,
  PlatformController,
  SettingsIntegrationsExtController,
  PayrollAggregateController,
  PayrollController,
  PayrollCorrectionController,
  PayrollDocumentsController,
  PayrollExportController,
  PayrollPayslipController,
  PayrollRecoveryController,
  PayrollReturnController,
  PayrollRunsReadController,
  TeacherClassesController,
  TeacherGradesController,
];
const UUID = '11111111-2222-4333-8444-555555555555';
const cases = controllers.flatMap((controller) =>
  Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
    const handler = controller.prototype[name];
    const method: number | undefined = Reflect.getMetadata(
      METHOD_METADATA,
      handler,
    );
    if (method === undefined) return [];
    const parameters: Record<string, { data?: string }> =
      Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, name) ?? {};
    return Object.entries(parameters).flatMap(([key, parameter]) => {
      if (
        !key.startsWith('5:') ||
        !parameter.data ||
        !/(?:^id$|Id$|_id$|ID$)/.test(parameter.data)
      )
        return [];
      const path = [
        Reflect.getMetadata(PATH_METADATA, controller),
        Reflect.getMetadata(PATH_METADATA, handler),
      ].join('/');
      return [
        {
          label: `${controller.name}.${name}:${parameter.data}`,
          method: RequestMethod[method].toLowerCase() as
            'get' | 'post' | 'put' | 'patch' | 'delete',
          path: ('/' + path)
            .replace(/\/+/g, '/')
            .replace(/:([A-Za-z_][A-Za-z_0-9]*)/g, (_match, id: string) =>
              id === parameter.data ? '%00' : UUID,
            ),
        },
      ];
    });
  }),
);

describe('SEC-049 identifier sweep through real controller HTTP bindings', () => {
  let app: INestApplication;
  const read = jest.fn().mockResolvedValue({ ok: true });
  beforeAll(async () => {
    const service = new Proxy(
      {},
      { get: (_target, key) => (key === 'then' ? undefined : read) },
    );
    const dependencies = new Set<Type<unknown>>(
      controllers.flatMap(
        (controller) =>
          Reflect.getMetadata('design:paramtypes', controller) ?? [],
      ),
    );
    const builder = Test.createTestingModule({
      controllers,
      providers: [...dependencies].map((provide) => ({
        provide,
        useValue: service,
      })),
    });
    for (const controller of controllers) {
      for (const target of [
        controller,
        ...Object.getOwnPropertyNames(controller.prototype)
          .filter((name) => name !== 'constructor')
          .map((name) => controller.prototype[name]),
      ]) {
        for (const guard of (Reflect.getMetadata(GUARDS_METADATA, target) ??
          []) as Type<unknown>[]) {
          builder.overrideGuard(guard).useValue({ canActivate: () => true });
        }
        for (const interceptor of (Reflect.getMetadata(
          INTERCEPTORS_METADATA,
          target,
        ) ?? []) as Type<unknown>[]) {
          builder.overrideInterceptor(interceptor).useValue({
            intercept: (_context: unknown, next: { handle(): unknown }) =>
              next.handle(),
          });
        }
      }
    }
    const module = await builder.compile();
    app = module.createNestApplication();
    app.use((req: { user?: object }, _res: unknown, next: () => void) => {
      req.user = { sub: UUID, tenant_id: UUID };
      next();
    });
    await app.init();
  });
  afterAll(async () => app?.close());
  beforeEach(() => read.mockClear());
  it('enumerates the swept bindings instead of passing vacuously', () => {
    expect(cases.length).toBeGreaterThan(30);
  });
  it.each(cases)(
    '$label rejects a NUL before its service',
    async ({ method, path }) => {
      await request(app.getHttpServer())[method](path).send({}).expect(400);
      expect(read).not.toHaveBeenCalled();
    },
  );
});
