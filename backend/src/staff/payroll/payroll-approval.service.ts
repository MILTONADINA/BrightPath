import { Injectable } from '@nestjs/common';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PAYROLL_APPROVER_FAMILY } from './payroll-run-authority';
import {
  approveRun,
  PAYROLL_CAPABILITY_APPROVE,
  PAYROLL_CAPABILITY_MISSING,
  PAYROLL_SELF_APPROVAL_DENIED,
} from './payroll-approval';
import {
  PayrollProfileService,
  PayrollRuntimeProfile,
} from './payroll-profile';
import {
  findVisibleRun,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireEnabled,
  requireFreshStepUp,
  runRef,
  StoredPayrollRun,
} from './payroll-run-context';

@Injectable()
export class PayrollApprovalService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
    private readonly approvers: NamedApproverService,
  ) {}

  /**
   * FR-001 / FR-002: a second authorized approver binds the exact cohort and
   * calculation digests. The preparer cannot approve under the profile policy.
   * D29-APPROVER: the approver is one the stored run's school named, asked
   * again inside the transaction that records the approval.
   */
  async approve(actor: PayrollActor, runId: string) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    requireFreshStepUp(actor);
    const run = await findVisibleRun(this.store, actor, runId);
    const ref = runRef(run);
    if (!ref || (run.status !== 'CALCULATED' && run.status !== 'APPROVED')) {
      throw refuse(409, 'payroll.run_state_invalid');
    }
    const school = run.organizationId;
    await this.approvers.requireNamedApprover(
      school,
      PAYROLL_APPROVER_FAMILY,
      actor.principalId,
    );
    const outcome = approveRun(
      {
        run: ref,
        preparerId: run.preparerId,
        approverId: actor.principalId,
        approverCapabilities: [PAYROLL_CAPABILITY_APPROVE],
        policy: { separationOfDuties: separationPolicy(profile, run) },
        approvedAt: new Date().toISOString(),
      },
      run.approvals,
    );
    if (!outcome.ok) {
      const forbidden =
        outcome.code === PAYROLL_SELF_APPROVAL_DENIED ||
        outcome.code === PAYROLL_CAPABILITY_MISSING;
      throw refuse(forbidden ? 403 : 422, outcome.code);
    }
    if (!outcome.replay) {
      await this.store.put(
        {
          ...run,
          status: 'APPROVED',
          approvals: [...run.approvals, outcome.approval],
        },
        actor.principalId,
        (tx) =>
          this.approvers.requireNamedApproverInTransaction(
            tx,
            actor.tenantId,
            school,
            PAYROLL_APPROVER_FAMILY,
            actor.principalId,
          ),
      );
    }
    return { approval: outcome.approval, replay: outcome.replay };
  }
}

/**
 * The stricter of the current profile and the policy frozen with the run: a
 * profile relaxed after the freeze never admits a self-approval the run's row
 * (and its database trigger) forbids. A missing profile policy still refuses.
 */
function separationPolicy(
  profile: PayrollRuntimeProfile,
  run: StoredPayrollRun,
): boolean | undefined {
  if (profile.separationOfDuties === undefined) return undefined;
  return profile.separationOfDuties || run.separationRequired === true;
}
