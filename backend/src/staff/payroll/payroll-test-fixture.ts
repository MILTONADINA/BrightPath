import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import {
  DenyAllPayrollGrantSource,
  PAYROLL_GRANT_SOURCE,
  PayrollCapabilityGuard,
} from './payroll-capability.guard';
import { PayrollController } from '../payroll.controller';
import { PayrollPayslipController } from '../payroll.payslip.controller';
import { PayrollRecoveryController } from '../payroll.recovery.controller';
import { PayrollReturnController } from '../payroll.return.controller';
import { PayrollReconciliationController } from '../payroll.reconciliation.controller';
import { PayrollReconciliationService } from './payroll-reconciliation.service';
import { PayrollProviderEvidenceService } from './payroll-provider-evidence.service';
import { PayrollAggregateController } from '../payroll.aggregate.controller';
import { PayrollAggregateService } from './payroll-aggregate.service';
import { PayrollCorrectionController } from '../payroll.correction.controller';
import { PayrollCorrectionService } from './payroll-correction.service';
import { PAYROLL_STEP_UP_READER, PayrollStepUpGuard } from './payroll-step-up';
import {
  PAYROLL_PRINCIPAL_COUNTER,
  PayrollPrincipalLimitGuard,
} from './payroll-principal-limit';
import { ConfigService } from '@nestjs/config';
import { PayrollRecoveryService } from './payroll-recovery.service';
import { PayrollRunCreateDto } from '../dto/payroll.dto';
import { PayrollProfileService } from './payroll-profile';
import { PayrollPayeeVault } from './payroll-payee-vault';
import { EncryptionService } from '../../common/encryption.service';
import { PayrollSandboxStore, PayrollActor } from './payroll-run-context';
import { PayrollProviderEvidenceRepository } from './payroll-provider-evidence.repository';
import { PrismaService } from '../../prisma/prisma.service';
import { memoryPayrollPrisma } from './payroll-memory-prisma.fixture';
import { PayrollRunsReadController } from '../payroll.runs-read.controller';
import { PayrollDocumentsController } from '../payroll.documents.controller';
import { PayrollExportController } from '../payroll.export.controller';
import { PayrollRunReadService } from './payroll-run-read.service';
import { PayrollPayslipIssueService } from './payroll-payslip-issue.service';
import { PayrollRuleSet } from './payroll-policy';
import { PayrollRunService } from './payroll-run.service';
import { PayrollApprovalService } from './payroll-approval.service';
import { PayrollExportService } from './payroll-export.service';
import {
  PayrollBankFileAdapter,
  SandboxBankFileAdapter,
} from './payroll-bank-file.adapter';
import { PayrollPaymentService } from './payroll-payment.service';
import { PayrollPayslipService } from './payroll-payslip.service';
import { PAYROLL_SANDBOX_EVIDENCE_KEY } from './payroll-evidence';
import {
  PayrollInitiationAdapter,
  SandboxInitiationAdapter,
} from './payroll-initiation.adapter';

/** Test fixture: real controller and services over the sandbox store; guards stubbed. */
export const TENANT = 'tenant-a';
export const ORG = '11111111-1111-4111-8111-111111111111';
export const OTHER_ORG = '22222222-2222-4222-8222-222222222222';
export const PREPARER = 'prep-1';
export const APPROVER = 'appr-1';
export const EMP1_USER = 'user-emp-1';
export const EMP2_USER = 'user-emp-2';
export const RECOVERY = 'recover-1';

/** Staff record ids of the fixture school; their sort order is the cohort order. */
export const STAFF1 = 'e1111111-1111-4111-8111-111111111111';
export const STAFF2 = 'e2222222-2222-4222-8222-222222222222';
export const STAFF3 = 'e3333333-3333-4333-8333-333333333333';

/** Fixture setup only: current staff records of the fixture school. */
export function seedPayrollStaff(
  db: ReturnType<typeof memoryPayrollPrisma>,
  ids: readonly string[] = [STAFF1, STAFF2],
) {
  for (const id of ids) {
    if (db.__tables.staff.some((s) => s.id === id)) continue;
    db.__tables.staff.push({
      id,
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
    });
  }
}

/** One initiation intent for specs that create instructions (FR-016). */
export const INITIATE_BODY = { intentId: 'intent-initiate-01' };

export const PAYROLL_ENV = {
  PAYROLL_ENABLED: 'true',
  PAYROLL_EXPORT_ADMISSION_REF: 'owner-export-001:sandbox-fixture@v1',
  PAYROLL_APPROVED_PROFILE_REF: 'profile:za-sandbox@v1',
  PAYROLL_SEPARATION_OF_DUTIES: 'true',
  PAYROLL_PROVIDER_ENVIRONMENT: 'SANDBOX',
  [PAYROLL_SANDBOX_EVIDENCE_KEY]: 'sandbox-test-key',
};

