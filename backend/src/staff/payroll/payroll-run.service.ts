import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import {
  PayrollRunCreateDto,
  PayrollSourceChangeDto,
} from '../dto/payroll.dto';
import { invalidateApproval } from './payroll-approval';
import {
  detectSourceChange,
  freezeCohort,
  openLinkedVersion,
} from './payroll-cohort';
import { calculatePayroll } from './payroll-calculation';
import { resolvePayrollRuleSet } from './payroll-policy';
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
  normalizeMember,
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
    const members = await this.store.repository.resolveMembers(
      { tenantId: actor.tenantId, organizationId: dto.organizationId },
      dto.members.map(normalizeMember),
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
    const resolved = resolvePayrollRuleSet(dto.ruleSets, {
      organizationId: dto.organizationId,
      countryCode: dto.countryCode,
      currency: dto.currency,
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
    });
    if (!resolved.ok) {
      throw refuse(422, resolved.code, {
        gaps: resolved.gaps,
        manualRecovery: resolved.manualRecovery,
      });
    }
    const grants = Object.fromEntries(
      dto.grants.map((g) => [g.principalId, [...g.capabilities]]),
    );
    const run: StoredPayrollRun = {
      id: runId,
      tenantId: actor.tenantId,
      organizationId: dto.organizationId,
      countryCode: dto.countryCode,
      currency: dto.currency,
      preparerId: actor.principalId,
      snapshot: frozen.snapshot,
      members,
      ruleSet: resolved.ruleSet,
      grants,
      status: 'FROZEN',
      calculation: null,
      approvals: [],
      ledgers: [],
      exports: [],
      // FR-001: the policy in force at freeze is bound to the run row; unset means required.
      separationRequired: profile.separationOfDuties !== false,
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

  /**
   * FR-002: a source change after review invalidates every approval of the
   * superseded version and opens a linked version. No change is a no-op.
   */
  async sourceChange(
    actor: PayrollActor,
    runId: string,
    dto: PayrollSourceChangeDto,
  ) {
    requireEnabled(this.profiles.current());
    const run = await findVisibleRun(this.store, actor, runId);
    if (run.status === 'CLOSED') {
      // A superseded version cannot fork a second linked successor.
      throw refuse(409, 'payroll.run_state_invalid');
    }
    const members = await this.store.repository.resolveMembers(
      run,
      dto.members.map(normalizeMember),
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
