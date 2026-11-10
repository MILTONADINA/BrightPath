import { PrismaService } from '../../prisma/prisma.service';
import { ConductGateError } from './conduct-errors';
import { runConductGate } from './conduct-intake.helper';

/**
 * US-60.5 / FR-012: the approver of a sanction is a different named human from
 * the executor. A missing approver is refused as not permitted to execute.
 */
export function assertApproverSeparate(
  executorId: string,
  approverId: string | null | undefined,
): void {
  if (typeof approverId !== 'string' || approverId.trim() === '') {
    throw new ConductGateError(
      'EXECUTION_NOT_PERMITTED',
      'A sanction needs a named approver',
    );
  }
  if (approverId === executorId) {
    throw new ConductGateError(
      'SEPARATION_VIOLATION',
      'The approver of a sanction must differ from the executor',
    );
  }
}

/**
 * US-60.5 / FR-012: a sanction applies only to a final, substantiated finding
 * that no appeal has overturned, and a filed appeal without a decision stays the
 * sanction until it is decided. Reads are predicated on the caller's tenant.
 */
export async function assertSanctionFindingValid(
  prisma: PrismaService,
  tenantId: string,
  hearingId: string,
): Promise<void> {
  const hearing = await prisma.disciplinary_hearings.findFirst({
    where: { id: hearingId, tenant_id: tenantId },
    select: { is_final: true, decision: true },
  });
  runConductGate(() => {
    if (!hearing?.is_final || hearing.decision !== 'substantiated') {
      throw new ConductGateError(
        'FINDING_NOT_VALID',
        'A sanction needs a final, substantiated finding',
      );
    }
  });

  const appeals = await prisma.conduct_appeals.findMany({
    where: { tenant_id: tenantId, hearing_id: hearingId },
    select: { id: true },
    take: 100,
  });
  if (appeals.length === 0) return;
  const decisions = await prisma.conduct_appeal_decisions.findMany({
    where: {
      tenant_id: tenantId,
      appeal_id: { in: appeals.map((appeal) => appeal.id) },
    },
    select: { outcome: true },
    take: 100,
  });
  runConductGate(() => {
    if (decisions.some((decision) => decision.outcome === 'overturned')) {
      throw new ConductGateError(
        'FINDING_OVERTURNED',
        'An appeal overturned this finding; no sanction may apply',
      );
    }
    if (decisions.length < appeals.length) {
      throw new ConductGateError(
        'STAY_ACTIVE',
        'A filed appeal is undecided and stays the sanction',
      );
    }
  });
}
