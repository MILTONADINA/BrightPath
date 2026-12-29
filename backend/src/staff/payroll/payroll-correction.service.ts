import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PayrollCorrectionDto } from '../dto/payroll-correction.dto';
import {
  appendCorrection,
  approveCorrection,
  computeHeadroom,
  HeadroomReport,
  PAYROLL_CORRECTION_PARENT_PENDING,
  PAYROLL_CORRECTION_UNKNOWN,
  PAYROLL_IDEMPOTENCY_KEY_REUSED,
  payableVersion,
  PayrollRunVersion,
} from './payroll-corrections';
import {
  PAYROLL_APPROVAL_STALE,
  PAYROLL_CAPABILITY_MISSING,
  PAYROLL_SELF_APPROVAL_DENIED,
} from './payroll-approval';
import { formatMinorUnits } from './payroll-money';
import { PayrollProfileService } from './payroll-profile';
import {
  findVisibleRun,
  hasCurrentApproval,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireEnabled,
  requireFreshStepUp,
  StoredPayrollRun,
} from './payroll-run-context';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PAYROLL_APPROVER_FAMILY } from './payroll-run-authority';

/**
 * Linked correction versions and remaining payable headroom (FR-007, FR-008,
 * US-29.6). Only the preparer of an approved run may append a version. The
 * parent is never edited; the newest version is the parent of the next one.
 * A correction is PENDING and excluded from payable totals until a different
 * person the school named as approver approves it (FR-007, D29-APPROVER).
 */
@Injectable()
export class PayrollCorrectionService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
    private readonly approvers: NamedApproverService,
  ) {}

  async recordCorrection(
    actor: PayrollActor,
    runId: string,
    dto: PayrollCorrectionDto,
  ) {
    requireEnabled(this.profiles.current());
    const run = await findVisibleRun(this.store, actor, runId);
    if (actor.principalId !== run.preparerId) {
      throw refuse(403, PAYROLL_CAPABILITY_MISSING);
    }
    if (!run.calculation || !hasCurrentApproval(run)) {
      throw refuse(409, PAYROLL_APPROVAL_STALE);
    }
    const known = run.versions ?? [];
    const parent = latestVersion(run, known);
    const committed = headroomOf(run, parent.approvedNet).committed;
    const outcome = appendCorrection({
      parent,
      known,
      correctionId: dto.intentId,
      kind: dto.kind,
      deltaNet: dto.deltaNet,
      committed,
      preparerId: actor.principalId,
    });
    if (!outcome.ok) {
      throw refuse(
        outcome.code === PAYROLL_IDEMPOTENCY_KEY_REUSED ? 409 : 422,
        outcome.code,
      );
    }
    if (!outcome.replay) {
      await this.store.put(
        {
          ...run,
          versions: [...known, outcome.version],
          correctionKinds: { ...run.correctionKinds, [dto.intentId]: dto.kind },
        },
        actor.principalId,
      );
    }
    return {
      version: outcome.version,
      replay: outcome.replay,
      headroom: payableHeadroom(
        run,
        outcome.replay ? known : [...known, outcome.version],
      ),
    };
  }

  /** Separate decision by an approver who is not the correction's preparer (FR-007). */
  async approveCorrection(
    actor: PayrollActor,
    runId: string,
    correctionId: string,
  ) {
    requireEnabled(this.profiles.current());
    requireFreshStepUp(actor);
    const run = await findVisibleRun(this.store, actor, runId);
    const school = run.organizationId;
    await this.approvers.requireNamedApprover(
      school,
      PAYROLL_APPROVER_FAMILY,
      actor.principalId,
    );
    // D29-CORRECTION-APPROVED: a source change ends the run approval.
    if (!hasCurrentApproval(run)) throw refuse(409, PAYROLL_APPROVAL_STALE);
    const outcome = approveCorrection({
      known: run.versions ?? [],
      correctionId,
      approverId: actor.principalId,
    });
    if (!outcome.ok) {
      throw refuse(approvalStatus(outcome.code), outcome.code);
    }
    if (!outcome.replay) {
      await this.store.put(
        { ...run, versions: outcome.known },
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
    return {
      version: outcome.version,
      replay: outcome.replay,
      headroom: payableHeadroom(run, outcome.known),
    };
  }
}

function approvalStatus(code: string): 403 | 409 | 422 {
  if (code === PAYROLL_SELF_APPROVAL_DENIED) return 403;
  if (code === PAYROLL_CORRECTION_PARENT_PENDING) return 409;
  if (code === PAYROLL_CORRECTION_UNKNOWN) return 422;
  return 422;
}

/** The original version is the approved net of the calculation's NET lines. */
function originalVersion(run: StoredPayrollRun): PayrollRunVersion {
  const net = (run.calculation?.lines ?? [])
    .filter((l) => l.kind === 'NET')
    .reduce((sum, l) => sum.plus(l.amount), new Prisma.Decimal(0));
  return {
    runId: run.id,
    version: run.snapshot.version,
    parentRunId: null,
    approvedNet: formatMinorUnits(net, run.currency),
    currency: run.currency,
    correctionId: null,
    status: 'APPROVED',
  };
}

/** The next correction chains from the newest version, pending or not. */
function latestVersion(
  run: StoredPayrollRun,
  known: readonly PayrollRunVersion[],
): PayrollRunVersion {
  return known.length > 0 ? known[known.length - 1] : originalVersion(run);
}

/** Headroom is reported against the payable (newest approved) version only. */
function payableHeadroom(
  run: StoredPayrollRun,
  known: readonly PayrollRunVersion[],
): HeadroomReport {
  const payable = payableVersion(originalVersion(run), known);
  return headroomOf(run, payable.approvedNet);
}

function headroomOf(
  run: StoredPayrollRun,
  approvedNet: string,
): HeadroomReport {
  return computeHeadroom({
    approvedNet,
    currency: run.currency,
    ledgers: run.ledgers,
  });
}
