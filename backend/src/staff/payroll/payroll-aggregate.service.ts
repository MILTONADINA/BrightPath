import { Injectable } from '@nestjs/common';
import { payrollAggregate } from './payroll-privacy';
import { PayrollProfileService } from './payroll-profile';
import {
  capabilitiesOf,
  findVisibleRun,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireEnabled,
} from './payroll-run-context';

/**
 * Payroll aggregates for one run (FR-028). Visibility is decided first: a run
 * outside the caller's tenant or school is a non-disclosing 404. The privacy
 * rules then deny another purpose, suppress small cohorts and refuse when the
 * approved disclosure threshold is absent. Only per-currency totals leave here.
 */
@Injectable()
export class PayrollAggregateService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
  ) {}

  async aggregates(actor: PayrollActor, runId: string, purpose: string) {
    const profile = this.profiles.current();
    requireEnabled(profile);
    const run = await findVisibleRun(this.store, actor, runId);
    if (!run.calculation) throw refuse(409, 'payroll.run_state_invalid');
    const outcome = payrollAggregate({
      requester: {
        tenantId: actor.tenantId,
        organizationId: run.organizationId,
        purpose,
        capabilities: capabilitiesOf(run, actor.principalId),
      },
      run: { tenantId: run.tenantId, organizationId: run.organizationId },
      lines: run.calculation.lines,
      minCohortSize: profile.disclosureMinCohort,
    });
    if (outcome.status === 'DENIED') {
      throw refuse(403, 'payroll.aggregate_denied');
    }
    if (outcome.status === 'REFUSED') throw refuse(422, outcome.code);
    return outcome;
  }
}
