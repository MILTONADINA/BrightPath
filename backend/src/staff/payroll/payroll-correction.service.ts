import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PayrollCorrectionDto } from '../dto/payroll-correction.dto';
import {
  appendCorrection,
  computeHeadroom,
  HeadroomReport,
  PAYROLL_IDEMPOTENCY_KEY_REUSED,
  PayrollRunVersion,
} from './payroll-corrections';
import {
  PAYROLL_APPROVAL_STALE,
  PAYROLL_CAPABILITY_MISSING,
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
  StoredPayrollRun,
} from './payroll-run-context';

/**
 * Linked correction versions and remaining payable headroom (FR-007, FR-008,
 * US-29.6). Only the preparer of an approved run may append a version. The
 * parent is never edited; the newest version is the parent of the next one.
 * A retried intent returns the version it already created.
 */
@Injectable()
export class PayrollCorrectionService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
  ) {}

  recordCorrection(
    actor: PayrollActor,
    runId: string,
    dto: PayrollCorrectionDto,
  ) {
    requireEnabled(this.profiles.current());
    const run = findVisibleRun(this.store, actor, runId);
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
    });
    if (!outcome.ok) {
      throw refuse(
        outcome.code === PAYROLL_IDEMPOTENCY_KEY_REUSED ? 409 : 422,
        outcome.code,
      );
    }
    if (!outcome.replay) {
      this.store.put({ ...run, versions: [...known, outcome.version] });
    }
    return {
      version: outcome.version,
      replay: outcome.replay,
      headroom: headroomOf(run, outcome.version.approvedNet),
    };
  }
}

/** The original version is the approved net of the calculation's NET lines. */
function latestVersion(
  run: StoredPayrollRun,
  known: readonly PayrollRunVersion[],
): PayrollRunVersion {
  if (known.length > 0) return known[known.length - 1];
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
  };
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
