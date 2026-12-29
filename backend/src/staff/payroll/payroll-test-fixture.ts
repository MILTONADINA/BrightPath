import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { payrollDigest } from './payroll-digest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { storedPayrollAuthority } from './payroll-authority.spec-helper';
import { PayrollRunAuthority } from './payroll-run-authority';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import {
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
      // The account each fixture person signs in with (D29-SELF-ID).
      user_id: id === STAFF1 ? EMP1_USER : id === STAFF2 ? EMP2_USER : null,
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
  controller: ScenarioController;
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
  authority: ReturnType<typeof storedPayrollAuthority>;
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

/** What the fixture school stored: who it named and what it granted. */
export function fixtureAuthority() {
  const authority = storedPayrollAuthority();
  authority.name(ORG, APPROVER);
  authority.grant(
    ORG,
    APPROVER,
    'payroll.approve',
    'payroll.export',
    'payroll.aggregate.read',
  );
  authority.grant(ORG, RECOVERY, 'payroll.recovery');
  const providers = [
    { provide: PAYROLL_GRANT_SOURCE, useValue: authority.grants },
    { provide: NamedApproverService, useValue: authority.approvers },
    PayrollRunAuthority,
  ];
  return { authority, providers };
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
  const { authority, providers } = fixtureAuthority();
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
      ...providers,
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
    controller: storingController(module.get(PayrollController), db),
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
    authority,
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

/**
 * The controller a direct-call spec uses: it stores the scenario's records
 * first, then makes the real call with the scope-only request.
 */
function storingController(
  real: PayrollController,
  db: ReturnType<typeof memoryPayrollPrisma>,
): ScenarioController {
  const controller = Object.create(real) as ScenarioController;
  controller.createRun = (req, scenario) => {
    seedStoredPayroll(db, scenario, req.user.tenant_id);
    return real.createRun(req, runRequest(scenario));
  };
  controller.sourceChange = async (req, runId, next) => {
    const run = db.__tables.payroll_runs.find((row) => row.id === runId);
    // An unknown or other-tenant run stores nothing; the real call refuses it.
    if (run && run.tenant_id === req.user.tenant_id) {
      seedStoredPayroll(
        db,
        {
          ...createRunDto(),
          organizationId: run.organization_id as string,
          ruleSets: db.__tables.payroll_rule_sets
            .filter((row) => row.id === run.rule_set_id)
            .map((row) => row.document as PayrollRuleSet),
          members: next.members,
        },
        run.tenant_id as string,
      );
    }
    return real.sourceChange(req, runId);
  };
  return controller;
}

export type ScenarioController = Omit<
  PayrollController,
  'createRun' | 'sourceChange'
> & {
  createRun(
    req: RoleScopedRequest,
    scenario: PayrollScenario,
  ): ReturnType<PayrollController['createRun']>;
  sourceChange(
    req: RoleScopedRequest,
    runId: string,
    next: { members: PayrollScenarioMember[] },
  ): ReturnType<PayrollController['sourceChange']>;
};

const approval = () => ({
  approved_by: 'records-approver',
  approved_at: new Date('2026-01-02T00:00:00Z'),
});

const asDate = (value: string) => new Date(`${value}T00:00:00.000Z`);

/**
 * D29-STORED-FIGURES test arrangement: store the scenario's rule sets and pay
 * terms as approved records of its school. What the scenario no longer holds
 * loses its approval, so the school's approved records are exactly the
 * scenario's. No product route writes either record yet.
 */
export function seedStoredPayroll(
  db: ReturnType<typeof memoryPayrollPrisma>,
  scenario: PayrollScenario,
  tenantId: string = TENANT,
): void {
  const school = {
    tenant_id: tenantId,
    organization_id: scenario.organizationId,
  };
  const inSchool = (row: Record<string, unknown>) =>
    row.tenant_id === tenantId &&
    row.organization_id === scenario.organizationId;
  const ruleRows = db.__tables.payroll_rule_sets;
  for (const row of ruleRows.filter(inSchool)) row.approved_at = null;
  for (const rs of scenario.ruleSets) {
    const digest = payrollDigest(rs);
    const same = ruleRows.find(
      (row) => inSchool(row) && row.content_digest === digest,
    );
    if (same) Object.assign(same, approval());
    else
      ruleRows.push({
        ...school,
        ...approval(),
        id: randomUUID(),
        country_code: rs.countryCode,
        currency: rs.currency,
        version: rs.id,
        status: rs.status,
        effective_from: asDate(rs.effectiveFrom),
        effective_to: rs.effectiveTo ? asDate(rs.effectiveTo) : null,
        provenance_ref: rs.provenanceRef,
        rounding_policy: rs.rounding
          ? `${rs.rounding.mode}:${rs.rounding.minorUnits}`
          : null,
        document: JSON.parse(JSON.stringify(rs)) as object,
        content_digest: digest,
      });
  }
  const terms = db.__tables.payroll_pay_terms;
  const kept = new Set<object>();
  for (const m of scenario.members) {
    const document = JSON.parse(
      JSON.stringify({
        base: m.base,
        adjustments: m.adjustments,
        source: m.inputsDigest,
      }),
    ) as object;
    const digest = payrollDigest(document);
    let row = terms.find(
      (r) =>
        inSchool(r) &&
        !kept.has(r) &&
        r.employee_id === m.employeeId &&
        r.employment_version_id === m.employmentVersionId &&
        r.content_digest === digest,
    );
    if (row) Object.assign(row, approval());
    else {
      const taken = terms.some((r) => r.id === m.compensationVersionId);
      row = {
        ...school,
        ...approval(),
        id: taken ? randomUUID() : m.compensationVersionId,
        employee_id: m.employeeId,
        employment_version_id: m.employmentVersionId,
        effective_from: asDate('2026-01-01'),
        effective_to: null,
        document,
        content_digest: digest,
      };
      terms.push(row);
    }
    kept.add(row);
  }
  for (const row of terms.filter(inSchool)) {
    if (!kept.has(row)) row.approved_at = null;
  }
}

export const RULE_SET: PayrollRuleSet = {
  id: 'rs-za-2026',
  organizationId: ORG,
  countryCode: 'ZA',
  currency: 'ZAR',
  status: 'APPROVED',
  effectiveFrom: '2026-01-01',
  effectiveTo: '2026-12-31',
  provenanceRef: 'authority:sandbox-fixture@v1',
  payFrequency: 'MONTHLY',
  rounding: { minorUnits: 2, mode: 'HALF_EVEN' },
  coveredKinds: ['EARNING', 'DEDUCTION', 'TAX', 'CONTRIBUTION'],
  rules: [
    { id: 'tax-1', kind: 'TAX', rate: '0.1000', flatAmount: null },
    { id: 'ded-1', kind: 'DEDUCTION', rate: null, flatAmount: '5.00' },
    { id: 'con-1', kind: 'CONTRIBUTION', rate: '0.0500', flatAmount: null },
  ],
};

/** One member's stored pay terms, as a scenario states them. */
export interface PayrollScenarioMember {
  employeeId: string;
  employmentVersionId: string;
  compensationVersionId: string;
  inputsDigest: string;
  userId?: string | null;
  base: { amount: string; currency: string };
  adjustments: { id: string; amount: string; currency: string }[];
}

/**
 * What one school has stored for one pay period. `seedStoredPayroll` stores it;
 * the run request itself names only the school and the period.
 */
export interface PayrollScenario {
  organizationId: string;
  countryCode: string;
  currency: string;
  periodStart: string;
  periodEnd: string;
  ruleSets: PayrollRuleSet[];
  members: PayrollScenarioMember[];
}

/**
 * What a bank signs for a return (D29-RETURN-BOUND): the id, employee, amount
 * and currency of the stored instruction. An unknown one signs the ids alone.
 */
export function returnStatement(
  db: ReturnType<typeof memoryPayrollPrisma>,
  returnId: string,
  instructionId: string,
): string {
  const row = db.__tables.payroll_instructions.find(
    (i) => i.instruction_id === instructionId || i.id === instructionId,
  );
  const bound = row
    ? `:${String(row.employee_id)}:${String(row.amount_text)}:${String(row.currency)}`
    : '';
  return `return:${returnId}:${instructionId}${bound}`;
}

/** The whole run request (D29-STORED-FIGURES). */
export function runRequest(scenario: PayrollScenario): PayrollRunCreateDto {
  const { organizationId, periodStart, periodEnd } = scenario;
  return { organizationId, periodStart, periodEnd };
}

/**
 * A scenario for one pay period. The durable store keeps one version-1 run per
 * school and period (unique key), so a spec that freezes two independent runs
 * passes a different period for the second.
 */
export function createRunDto(
  period: { start: string; end: string } = {
    start: '2026-11-01',
    end: '2026-11-30',
  },
): PayrollScenario {
  const member = (employeeId: string, userId: string, amount: string) => ({
    employeeId,
    employmentVersionId: `emp-ver-${employeeId}`,
    compensationVersionId: `comp-ver-${employeeId}`,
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
      member(STAFF1, EMP1_USER, '1000.00'),
      member(STAFF2, EMP2_USER, '2000.00'),
    ],
  };
}
