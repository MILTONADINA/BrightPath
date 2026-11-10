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
import { PayrollProviderEvidenceRow } from './payroll-provider-evidence';
import { PayrollRuleSet } from './payroll-policy';
import { assertPayrollEnabled } from './payroll-profile-gate';
import { PayrollRuntimeProfile } from './payroll-profile';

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
  /** Linked correction versions appended after the original (FR-007). */
  versions?: PayrollRunVersion[];
  /** Append-only sandbox provider evidence rows (FR-008, FR-017, FR-021). */
  providerEvidence?: PayrollProviderEvidenceRow[];
}

export interface PayrollActor {
  tenantId: string;
  principalId: string;
  organizationScope: ActorOrganizationScope;
  /** ISO time of the caller's latest re-authentication in this session (FR-032). */
  stepUpAt?: string | null;
}

/**
 * Sandbox run adapter: process-local and NOT durable. No Prisma model or
 * migration exists yet; this adapter is only reachable through the profile
 * gate, which refuses unless payroll is explicitly enabled.
 */
@Injectable()
export class PayrollSandboxStore {
  private readonly runs = new Map<string, StoredPayrollRun>();

  put(run: StoredPayrollRun): void {
    this.runs.set(`${run.tenantId}:${run.id}`, run);
  }

  find(tenantId: string, runId: string): StoredPayrollRun | null {
    return this.runs.get(`${tenantId}:${runId}`) ?? null;
  }
}

/** Fail closed with a non-disclosing 404 when the run is outside scope. */
export function findVisibleRun(
  store: PayrollSandboxStore,
  actor: PayrollActor,
  runId: string,
): StoredPayrollRun {
  const run = store.find(actor.tenantId, runId);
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
