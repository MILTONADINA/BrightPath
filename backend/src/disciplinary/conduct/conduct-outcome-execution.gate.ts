import { PrismaService } from '../../prisma/prisma.service';
import { runConductGate } from './conduct-intake.helper';
import { ConductGateError } from './conduct-errors';
import { assertApproverSeparate } from './conduct-sanction-gate';
import {
  assertExecutionAllowed,
  type FindingState,
} from './conduct-outcome-execution.policy';
import {
  assertNoImposedRestorative,
  hasProtectedRightsConflict,
  loadConductRightsFacts,
  runRightsGate,
} from './conduct-rights.gate';

/**
 * FR-007 / FR-012 / US-60.5 (BP-BLUEPRINT-0740-001,
 * 0743-OUTCOME-EXECUTE-001): applies conduct-outcome-execution.policy at
 * sanction approval (creation) and execution (completion). It adds the checks
 * the earlier sanction gates lack:
 * - a fine on the sanction is refused (MONEY_ON_SANCTION); money is a separate
 *   financial effect and no financial operation is named, so none is created;
 * - counseling is support and never a sanction, even when a policy lists it;
 * - the approver is never the executor, also at completion, where the earlier
 *   gates compared the executor only with the hearing's decision makers;
 * - the exact outcome type must still be permitted by the policy in force at
 *   execution, not only at creation;
 * - a protected-rights conflict (FR-017 rights gate) denies execution.
 * Finding validity, stay and overturn stay with assertSanctionFindingValid and
 * execution permission with the conflict-register gate; both run first on each
 * path, so the facts passed here for them are the ones those gates proved.
 * Every read carries the tenant and the learner's school (ADR-006).
 */
type ExecutionPrisma = Pick<
  PrismaService,
  | 'behavior_incidents'
  | 'students'
  | 'conduct_policy_versions'
  | 'conduct_hearing_receipts'
  | 'conduct_allegations'
  | 'conduct_protective_measures'
  | 'disciplinary_hearings'
>;

export interface SanctionForExecution {
  id?: string;
  hearing_id: string;
  incident_id: string;
  student_id: string;
  sanction_type: string;
  approved_by?: string | null;
  approval_reference?: string | null;
  start_date: Date | string;
  end_date?: Date | string | null;
  duration_days?: number | null;
  conditions?: string | null;
  /** Legacy column: any value present is refused, never executed. */
  fine_amount?: unknown;
}

function dayOf(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

/** The school-local interval of the sanction: start day and end or duration. */
function localIntervalOf(sanction: SanctionForExecution): string {
  const start = dayOf(sanction.start_date);
  if (start === '') return '';
  if (sanction.end_date) return `${start}..${dayOf(sanction.end_date)}`;
  if (typeof sanction.duration_days === 'number') {
    return `${start}+${sanction.duration_days}d`;
  }
  return `${start}..`;
}

function findingStateOf(
  hearingId: string,
  hearing: { is_final: boolean | null; decision: string } | null,
): FindingState {
  if (hearing?.is_final && hearing.decision === 'substantiated') {
    return { id: hearingId, status: 'substantiated' };
  }
  if (hearing?.decision === 'dismissed') {
    return { id: hearingId, status: 'dismissed' };
  }
  return { id: hearingId, status: 'not_substantiated' };
}

/** Refuse, before any effect, a sanction the execution policy does not allow. */
export async function assertSanctionExecutable(
  prisma: ExecutionPrisma,
  tenantId: string,
  sanction: SanctionForExecution,
  executorId: string | null | undefined,
  options: { protectedRightsConflict?: boolean; now?: Date } = {},
): Promise<void> {
  const now = options.now ?? new Date();
  runRightsGate(() => assertNoImposedRestorative([sanction.sanction_type]));
  const student = await prisma.students.findFirst({
    where: { id: sanction.student_id, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  const schoolId = student?.organization_id ?? null;
  const hearing = schoolId
    ? await prisma.disciplinary_hearings.findFirst({
        where: {
          id: sanction.hearing_id,
          tenant_id: tenantId,
          behavior_incidents: {
            tenant_id: tenantId,
            students: { organization_id: schoolId },
          },
        },
        select: { is_final: true, decision: true },
      })
    : null;
  const policy = schoolId
    ? await prisma.conduct_policy_versions.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: schoolId,
          effective_from: { lte: now },
          OR: [{ effective_until: null }, { effective_until: { gt: now } }],
        },
        orderBy: { effective_from: 'desc' },
        select: { allowed_outcome_types: true },
      })
    : null;
  const protectedRightsConflict =
    options.protectedRightsConflict ??
    hasProtectedRightsConflict(
      await loadConductRightsFacts(
        prisma,
        tenantId,
        sanction.incident_id,
        sanction.hearing_id,
        now,
      ),
    );

  // A sanction with no named approver (a legacy row) is never executed.
  if (typeof executorId === 'string') {
    runConductGate(() =>
      assertApproverSeparate(executorId, sanction.approved_by),
    );
  }
  // INV-TENANCY-012: the execution policy compares approver and executor, so a
  // missing approver is refused explicitly (never executed) instead of being
  // coerced to '' and passed on. The legacy row has no hearing-approved
  // fallback, so the sanction row is the only source.
  let approverId: string;
  {
    const raw = sanction.approved_by;
    if (typeof raw !== 'string' || raw === '') {
      runConductGate(() => {
        throw new ConductGateError(
          'APPROVER_MISSING',
          'A sanction without a named approver cannot be executed',
        );
      });
    }
    approverId = raw as string; // safe: raw !== null|undefined|'' here or we threw
  }
  runConductGate(() =>
    assertExecutionAllowed({
      finding: findingStateOf(sanction.hearing_id, hearing),
      outcome: {
        id: sanction.id ?? sanction.approval_reference ?? '',
        findingId: sanction.hearing_id,
        approverId: approverId as string,
        executorId: executorId ?? null,
        outcomeType: sanction.sanction_type,
        reason: sanction.approval_reference ?? '',
        localInterval: localIntervalOf(sanction),
        conditions: sanction.conditions ?? null,
        ...(sanction.fine_amount === null || sanction.fine_amount === undefined
          ? {}
          : { fine: sanction.fine_amount }),
      },
      policy: { allowedOutcomeTypes: policy?.allowed_outcome_types ?? [] },
      // Proved by the conflict-register gate that runs first on each path.
      executorHasPermission: true,
      // Proved by assertSanctionFindingValid that runs first on each path.
      stayActive: false,
      protectedRightsConflict,
    }),
  );
}
