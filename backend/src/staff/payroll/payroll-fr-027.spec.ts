import { ExecutionContext, INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { EncryptionService } from '../../common/encryption.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { PayrollController } from '../payroll.controller';
import { PayrollApprovalService } from './payroll-approval.service';
import {
  PayrollBankFileAdapter,
  SandboxBankFileAdapter,
} from './payroll-bank-file.adapter';
import { PayrollCapabilityGuard } from './payroll-capability.guard';
import { PayrollExportService } from './payroll-export.service';
import {
  PayrollInitiationAdapter,
  SandboxInitiationAdapter,
} from './payroll-initiation.adapter';
import { PayrollPayeeVault } from './payroll-payee-vault';
import { PayrollPaymentService } from './payroll-payment.service';
import { PayrollProfileService } from './payroll-profile';
import { PayrollRunService } from './payroll-run.service';
import { PayrollSandboxStore } from './payroll-run-context';
import {
  PayrollPrincipalLimitGuard,
  PAYROLL_PRINCIPAL_COUNTER,
} from './payroll-principal-limit';
import { PAYROLL_STEP_UP_READER, PayrollStepUpGuard } from './payroll-step-up';
import {
  APPROVER,
  createRunDto,
  memoryPrincipalCounter,
  ORG,
  PAYROLL_ENV,
  PREPARER,
  TENANT,
  testEncryption,
} from './payroll-test-fixture';

const scope = { tenantWide: false, organizationIds: [ORG] };
const PAYEE_ACCOUNT = 'payee-acct-emp-1-7777';

describe('FR-027: bank data is sealed at rest and payroll logs carry no pay values', () => {
  let app: INestApplication;
  const saved = Object.fromEntries(
    Object.keys(PAYROLL_ENV).map((k) => [k, process.env[k]]),
  );
  const logged: string[] = [];
  const spies: jest.SpyInstance[] = [];

  beforeEach(async () => {
    for (const [k, v] of Object.entries(PAYROLL_ENV)) process.env[k] = v;
    logged.length = 0;
    for (const level of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
      spies.push(
        jest
          .spyOn(Logger.prototype, level)
          .mockImplementation((...args: unknown[]) => {
            logged.push(args.map((a) => JSON.stringify(a)).join(' '));
          }),
      );
    }
    const module = await Test.createTestingModule({
      controllers: [PayrollController],
      providers: [
        { provide: EncryptionService, useFactory: () => testEncryption() },
        PayrollPayeeVault,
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
        PayrollStepUpGuard,
        {
          provide: PAYROLL_STEP_UP_READER,
          useValue: {
            latestReauthAt: () => Promise.resolve(new Date().toISOString()),
          },
        },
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
  });

  afterEach(async () => {
    await app.close();
    spies.splice(0).forEach((s) => s.mockRestore());
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  const post = (path: string, principal: string, body: object = {}) =>
    request(app.getHttpServer())
      .post(path)
      .set('x-principal', principal)
      .set('x-correlation-id', 'corr-27')
      .send(body);

  it('FR-027: the payee bank account is not held in plaintext, yet the approved run still resolves it for the bank file', async () => {
    const created = await post('/payroll/runs', PREPARER, createRunDto());
    const runId = created.body.runId as string;

    const store = app.get(PayrollSandboxStore);
    const atRest = store.sealedPayees(TENANT, runId);
    expect(atRest).toHaveLength(2);
    for (const sealed of atRest) {
      expect(sealed).toMatch(/^enc:v1:/);
      expect(sealed).not.toContain('payee-acct');
      expect(sealed).not.toContain('7777');
    }
    expect(store.find(TENANT, runId)?.members[0].payeeAccountId).toBe(
      PAYEE_ACCOUNT,
    );
    expect(store.find(TENANT, runId)?.snapshot.members[0].payeeAccountId).toBe(
      PAYEE_ACCOUNT,
    );
  });

  it('FR-027: a payroll route logs only operation, run id, outcome and correlation id, for success and refusal alike', async () => {
    const created = await post('/payroll/runs', PREPARER, createRunDto());
    const runId = created.body.runId as string;
    await post(`/payroll/runs/${runId}/calculations`, PREPARER).expect(201);
    // The preparer holds no approval capability on this run: refused.
    await post(`/payroll/runs/${runId}/approvals`, PREPARER).expect(403);
    await post(`/payroll/runs/${runId}/approvals`, APPROVER).expect(201);

    const text = logged.join('\n');
    for (const leaked of [
      '1000.00',
      '2000.00',
      '895.00',
      PAYEE_ACCOUNT,
      'payee-acct',
      'inputs-emp',
    ]) {
      expect(text).not.toContain(leaked);
    }
    expect(text).toContain('PayrollController.createRun');
    expect(text).toContain('PayrollController.calculate');
    expect(text).toContain('REFUSED:payroll.capability_missing');
    expect(text).toContain(runId);
    expect(text).toContain('corr-27');
  });
});
