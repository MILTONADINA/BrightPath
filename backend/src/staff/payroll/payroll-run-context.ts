import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  type ActorOrganizationScope,
  scopeCoversOrganization,
} from '../../common/organization-scope.helper';
import { PayrollApproval, PayrollRunRef } from './payroll-approval';
import { type PayrollRunVersion } from './payroll-corrections';
import { assertFreshStepUp } from './payroll-access';
import { isApprovalCurrent } from './payroll-approval';
import {
  PayrollCalculationResult,
  PayrollMemberInput,
} from './payroll-calculation';
import { PayrollCohortMember, PayrollSnapshot } from './payroll-cohort';
import { PayrollRunStatus } from './payroll-documents';
import { PaymentLedger } from './payroll-payment';
import { PayrollRuleSet } from './payroll-policy';
import { assertPayrollEnabled } from './payroll-profile-gate';
import { PayrollRuntimeProfile } from './payroll-profile';
import { PayrollPayeeVault } from './payroll-payee-vault';
import { PrismaService } from '../../prisma/prisma.service';
import { PayrollRunRepository } from './payroll-run.repository';
import { PayrollPayslipRecords } from './payroll-payslip.repository';

/** Member as frozen into a run: cohort identity plus the sandbox pay inputs. */
export interface PayrollRunMember extends PayrollCohortMember {
  userId: string | null;
  base: { amount: string; currency: string };
  adjustments: PayrollMemberInput['adjustments'];
}

export interface StoredBankExport {
  exportId: string;
  runId: string;
  runVersion: number;
  purpose: string;
  currency: string;
  employeeCount: number;
  contentDigest: string;
  bytes: string;
  /** Body intent_id of the generation request; a replay returns this export (FR-004). */
  intentId?: string | null;
  createdBy?: string;
}

/** A reconciliation decision, recorded beside the ledger fact it appended (FR-017). */
export interface StoredReconciliation {
  reconciliationId: string;
  instructionId: string;
  outcome: 'SETTLED' | 'RETURNED';
  providerEvidenceId: string;
  recordedBy: string;
}

export interface StoredPayrollRun {
  id: string;
  tenantId: string;
  organizationId: string;
  countryCode: string;
  currency: string;
  preparerId: string;
  snapshot: PayrollSnapshot;
  members: PayrollRunMember[];
  ruleSet: PayrollRuleSet;
  grants: Record<string, string[]>;
  status: PayrollRunStatus;
  calculation: PayrollCalculationResult | null;
  approvals: PayrollApproval[];
  ledgers: PaymentLedger[];
  exports: StoredBankExport[];
  /** One intent per run for initiation (FR-016); a different intent is refused. */
  initiationIntentId?: string | null;
  /** Linked correction versions appended after the original (FR-007). */
  versions?: PayrollRunVersion[];
  /** Kind of each correction by correction id, recorded with the version. */
  correctionKinds?: Record<string, string>;
  reconciliations?: StoredReconciliation[];
  /** Separation-of-duties policy frozen with the run (FR-001); bound by the DB trigger. */
  separationRequired?: boolean;
  /** Run-level compare-and-set token; absent only before the first save. */
  revision?: number;
}

export interface PayrollActor {
  tenantId: string;
  principalId: string;
  organizationScope: ActorOrganizationScope;
  /** ISO time of the caller's latest re-authentication in this session (FR-032). */
  stepUpAt?: string | null;
}

/** Tenant plus the explicit leaf schools a read may touch (ADR-006). */
export interface PayrollReadScope {
  tenantId: string;
  organizationIds: readonly string[];
}

const UUID_SHAPE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Run, export and payslip ids are UUIDs; anything else is simply not found. */
export function isPayrollUuid(value: string): boolean {
  return UUID_SHAPE.test(value);
}

/**
 * The explicit leaf schools of the actor. A tenant-wide (group-root) scope
 * never implies leaf payroll access, so it yields no school at all.
 */
export function payrollReadScope(actor: PayrollActor): PayrollReadScope {
  const scope = actor.organizationScope;
  const organizationIds =
    scope && !scope.tenantWide ? [...(scope.organizationIds ?? [])] : [];
  return { tenantId: actor.tenantId, organizationIds };
}

