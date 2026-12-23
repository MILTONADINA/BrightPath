import { payrollSecondFactor } from './payroll-capability.guard';
import { ForbiddenException } from '@nestjs/common';
import { PayrollMemberDto } from '../dto/payroll.dto';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { NO_STAFF_ORGANIZATION_SCOPE } from '../staff-organization-scope.helper';
import { PayrollMemberInput } from './payroll-calculation';
import {
  PayrollActor,
  PayrollRunMember,
  StoredPayrollRun,
} from './payroll-run-context';

/** FR-012: calculation has no approval, payslip, export, instruction or settlement effect. */
export const PAYROLL_NON_EFFECTS = Object.freeze({
  approved: false,
  payslipIssued: false,
  exportIssued: false,
  providerInstructed: false,
  wageSettled: false,
});

export interface PayrollRunSummary {
  runId: string;
  version: number;
  status: StoredPayrollRun['status'];
  cohortDigest: string;
  calculationDigest: string | null;
  memberCount: number;
}

export function summarizeRun(run: StoredPayrollRun): PayrollRunSummary {
  return {
    runId: run.id,
    version: run.snapshot.version,
    status: run.status,
    cohortDigest: run.snapshot.cohortDigest,
    calculationDigest: run.calculation?.contentDigest ?? null,
    memberCount: run.members.length,
  };
}

export function normalizeMember(m: PayrollMemberDto): PayrollRunMember {
  return {
    employeeId: m.employeeId,
    employmentVersionId: m.employmentVersionId,
    compensationVersionId: m.compensationVersionId,
    inputsDigest: m.inputsDigest,
    userId: m.userId ?? null,
    // An explicit null is the same missing input as an absent one (never a zero).
    base: {
      amount: m.base.amount ?? undefined,
      currency: m.base.currency ?? undefined,
    },
    adjustments: m.adjustments.map((a) => ({
      id: a.id,
      amount: a.amount ?? undefined,
      currency: a.currency ?? undefined,
    })),
  };
}

export function toCalcMember(m: PayrollRunMember): PayrollMemberInput {
  return { employeeId: m.employeeId, base: m.base, adjustments: m.adjustments };
}

export function actorFromRequest(
  req: RoleScopedRequest & { payrollStepUpAt?: string | null },
): PayrollActor {
  const tenantId = req.user?.tenant_id;
  const principalId = req.user?.sub;
  if (!tenantId || !principalId) {
    throw new ForbiddenException({ code: 'payroll.identity_missing' });
  }
  return {
    tenantId,
    principalId,
    organizationScope: req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    stepUpAt: req.payrollStepUpAt ?? null,
    secondFactorVerified: payrollSecondFactor(req),
  };
}
