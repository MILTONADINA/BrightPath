import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import { PayrollRunCreateDto } from '../dto/payroll.dto';
import {
  invalidateApproval,
  PAYROLL_CAPABILITY_MISSING,
} from './payroll-approval';
import {
  detectSourceChange,
  freezeCohort,
  openLinkedVersion,
} from './payroll-cohort';
import { calculatePayroll } from './payroll-calculation';
import { PayrollProfileService } from './payroll-profile';
import {
  findVisibleRun,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireEnabled,
  StoredPayrollRun,
} from './payroll-run-context';
import {
  PAYROLL_NON_EFFECTS,
  PayrollRunSummary,
  summarizeRun,
  toCalcMember,
} from './payroll-run-view';

@Injectable()
export class PayrollRunService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
  ) {}

  async createRun(
    actor: PayrollActor,
    dto: PayrollRunCreateDto,
  ): Promise<PayrollRunSummary> {
    const profile = this.profiles.current();
    requireEnabled(profile);
    if (!scopeCoversOrganization(actor.organizationScope, dto.organizationId)) {
      throw refuse(403, 'payroll.school_scope_denied');
    }
    const runId = randomUUID();
    const scope = {
      tenantId: actor.tenantId,
      organizationId: dto.organizationId,
    };
    // D29-STORED-FIGURES: the request names school and period; no figure.
    const members = await this.store.repository.resolveMembers(
      scope,
      await this.store.sources.members(scope, dto),
    );
    const frozen = freezeCohort({
      runId,
      version: 1,
      parentRunId: null,
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
      members,
    });
    if (!frozen.ok) throw refuse(422, frozen.code);
    const ruleSet = await this.store.sources.ruleSet(scope, dto);
    const run: StoredPayrollRun = {
      id: runId,
      tenantId: actor.tenantId,
      organizationId: dto.organizationId,
      countryCode: ruleSet.countryCode,
      currency: ruleSet.currency,
      preparerId: actor.principalId,
      snapshot: frozen.snapshot,
      members,
      ruleSet,
      status: 'FROZEN',
      calculation: null,
      approvals: [],
      ledgers: [],
      exports: [],
      separationRequired: true, // D29-OWN-WORK
    };
    const saved = await this.store.put(run, actor.principalId);
    return summarizeRun(saved);
  }

  async calculate(actor: PayrollActor, runId: string) {
    requireEnabled(this.profiles.current());
    const run = await findVisibleRun(this.store, actor, runId);
    if (run.status !== 'FROZEN' && run.status !== 'CALCULATED') {
      throw refuse(409, 'payroll.run_state_invalid');
    }
    const outcome = calculatePayroll({
      cohortDigest: run.snapshot.cohortDigest,
      cohortVersion: run.snapshot.version,
      ruleSet: run.ruleSet,
      members: run.members.map(toCalcMember),
      period: run.snapshot,
    });
    if (!outcome.ok)
      throw refuse(422, outcome.code, { issues: outcome.issues });
    // FR-011: a replay over the same frozen inputs yields the same digest; nothing new is stored.
    const replay =
      run.calculation?.contentDigest === outcome.result.contentDigest;
    const next: StoredPayrollRun = replay
      ? run
      : await this.store.put(
          { ...run, status: 'CALCULATED', calculation: outcome.result },
          actor.principalId,
        );
    return {
      run: summarizeRun(next),
      result: outcome.result,
      effects: PAYROLL_NON_EFFECTS,
    };
  }

  /** FR-002: a source change invalidates approvals and opens a linked version. */
  async sourceChange(actor: PayrollActor, runId: string) {
    requireEnabled(this.profiles.current());
    const run = await findVisibleRun(this.store, actor, runId);
    if (run.preparerId !== actor.principalId) {
      throw refuse(403, PAYROLL_CAPABILITY_MISSING); // D29-OWN-WORK: one preparer
    }
    if (run.status === 'CLOSED') {
      // A superseded version cannot fork a second linked successor.
      throw refuse(409, 'payroll.run_state_invalid');
    }
    const members = await this.store.repository.resolveMembers(
      run,
      await this.store.sources.members(run, run.snapshot),
    );
    const change = detectSourceChange(run.snapshot, members);
    if (!change.changed) {
      return {
        changed: false as const,
        change,
        invalidatedApprovals: 0,
        supersededRunId: null,
        run: null,
      };
    }
    const linked = openLinkedVersion(run.snapshot, randomUUID(), members);
    if (!linked.ok) throw refuse(422, linked.code);
    const invalidatedApprovals = run.approvals.filter(
      (a) => a.status === 'APPROVED',
    ).length;
    // Close the predecessor and invalidate approvals so it cannot export again.
    const superseded: StoredPayrollRun = {
      ...run,
      status: 'CLOSED',
      approvals: run.approvals.map((a) =>
        a.status === 'APPROVED' ? invalidateApproval(a) : a,
      ),
    };
    const successor: StoredPayrollRun = {
      ...run,
      id: linked.snapshot.runId,
      snapshot: linked.snapshot,
      members,
      status: 'FROZEN',
      calculation: null,
      approvals: [],
      ledgers: [],
      exports: [],
      versions: [],
      correctionKinds: {},
      reconciliations: [],
      initiationIntentId: null,
      revision: undefined,
    };
    // The superseded version and its linked successor commit in one transaction.
    await this.store.putAll([superseded, successor], actor.principalId);
    return {
      changed: true as const,
      change,
      invalidatedApprovals,
      supersededRunId: run.id,
      run: summarizeRun(successor),
    };
  }
}