/**
 * Durable payroll run store (FR-005, FR-007, FR-009, FR-010, FR-016, FR-027).
 * The class keeps its historical name so module registrations still resolve;
 * it is no longer process-local. Every read and write goes through
 * PayrollRunRepository, which predicates tenant_id and organization_id on
 * every query (service_role bypasses RLS), appends facts only, and seals payee
 * accounts, bank-file bytes and payslip documents. It is reachable only behind
 * the payroll profile gate, except for restricted recovery reads (FR-018).
 */
@Injectable()
export class PayrollSandboxStore {
  readonly repository: PayrollRunRepository;
  readonly payslips: PayrollPayslipRecords;

  constructor(prisma: PrismaService, vault: PayrollPayeeVault) {
    this.repository = new PayrollRunRepository(prisma, vault);
    this.payslips = new PayrollPayslipRecords(prisma, vault);
  }

  /** Persist one run's new facts and state in one transaction with its audit rows. */
  async put(run: StoredPayrollRun, actorId: string): Promise<StoredPayrollRun> {
    const [saved] = await this.repository.save([run], actorId);
    return saved;
  }

  /** Persist several runs atomically (a superseded version and its successor). */
  putAll(
    runs: StoredPayrollRun[],
    actorId: string,
  ): Promise<StoredPayrollRun[]> {
    return this.repository.save(runs, actorId);
  }

  find(
    scope: PayrollReadScope,
    runId: string,
  ): Promise<StoredPayrollRun | null> {
    if (!isPayrollUuid(runId) || scope.organizationIds.length === 0) {
      return Promise.resolve(null);
    }
    return this.repository.find(scope, runId);
  }

  /** The at-rest form of a run's payee accounts; diagnostic, never plaintext. */
  sealedPayees(scope: PayrollReadScope, runId: string): Promise<string[]> {
    if (!isPayrollUuid(runId) || scope.organizationIds.length === 0) {
      return Promise.resolve([]);
    }
    return this.repository.sealedPayees(scope, runId);
  }
}

/** Fail closed with a non-disclosing 404 when the run is outside scope. */
export async function findVisibleRun(
  store: PayrollSandboxStore,
  actor: PayrollActor,
  runId: string,
): Promise<StoredPayrollRun> {
  const run = await store.find(payrollReadScope(actor), runId);
  if (
    !run ||
    !scopeCoversOrganization(actor.organizationScope, run.organizationId)
  ) {
    throw new NotFoundException({ code: 'NOT_FOUND' });
  }
  return run;
}

export function requireEnabled(profile: PayrollRuntimeProfile): void {
  const gate = assertPayrollEnabled(profile);
  if (!gate.ok) {
    throw new ForbiddenException({ code: gate.code });
  }
}

/** Refusals carry a stable code and no protected payroll values. */
export function refuse(
  status: 403 | 409 | 422,
  code: string,
  details: Record<string, unknown> = {},
): HttpException {
  const body = { code, ...details };
  if (status === 403) return new ForbiddenException(body);
  if (status === 409) return new ConflictException(body);
  return new UnprocessableEntityException(body);
}

/** FR-032: approval, initiation and export need a step-up within 15 minutes. */
export function requireFreshStepUp(actor: PayrollActor): void {
  const gate = assertFreshStepUp({
    authenticatedAt: actor.stepUpAt ?? null,
    now: new Date().toISOString(),
  });
  if (!gate.ok) throw refuse(403, gate.code);
}

export function runRef(run: StoredPayrollRun): PayrollRunRef | null {
  if (!run.calculation) return null;
  return {
    id: run.id,
    version: run.snapshot.version,
    cohortDigest: run.snapshot.cohortDigest,
    calculationDigest: run.calculation.contentDigest,
  };
}

export function hasCurrentApproval(run: StoredPayrollRun): boolean {
  const ref = runRef(run);
  return ref !== null && run.approvals.some((a) => isApprovalCurrent(a, ref));
}

export function capabilitiesOf(
  run: StoredPayrollRun,
  principalId: string,
): string[] {
  return run.grants[principalId] ?? [];
}