/** Direct service/controller calls skip route guards; step-up is supplied on the request and actor. */
const freshStepUpReader = {
  latestReauthAt: () => Promise.resolve(new Date().toISOString()),
};

export interface PayrollFixture {
  controller: PayrollController;
  payslips: PayrollPayslipController;
  recovery: PayrollRecoveryController;
  returns: PayrollReturnController;
  reconciliation: PayrollReconciliationController;
  evidence: PayrollProviderEvidenceService;
  aggregates: PayrollAggregateController;
  corrections: PayrollCorrectionController;
  exports: PayrollExportService;
  runsRead: PayrollRunsReadController;
  documents: PayrollDocumentsController;
  bankExports: PayrollExportController;
  store: PayrollSandboxStore;
  /** The in-memory tables behind the durable store (spec inspection only). */
  db: ReturnType<typeof memoryPayrollPrisma>;
  req: (principalId: string, tenantId?: string) => RoleScopedRequest;
  actor: (principalId: string) => PayrollActor;
  restoreEnv: () => void;
}

/**
 * Spec double for the Prisma delegates behind every payroll table. The real
 * PayrollRunRepository and PayrollProviderEvidenceRepository run against it,
 * so their tenant/school predicates, unique keys (P2002), append-only
 * refusals and run compare-and-set are exercised. Production wires the real
 * PrismaService.
 */
export const memoryPrismaForEvidence = memoryPayrollPrisma;

/** Real EncryptionService, keyed for this process only when the environment has none. */
export function testEncryption(): EncryptionService {
  process.env.ENCRYPTION_KEY ??= 'x'.repeat(48);
  return new EncryptionService();
}

/** In-memory stand-in for PostgresThrottlerStorage (FR-032): counts hits per key. */
export function memoryPrincipalCounter() {
  const hits = new Map<string, number>();
  return {
    increment: (key: string) => {
      const totalHits = (hits.get(key) ?? 0) + 1;
      hits.set(key, totalHits);
      return Promise.resolve({ totalHits });
    },
  };
}

