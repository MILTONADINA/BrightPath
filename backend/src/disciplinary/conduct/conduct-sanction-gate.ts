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
 * US-60.5 / FR-007 / FR-012: every sanction applies to a finding, so a sanction
 * without a hearing is refused (fail closed). FR-007 names the finding or
 * hearing version as the basis; counseling and money are separate records, so
 * no sanction kind is exempt. The sanction spec names no kind that needs none.
 */
export function assertSanctionHasHearing(
  hearingId: string | null | undefined,
): asserts hearingId is string {
  runConductGate(() => {
    if (typeof hearingId !== 'string' || hearingId.trim() === '') {
      throw new ConductGateError(
        'FINDING_NOT_VALID',
        'A sanction needs a hearing that records a final, substantiated finding',
      );
    }
  });
}

/**
 * US-60.5 / FR-012: the approver must be a current, active user of the same
 * tenant and the same school as the sanctioned student. An unknown, foreign,
 * inactive or other-school approver is refused before anything is persisted.
 */
export async function assertApproverActive(
  prisma: PrismaService,
  tenantId: string,
  approverId: string | null | undefined,
  studentId: string,
): Promise<void> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  const approver =
    typeof approverId === 'string' && student?.organization_id
      ? await prisma.profiles.findFirst({
          where: {
            id: approverId,
            tenant_id: tenantId,
            organization_id: student.organization_id,
            status: 'active',
          },
          select: { id: true },
        })
      : null;
  runConductGate(() => {
    if (!approver) {
      throw new ConductGateError(
        'EXECUTION_NOT_PERMITTED',
        'The approver must be a current, active user of this school',
      );
    }
  });
}

/**
 * US-60.5 / FR-012: a sanction applies only to a final, substantiated finding
 * that no appeal has overturned, and a filed appeal without a decision stays the
 * sanction until it is decided. Reads are predicated on the caller's tenant.
 * Creation and completion (execution, FR-012) both run it: a stay or overturn
 * that arrives after creation still blocks the effect.
 */
export async function assertSanctionFindingValid(
  prisma: Pick<
    PrismaService,
    'disciplinary_hearings' | 'conduct_appeals' | 'conduct_appeal_decisions'
  >,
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

/**
 * US-60.5 / FR-012 (feature 60, conflict checks): the decision maker of a hearing
 * cannot be the executor of a sanction that hearing's finding carries. Reads are
 * predicated on the tenant and the hearing.
 */
export async function assertExecutorNotDecisionMaker(
  prisma: Pick<PrismaService, 'conduct_hearing_allegation_decisions'>,
  tenantId: string,
  hearingId: string,
  executorId: string | null | undefined,
): Promise<void> {
  if (typeof executorId !== 'string') return;
  const decided = await prisma.conduct_hearing_allegation_decisions.findFirst({
    where: {
      tenant_id: tenantId,
      hearing_id: hearingId,
      decided_by: executorId,
    },
    select: { id: true },
  });
  runConductGate(() => {
    if (decided) {
      throw new ConductGateError(
        'SEPARATION_VIOLATION',
        'The decision maker of a finding cannot execute its sanction',
      );
    }
  });
}
