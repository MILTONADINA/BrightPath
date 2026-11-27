import { Injectable } from '@nestjs/common';
import {
  approveRun,
  PAYROLL_CAPABILITY_MISSING,
  PAYROLL_SELF_APPROVAL_DENIED,
} from './payroll-approval';
import {
  PayrollProfileService,
  PayrollRuntimeProfile,
} from './payroll-profile';
import {
  capabilitiesOf,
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
  ) {}

  /**
   * FR-001 / FR-002: a second authorized approver binds the exact cohort and
   * calculation digests. The preparer cannot approve under the profile policy.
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
    const outcome = approveRun(
      {
        run: ref,
        preparerId: run.preparerId,
        approverId: actor.principalId,
        approverCapabilities: capabilitiesOf(run, actor.principalId),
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
