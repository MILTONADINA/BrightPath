import {
  ExecutionContext,
  ForbiddenException,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request = require('supertest');
import { PATH_METADATA } from '@nestjs/common/constants';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { PayrollCapabilityGuard } from './payroll-capability.guard';
import { PayrollAggregateController } from '../payroll.aggregate.controller';
import { PayrollController } from '../payroll.controller';
import { PayrollRecoveryController } from '../payroll.recovery.controller';
import { PayrollReturnController } from '../payroll.return.controller';
import { PayrollApprovalService } from './payroll-approval.service';
import {
  PayrollBankFileAdapter,
  SandboxBankFileAdapter,
} from './payroll-bank-file.adapter';
import { PayrollExportService } from './payroll-export.service';
import { PayrollPaymentService } from './payroll-payment.service';
import {
  PayrollInitiationAdapter,
  SandboxInitiationAdapter,
} from './payroll-initiation.adapter';
import { PayrollPayeeVault } from './payroll-payee-vault';
import { EncryptionService } from '../../common/encryption.service';
import { PayrollPayslipService } from './payroll-payslip.service';
import { PayrollProfileService } from './payroll-profile';
import { PayrollRunService } from './payroll-run.service';
import { PayrollActor, PayrollSandboxStore } from './payroll-run-context';
import { PAYROLL_STEP_UP_READER, PayrollStepUpGuard } from './payroll-step-up';
import {
  PAYROLL_PRINCIPAL_COUNTER,
  PayrollPrincipalLimitGuard,
} from './payroll-principal-limit';
import {
  APPROVER,
  createRunDto,
  INITIATE_BODY,
  memoryPrincipalCounter,
  testEncryption,
  ORG,
  PAYROLL_ENV,
  PREPARER,
  TENANT,
} from './payroll-test-fixture';

const MINUTE = 60 * 1000;
const scope = { tenantWide: false, organizationIds: [ORG] };

/** The re-auth time the reader reports for this request; null means none in this session. */
let reauthAt: string | null = null;
const reader = { latestReauthAt: () => Promise.resolve(reauthAt) };

function fresh(): string {
  return new Date().toISOString();
}

function ago(minutes: number): string {
  return new Date(Date.now() - minutes * MINUTE).toISOString();
}

describe('payroll approval, initiation and export need fresh step-up and per-principal limits (FR-032)', () => {
  let app: INestApplication;
  let runId: string;
  const saved = Object.fromEntries(
    Object.keys(PAYROLL_ENV).map((k) => [k, process.env[k]]),
  );

  beforeEach(async () => {
    for (const [k, v] of Object.entries(PAYROLL_ENV)) process.env[k] = v;
    reauthAt = fresh();
    const module = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ name: 'long', ttl: 60000, limit: 120 }],
        }),
      ],
      controllers: [PayrollController, PayrollReturnController],
      providers: [
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        PayrollPayeeVault,
        { provide: EncryptionService, useFactory: () => testEncryption() },
        PayrollSandboxStore,
        PayrollProfileService,
        PayrollRunService,
        PayrollApprovalService,
        PayrollExportService,
        { provide: PayrollBankFileAdapter, useClass: SandboxBankFileAdapter },
        PayrollPaymentService,
        {
          provide: PayrollInitiationAdapter,
          useClass: SandboxInitiationAdapter,
        },
        PayrollPayslipService,
        PayrollStepUpGuard,
        { provide: PAYROLL_STEP_UP_READER, useValue: reader },
        PayrollPrincipalLimitGuard,
        { provide: ConfigService, useValue: new ConfigService() },
        {
          provide: PAYROLL_PRINCIPAL_COUNTER,
          useValue: memoryPrincipalCounter(),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          const r = ctx
            .switchToHttp()
            .getRequest<
              RoleScopedRequest & { headers: Record<string, string> }
            >();
          r.user = {
            sub: r.headers['x-principal'],
            tenant_id: TENANT,
            sessionId: 'session-under-test',
          };
          r.organizationScope = scope;
          return true;
        },
      })
      .overrideGuard(PayrollCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
    const preparer: PayrollActor = {
      tenantId: TENANT,
      principalId: PREPARER,
      organizationScope: scope,
      stepUpAt: fresh(),
    };
    const run = app.get(PayrollRunService).createRun(preparer, createRunDto());
    runId = run.runId;
    app.get(PayrollRunService).calculate(preparer, runId);
  });

  afterEach(async () => {
    await app.close();
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  const approve = () =>
    request(app.getHttpServer())
      .post(`/payroll/runs/${runId}/approvals`)
      .set('x-principal', APPROVER);
  const initiate = () =>
    request(app.getHttpServer())
      .post(`/payroll/runs/${runId}/instructions`)
      .set('x-principal', APPROVER)
      .send(INITIATE_BODY);

  it('FR-032: approval with no re-auth in this session is refused and records no approval', async () => {
    reauthAt = null;
    const res = await approve();
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ code: 'payroll.step_up_required' });
    expect(app.get(PayrollSandboxStore).find(TENANT, runId)?.approvals).toEqual(
      [],
    );
  });

  it('FR-032: a re-auth older than 15 minutes is refused, and a fresh one approves', async () => {
    reauthAt = ago(16);
    expect((await approve()).status).toBe(401);
    reauthAt = fresh();
    expect((await approve()).status).toBe(201);
    expect(
      app.get(PayrollSandboxStore).find(TENANT, runId)?.approvals,
    ).toHaveLength(1);
  });

  it('FR-032: initiation needs a fresh step-up, and the service refuses a stale actor even without the route guard', async () => {
    reauthAt = fresh();
    expect((await approve()).status).toBe(201);
    reauthAt = ago(20);
    const stale = await initiate();
    expect(stale.status).toBe(401);
    expect(stale.body).toMatchObject({ code: 'payroll.step_up_required' });
    expect(app.get(PayrollSandboxStore).find(TENANT, runId)?.ledgers).toEqual(
      [],
    );
    reauthAt = fresh();
    expect((await initiate()).status).toBe(201);

    const staleActor: PayrollActor = {
      tenantId: TENANT,
      principalId: APPROVER,
      organizationScope: scope,
      stepUpAt: ago(30),
    };
    expect(() =>
      app.get(PayrollExportService).generateBankFile(staleActor, runId),
    ).toThrow(ForbiddenException);
  });

  it('FR-032: bank-file retrieval re-checks step-up at the service', async () => {
    reauthAt = fresh();
    expect((await approve()).status).toBe(201);
    const actor: PayrollActor = {
      tenantId: TENANT,
      principalId: APPROVER,
      organizationScope: scope,
      stepUpAt: fresh(),
    };
    const exported = app
      .get(PayrollExportService)
      .generateBankFile(actor, runId);
    const staleActor: PayrollActor = { ...actor, stepUpAt: ago(45) };
    let thrown: unknown = null;
    try {
      app
        .get(PayrollExportService)
        .retrieveBankFile(
          staleActor,
          runId,
          exported.exportId,
          'payroll.bank_file',
        );
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(ForbiddenException);
    expect(thrown).not.toBeInstanceOf(UnauthorizedException);
  });

  it('FR-032: approvals are limited to 10 per principal per hour; the 11th is refused with 429', async () => {
    for (let i = 0; i < 10; i += 1) {
      reauthAt = fresh();
      expect((await approve()).status).toBe(201);
    }
    reauthAt = fresh();
    expect((await approve()).status).toBe(429);
  });

  it('FR-032: initiation batches are limited to 5 per principal per hour; the 6th is refused with 429', async () => {
    reauthAt = fresh();
    expect((await approve()).status).toBe(201);
    for (let i = 0; i < 5; i += 1) {
      reauthAt = fresh();
      expect((await initiate()).status).toBe(201);
    }
    reauthAt = fresh();
    expect((await initiate()).status).toBe(429);
  });

  it('FR-032: a configured approval limit moves the refusal point (LB-34)', async () => {
    const saved = process.env.PAYROLL_APPROVAL_LIMIT_PER_HOUR;
    process.env.PAYROLL_APPROVAL_LIMIT_PER_HOUR = '2';
    try {
      for (let i = 0; i < 2; i += 1) {
        reauthAt = fresh();
        expect((await approve()).status).toBe(201);
      }
      reauthAt = fresh();
      expect((await approve()).status).toBe(429);
    } finally {
      if (saved === undefined)
        delete process.env.PAYROLL_APPROVAL_LIMIT_PER_HOUR;
      else process.env.PAYROLL_APPROVAL_LIMIT_PER_HOUR = saved;
    }
  });

  it('FR-032 (NA export part): no payroll export route is registered in Release 1, so there is nothing to throttle (OWNER-EXPORT-001)', () => {
    const paths = payrollControllerPaths();
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((p) => /export|bank/i.test(p))).toEqual([]);
  });

  it('FR-032 (NA provider-callback part): no payroll provider callback route is registered, so none is throttled', () => {
    expect(payrollControllerPaths().filter((p) => /callback/i.test(p))).toEqual(
      [],
    );
  });
});

function payrollControllerPaths(): string[] {
  return [
    PayrollController,
    PayrollReturnController,
    PayrollRecoveryController,
    PayrollAggregateController,
  ].flatMap((controller) =>
    Object.getOwnPropertyNames(controller.prototype)
      .filter((name) => name !== 'constructor')
      .map(
        (name) =>
          Reflect.getMetadata(
            PATH_METADATA,
            Reflect.get(controller.prototype, name) as object,
          ) as unknown,
      )
      .filter((path): path is string => typeof path === 'string'),
  );
}
