import { Injectable } from '@nestjs/common';
import { PayrollReconciliationDto } from '../dto/payroll-reconciliation.dto';
import {
  appendPaymentFact,
  derivePaymentState,
  PaymentFactKind,
} from './payroll-payment';
import { PayrollProfileService } from './payroll-profile';
import { refuseSecondReturn, requireWholeReturn } from './payroll-return';
import { PayrollProviderEvidenceRepository } from './payroll-provider-evidence.repository';
import {
  findVisibleRun,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireFreshStepUp,
} from './payroll-run-context';
import { PayrollRunAuthority } from './payroll-run-authority';
import { PAYROLL_CAPABILITY_MISSING } from './payroll-approval';
import { PAYROLL_IDEMPOTENCY_KEY_REUSED } from './payroll-corrections';

export const PAYROLL_CAPABILITY_RECONCILE = 'payroll.reconcile';
export const PAYROLL_PROVIDER_EVIDENCE_REQUIRED =
  'payroll.provider_evidence_required';

/**
 * Restricted payment reconciliation (FR-008, FR-017, US-29.5). SETTLED or
 * RETURNED is recorded only by citing an authenticated provider evidence row
 * for the same instruction and outcome. Without one the instruction stays where
 * it is (indeterminate), and nothing here authorises a resend.
 */
@Injectable()
export class PayrollReconciliationService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
    private readonly evidence: PayrollProviderEvidenceRepository,
    private readonly authority: PayrollRunAuthority,
  ) {}

  async recordReconciliation(
    actor: PayrollActor,
    dto: PayrollReconciliationDto,
  ) {
    const profile = this.profiles.current();
    // FR-018: deliberately no profile-enabled gate. A payment already initiated stays
    // reconcilable after the profile is disabled; the run grant and instruction decide.
    if (profile.providerEnvironment !== 'SANDBOX') {
      throw refuse(403, 'payroll.provider_environment_not_admitted');
    }
    requireFreshStepUp(actor);
    const run = await findVisibleRun(this.store, actor, dto.runId);
    if (
      !(await this.authority.capabilitiesOf(actor, run)).includes(
        PAYROLL_CAPABILITY_RECONCILE,
      )
    ) {
      throw refuse(403, PAYROLL_CAPABILITY_MISSING);
    }
    const index = run.ledgers.findIndex(
      (l) => l.instruction.id === dto.instructionId,
    );
    if (index < 0) throw refuse(422, 'payroll.instruction_unknown');
    const kind: PaymentFactKind =
      dto.outcome === 'SETTLED' ? 'SETTLEMENT' : 'RETURN';
    const row = await this.evidence.find(
      { tenantId: actor.tenantId, schoolId: run.organizationId, runId: run.id },
      dto.providerEvidenceId,
    );
    if (
      !row ||
      row.instructionId !== dto.instructionId ||
      row.kind !== kind ||
      !row.evidence.authenticated
    ) {
      throw refuse(422, PAYROLL_PROVIDER_EVIDENCE_REQUIRED);
    }
    const ledger = run.ledgers[index];
    // Same reconciliation id with a different body is refused, never replayed (FR-008).
    const prior = ledger.facts.find((f) => f.id === dto.reconciliationId);
    if (
      prior &&
      (prior.kind !== kind ||
        prior.evidence?.evidenceRef !== row.evidence.evidenceRef)
    ) {
      throw refuse(409, PAYROLL_IDEMPOTENCY_KEY_REUSED);
    }
    if (!prior && kind === 'RETURN') {
      refuseSecondReturn(ledger);
      requireWholeReturn(ledger.instruction, row);
    }
    const outcome = appendPaymentFact(
      ledger,
      {
        id: dto.reconciliationId,
        kind,
        instructionId: ledger.instruction.id,
        employeeId: ledger.instruction.employeeId,
        amount: row.amount,
        currency: row.currency,
        evidence: row.evidence,
      },
      profile.providerEnvironment,
    );
    if (!outcome.ok) throw refuse(422, outcome.code);
    if (!outcome.replay) {
      // The fact and the reconciliation decision commit together with their audit row.
      await this.store.put(
        {
          ...run,
          ledgers: run.ledgers.map((l, i) =>
            i === index ? outcome.ledger : l,
          ),
          reconciliations: [
            ...(run.reconciliations ?? []),
            {
              reconciliationId: dto.reconciliationId,
              instructionId: dto.instructionId,
              outcome: dto.outcome,
              providerEvidenceId: dto.providerEvidenceId,
              recordedBy: actor.principalId,
            },
          ],
        },
        actor.principalId,
      );
    }
    return {
      instructionId: ledger.instruction.id,
      replay: outcome.replay,
      state: derivePaymentState(outcome.ledger),
    };
  }
}