export async function createPayrollFixture(
  env: Record<string, string | undefined> = PAYROLL_ENV,
  initiation: PayrollInitiationAdapter = new SandboxInitiationAdapter(),
  /** Pass another fixture's `db` to prove state survives a fresh process/module. */
  sharedDb: ReturnType<typeof memoryPayrollPrisma> = memoryPayrollPrisma(),
): Promise<PayrollFixture> {
  const saved = Object.fromEntries(
    Object.keys(env).map((k) => [k, process.env[k]]),
  );
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const db = sharedDb;
  await seedPayrollPayees(db);
  seedPayrollStaff(db);
  const module: TestingModule = await Test.createTestingModule({
    controllers: [
      PayrollController,
      PayrollRecoveryController,
      PayrollReturnController,
      PayrollPayslipController,
      PayrollReconciliationController,
      PayrollAggregateController,
      PayrollCorrectionController,
      PayrollRunsReadController,
      PayrollDocumentsController,
      PayrollExportController,
    ],
    providers: [
      PayrollRunReadService,
      PayrollPayslipIssueService,
      PayrollRecoveryService,
      PayrollProfileService,
      PayrollPayeeVault,
      PayrollSandboxStore,
      PayrollRunService,
      PayrollApprovalService,
      PayrollExportService,
      { provide: PayrollBankFileAdapter, useClass: SandboxBankFileAdapter },
      PayrollPaymentService,
      { provide: PayrollInitiationAdapter, useValue: initiation },
      PayrollReconciliationService,
      PayrollProviderEvidenceService,
      PayrollProviderEvidenceRepository,
      { provide: PrismaService, useValue: db },
      PayrollAggregateService,
      PayrollCorrectionService,
      PayrollStepUpGuard,
      { provide: PAYROLL_STEP_UP_READER, useValue: freshStepUpReader },
      PayrollPrincipalLimitGuard,
      { provide: ConfigService, useValue: new ConfigService() },
      {
        provide: PAYROLL_PRINCIPAL_COUNTER,
        useValue: memoryPrincipalCounter(),
      },
      PayrollPayslipService,
      { provide: EncryptionService, useFactory: () => testEncryption() },
      PayrollCapabilityGuard,
      { provide: PAYROLL_GRANT_SOURCE, useClass: DenyAllPayrollGrantSource },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(PayrollCapabilityGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const scope = { tenantWide: false, organizationIds: [ORG] };
  const req = (principalId: string, tenantId = TENANT) =>
    ({
      user: { sub: principalId, tenant_id: tenantId },
      organizationScope: scope,
      payrollStepUpAt: new Date().toISOString(),
    }) as RoleScopedRequest;
  return {
    controller: module.get(PayrollController),
    payslips: module.get(PayrollPayslipController),
    recovery: module.get(PayrollRecoveryController),
    returns: module.get(PayrollReturnController),
    reconciliation: module.get(PayrollReconciliationController),
    evidence: module.get(PayrollProviderEvidenceService),
    aggregates: module.get(PayrollAggregateController),
    corrections: module.get(PayrollCorrectionController),
    exports: module.get(PayrollExportService),
    runsRead: module.get(PayrollRunsReadController),
    documents: module.get(PayrollDocumentsController),
    bankExports: module.get(PayrollExportController),
    store: module.get(PayrollSandboxStore),
    db,
    req,
    actor: (principalId: string) => ({
      tenantId: TENANT,
      principalId,
      organizationScope: scope,
      stepUpAt: new Date().toISOString(),
    }),
    restoreEnv: () => {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    },
  };
}

const RULE_SET: PayrollRuleSet = {
  id: 'rs-za-2026',
  organizationId: ORG,
  countryCode: 'ZA',
  currency: 'ZAR',
  status: 'APPROVED',
  effectiveFrom: '2026-01-01',
  effectiveTo: '2026-12-31',
  provenanceRef: 'authority:sandbox-fixture@v1',
  rounding: { minorUnits: 2, mode: 'HALF_EVEN' },
  coveredKinds: ['EARNING', 'DEDUCTION', 'TAX', 'CONTRIBUTION'],
  rules: [
    { id: 'tax-1', kind: 'TAX', rate: '0.1000', flatAmount: null },
    { id: 'ded-1', kind: 'DEDUCTION', rate: null, flatAmount: '5.00' },
    { id: 'con-1', kind: 'CONTRIBUTION', rate: '0.0500', flatAmount: null },
  ],
};

/**
 * A run for one pay period. The durable store keeps one version-1 run per
 * school and period (unique key), so a spec that freezes two independent runs
 * passes a different period for the second.
 */
export function createRunDto(
  period: { start: string; end: string } = {
    start: '2026-11-01',
    end: '2026-11-30',
  },
): PayrollRunCreateDto {
  const member = (employeeId: string, userId: string, amount: string) => ({
    employeeId,
    employmentVersionId: `emp-ver-${employeeId}`,
    compensationVersionId: `comp-ver-${employeeId}`,
    payeeAccountId: payrollTestPayeeId(employeeId),
    inputsDigest: `sha256:inputs-${employeeId}`,
    userId,
    base: { amount, currency: 'ZAR' },
    adjustments: [],
  });
  return {
    organizationId: ORG,
    countryCode: 'ZA',
    currency: 'ZAR',
    periodStart: period.start,
    periodEnd: period.end,
    ruleSets: [RULE_SET],
    members: [
      member('emp-1', EMP1_USER, '1000.00'),
      member('emp-2', EMP2_USER, '2000.00'),
    ],
    grants: [
      {
        principalId: APPROVER,
        capabilities: [
          'payroll.approve',
          'payroll.export',
          'payroll.aggregate.read',
        ],
      },
      { principalId: RECOVERY, capabilities: ['payroll.recovery'] },
    ],
  };
}

export function payrollTestPayeeId(
  employeeId: string,
  suffix = '7777',
): string {
  const digit =
    employeeId === 'emp-1' ? 'a' : employeeId === 'emp-2' ? 'b' : 'c';
  return `${digit.repeat(8)}-${digit.repeat(4)}-4${digit.repeat(3)}-8${digit.repeat(3)}-${digit.repeat(8)}${suffix}`;
}

/** Fixture setup only: legitimate pre-existing payees, not an application writer. */
export function seedPayrollPayees(
  db: ReturnType<typeof memoryPayrollPrisma>,
  members = createRunDto().members,
) {
  const vault = new PayrollPayeeVault(testEncryption());
  for (const member of members) {
    const exists = db.__tables.payroll_payee_accounts.some(
      (p) => p.id === member.payeeAccountId,
    );
    if (!exists)
      db.__tables.payroll_payee_accounts.push({
        id: member.payeeAccountId,
        tenant_id: TENANT,
        organization_id: ORG,
        employee_id: member.employeeId,
        encrypted_account: vault.seal(
          `payee-acct-${member.employeeId}-${member.payeeAccountId.slice(-4)}`,
        ),
        verified_at: null,
        effective_from: new Date('2026-01-01'),
      });
  }
  return Promise.resolve();
}
