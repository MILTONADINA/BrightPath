/**
 * D29-OWN-WORK (BP-PAYROLL-APPROVAL-001, feature 30 FR-028): through the HTTP
 * routes, nobody approves what they prepared, even where the profile flag says
 * separation is off.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../../auth/supabase.guard';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { EncryptionService } from '../../common/encryption.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PayrollController } from '../payroll.controller';
import { PayrollCorrectionController } from '../payroll.correction.controller';
import { PayrollApprovalService } from './payroll-approval.service';
import { PayrollCapabilityGuard } from './payroll-capability.guard';
import { PayrollCorrectionService } from './payroll-correction.service';
import {
  PayrollInitiationAdapter,
  SandboxInitiationAdapter,
} from './payroll-initiation.adapter';
import { memoryPayrollPrisma } from './payroll-memory-prisma.fixture';
import { PayrollPayeeVault } from './payroll-payee-vault';
import { PayrollPaymentService } from './payroll-payment.service';
import {
  PayrollPrincipalLimitGuard,
  PAYROLL_PRINCIPAL_COUNTER,
} from './payroll-principal-limit';
import { PayrollProfileService } from './payroll-profile';
import { PayrollSandboxStore } from './payroll-run-context';
import { PayrollRunService } from './payroll-run.service';
import { PAYROLL_STEP_UP_READER, PayrollStepUpGuard } from './payroll-step-up';
import {
  APPROVER,
  createRunDto,
  runRequest,
  seedStoredPayroll,
  fixtureAuthority,
  memoryPrincipalCounter,
  ORG,
  PAYROLL_ENV,
  PREPARER,
  seedPayrollStaff,
  TENANT,
  testEncryption,
} from './payroll-test-fixture';

const OTHER_PREPARER = 'prep-2';

describe('D29-OWN-WORK: the separation flag cannot switch the refusal off', () => {
  let app: INestApplication;
  let db: ReturnType<typeof memoryPayrollPrisma>;
  const env = { ...PAYROLL_ENV, PAYROLL_SEPARATION_OF_DUTIES: 'false' };
  const saved = Object.fromEntries(
    Object.keys(env).map((k) => [k, process.env[k]]),
  );

  beforeEach(async () => {
    Object.assign(process.env, env);
    db = memoryPayrollPrisma();
    seedPayrollStaff(db);
    const { authority, providers } = fixtureAuthority();
    authority.name(ORG, PREPARER);
    authority.name(ORG, OTHER_PREPARER);
    const module = await Test.createTestingModule({
      controllers: [PayrollController, PayrollCorrectionController],
      providers: [
        { provide: EncryptionService, useFactory: () => testEncryption() },
        { provide: PrismaService, useValue: db },
        PayrollPayeeVault,
        PayrollSandboxStore,
        PayrollProfileService,
        PayrollRunService,
        PayrollApprovalService,
        PayrollCorrectionService,
        PayrollPaymentService,
        {
          provide: PayrollInitiationAdapter,
          useClass: SandboxInitiationAdapter,
        },
        ...providers,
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
        canActivate: (context: ExecutionContext) => {
          const r = context
            .switchToHttp()
            .getRequest<
              RoleScopedRequest & { headers: Record<string, string> }
            >();
          r.user = {
            sub: r.headers['x-principal'],
            tenant_id: TENANT,
            sessionId: 'session-under-test',
          };
          r.organizationScope = { tenantWide: false, organizationIds: [ORG] };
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
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  const post = (path: string, principal: string, body: object = {}) =>
    request(app.getHttpServer())
      .post(`/payroll/runs${path}`)
      .set('x-principal', principal)
      .send(body);

  /** The school's stored terms are raised; the request itself names nothing. */
  const raiseStoredTerms = () => {
    const raised = createRunDto();
    for (const member of raised.members) member.base.amount = '1200.00';
    seedStoredPayroll(db, raised, TENANT);
  };

  async function calculatedRun(): Promise<string> {
    seedStoredPayroll(db, createRunDto(), TENANT);
    const request = runRequest(createRunDto());
    const created = await post('', PREPARER, request).expect(201);
    const { runId } = created.body as { runId: string };
    await post(`/${runId}/calculations`, PREPARER).expect(201);
    return runId;
  }

  it('[D29-OWN-WORK] a named preparer cannot approve their own run, and nothing is written', async () => {
    const runId = await calculatedRun();
    const refused = await post(`/${runId}/approvals`, PREPARER);
    expect(refused.body).toMatchObject({
      code: 'payroll.self_approval_denied',
    });
    expect(refused.status).toBe(403);
    expect(db.__tables.payroll_approvals).toHaveLength(0);
    // The database's own separation check is armed for this run too.
    expect(db.__tables.payroll_runs[0].separation_required).toBe(true);
    await post(`/${runId}/approvals`, APPROVER).expect(201);
  });

  it('[D29-OWN-WORK] a named preparer cannot approve their own correction, and nothing is written', async () => {
    const runId = await calculatedRun();
    await post(`/${runId}/approvals`, APPROVER).expect(201);
    const appended = await post(`/${runId}/corrections`, PREPARER, {
      intentId: 'intent-own-work-01',
      kind: 'OFF_CYCLE',
      deltaNet: '5.00',
    }).expect(201);
    const { version } = appended.body as { version: { correctionId: string } };
    const path = `/${runId}/corrections/${version.correctionId}/approval`;
    const refused = await post(path, PREPARER);
    expect(refused.body).toMatchObject({
      code: 'payroll.self_approval_denied',
    });
    expect(refused.status).toBe(403);
    expect(db.__tables.payroll_correction_approvals).toHaveLength(0);
    await post(path, APPROVER).expect(201);
  });

  it('[D29-OWN-WORK] another preparer cannot open a linked version of the run and then approve it', async () => {
    const runId = await calculatedRun();
    raiseStoredTerms();
    await post(`/${runId}/source-changes`, OTHER_PREPARER).expect(403);
    expect(db.__tables.payroll_runs).toHaveLength(1);
    await post(`/${runId}/source-changes`, PREPARER).expect(201);
    expect(db.__tables.payroll_runs).toHaveLength(2);
  });

  it('[D29-CORRECTION-APPROVED] a correction of a run whose approval a source change ended is refused, and nothing is written', async () => {
    const runId = await calculatedRun();
    await post(`/${runId}/approvals`, APPROVER).expect(201);
    const appended = await post(`/${runId}/corrections`, PREPARER, {
      intentId: 'intent-stale-01',
      kind: 'OFF_CYCLE',
      deltaNet: '5.00',
    }).expect(201);
    const { version } = appended.body as { version: { correctionId: string } };
    raiseStoredTerms();
    await post(`/${runId}/source-changes`, PREPARER).expect(201);
    const refused = await post(
      `/${runId}/corrections/${version.correctionId}/approval`,
      APPROVER,
    );
    expect(refused.body).toMatchObject({ code: 'payroll.approval_stale' });
    expect(refused.status).toBe(409);
    expect(db.__tables.payroll_correction_approvals).toHaveLength(0);
  });
});
