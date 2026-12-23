import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { ROLES_KEY } from '../../auth/roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  PAYROLL_CAPABILITIES,
  type PayrollCapability,
} from '../../common/capabilities/payroll.capabilities';
import { PayrollController } from '../payroll.controller';
import { PayrollAggregateController } from '../payroll.aggregate.controller';
import { PayrollCorrectionController } from '../payroll.correction.controller';
import { PayrollPayslipController } from '../payroll.payslip.controller';
import { PayrollReconciliationController } from '../payroll.reconciliation.controller';
import { PayrollRecoveryController } from '../payroll.recovery.controller';
import { PayrollReturnController } from '../payroll.return.controller';
import { PayrollAggregateService } from './payroll-aggregate.service';
import {
  DenyAllPayrollGrantSource,
  PAYROLL_CAPABILITY_REQUIRED,
  PAYROLL_GRANT_SOURCE,
  PayrollCapabilityGuard,
  type PayrollGrantSource,
} from './payroll-capability.guard';
import { PayrollRunService } from './payroll-run.service';
import { PayrollApprovalService } from './payroll-approval.service';
import { PayrollPaymentService } from './payroll-payment.service';
import { PayrollStepUpGuard } from './payroll-step-up';
import { PayrollPrincipalLimitGuard } from './payroll-principal-limit';

type SchoolsInput = Parameters<PayrollGrantSource['schoolsHolding']>[0];
const TENANT = 'tenant-a';
const SCHOOL = '11111111-1111-4111-8111-111111111111';
const CONTROLLERS = [
  PayrollController,
  PayrollAggregateController,
  PayrollCorrectionController,
  PayrollPayslipController,
  PayrollReconciliationController,
  PayrollRecoveryController,
  PayrollReturnController,
];

/** The route table: every payroll handler and the capabilities its metadata names. */
function routes() {
  const out: Array<{ name: string; handler: object }> = [];
  for (const controller of CONTROLLERS) {
    for (const key of Object.getOwnPropertyNames(controller.prototype)) {
      const handler = (controller.prototype as Record<string, unknown>)[key];
      if (key !== 'constructor' && typeof handler === 'function') {
        out.push({ name: `${controller.name}.${key}`, handler });
      }
    }
  }
  return out;
}

describe('OWNER-GRANT-001: payroll operations are capability-gated and deny by default', () => {
  it('declares no role list on any payroll route and no payroll capability outside the vocabulary', () => {
    const all = routes();
    expect(all.length).toBeGreaterThanOrEqual(13);
    for (const { name, handler } of all) {
      expect({ name, roles: Reflect.getMetadata(ROLES_KEY, handler) }).toEqual({
        name,
        roles: undefined,
      });
      const required = Reflect.getMetadata('payroll:capabilities', handler) as
        PayrollCapability[] | undefined;
      expect({ name, declared: required?.length ?? 0 }).not.toEqual({
        name,
        declared: 0,
      });
      for (const capability of required ?? []) {
        expect(PAYROLL_CAPABILITIES).toContain(capability);
      }
    }
  });

  describe('through the HTTP routes', () => {
    let app: INestApplication;
    const held = new Map<string, string[]>();
    const grants: PayrollGrantSource = {
      schoolsHolding: ({ tenantId, principalId, capability }) =>
        Promise.resolve(
          tenantId === TENANT && held.get(`${principalId}|${capability}`)
            ? [SCHOOL]
            : [],
        ),
      capabilitiesAt: () => Promise.resolve([]),
    };
    const runs = {
      createRun: jest.fn((..._args: unknown[]) => ({ runId: 'run-1' })),
    };
    const aggregates = {
      aggregates: jest.fn((..._args: unknown[]) => ({ status: 'OK' })),
    };
    let grantSource: PayrollGrantSource;

    beforeAll(async () => {
      grantSource = grants;
      const module = await Test.createTestingModule({
        controllers: [PayrollController, PayrollAggregateController],
        providers: [
          PayrollCapabilityGuard,
          {
            provide: PAYROLL_GRANT_SOURCE,
            useValue: {
              schoolsHolding: (i: SchoolsInput) =>
                grantSource.schoolsHolding(i),
              capabilitiesAt: () => Promise.resolve([]),
            },
          },
          { provide: PayrollRunService, useValue: runs },
          { provide: PayrollApprovalService, useValue: {} },
          { provide: PayrollPaymentService, useValue: {} },
          { provide: PayrollAggregateService, useValue: aggregates },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({
          canActivate: (context: ExecutionContext) => {
            const req = context.switchToHttp().getRequest();
            req.user = { sub: req.headers['x-test-user'], tenant_id: TENANT };
            return true;
          },
        })
        .overrideGuard(PayrollStepUpGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(PayrollPrincipalLimitGuard)
        .useValue({ canActivate: () => true })
        .compile();
      app = module.createNestApplication();
      await app.init();
    });

    afterAll(async () => app.close());
    beforeEach(() => {
      jest.clearAllMocks();
      held.clear();
      grantSource = grants;
    });

    it('refuses a school admin with no payroll grant: a role label creates no authority', async () => {
      const res = await request(app.getHttpServer())
        .post('/payroll/runs')
        .set('x-test-user', 'admin-with-role-only')
        .send({})
        .expect(403);

      expect(res.body.code).toBe(PAYROLL_CAPABILITY_REQUIRED);
      expect(runs.createRun).not.toHaveBeenCalled();
    });

    it('refuses every payroll operation under the production default, where no grant source exists', async () => {
      grantSource = new DenyAllPayrollGrantSource();
      held.set('prep-1|payroll.prepare', [SCHOOL]);

      await request(app.getHttpServer())
        .post('/payroll/runs')
        .set('x-test-user', 'prep-1')
        .send({})
        .expect(403);
      expect(runs.createRun).not.toHaveBeenCalled();
    });

    it('lets the holder of payroll.prepare reach the service, scoped to the schools the grant names', async () => {
      held.set('prep-1|payroll.prepare', [SCHOOL]);

      await request(app.getHttpServer())
        .post('/payroll/runs')
        .set('x-test-user', 'prep-1')
        .send({})
        .expect((res) => expect(res.status).not.toBe(403));

      expect(runs.createRun).toHaveBeenCalledTimes(1);
    });

    it('does not accept another capability: payroll.approve does not open the prepare route', async () => {
      held.set('appr-1|payroll.approve', [SCHOOL]);

      await request(app.getHttpServer())
        .post('/payroll/runs')
        .set('x-test-user', 'appr-1')
        .send({})
        .expect(403);
      expect(runs.createRun).not.toHaveBeenCalled();
    });

    it('requires payroll.aggregate.read for the aggregates route, not an approval grant', async () => {
      held.set('appr-1|payroll.approve', [SCHOOL]);
      await request(app.getHttpServer())
        .get('/payroll/runs/run-1/aggregates?purpose=payroll')
        .set('x-test-user', 'appr-1')
        .expect(403);
      expect(aggregates.aggregates).not.toHaveBeenCalled();

      held.set('reader-1|payroll.aggregate.read', [SCHOOL]);
      await request(app.getHttpServer())
        .get('/payroll/runs/run-1/aggregates?purpose=payroll')
        .set('x-test-user', 'reader-1')
        .expect(200);
      expect(aggregates.aggregates).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT,
          organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
        }),
        'run-1',
        'payroll',
      );
    });
  });
});
