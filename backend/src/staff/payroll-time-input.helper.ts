import { assertSameLeaf } from './work-and-leave-leaf.helper';
import { readWorkLeaveSet } from './work-and-leave-complete-read.helper';
import { readTimesheetEntries } from './work-and-leave-json.helper';
import {
  approvedMinutesTotal,
  classifyReplay,
  planPayrollTimeInput,
  requestDigest,
  WL_CODES,
  type PayrollSource,
} from '../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  PAYROLL_ROLES,
  PayrollTimeInputDto,
  WorkLeaveException,
  type WlActor,
} from './dto/work-and-leave.dto';
import {
  withoutIntent,
  WlKernel,
  type Subject,
  type Tx,
} from './work-and-leave-kernel.helper';

/**
 * Payroll time input (FR-015): only an approved, current, versioned source enters a frozen cohort; a later correction is an attributable adjustment.
 *
 * Part of the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE). The rules live in
 * common/graph-work-and-leave-policy-helper.ts; this class resolves the
 * caller's scope through the shared kernel, runs each effect in ONE transaction
 * together with its audit fact, and turns refusals into the HTTP contract.
 * Every query predicates tenant_id and the leaf organization_id: Prisma
 * connects as service_role and bypasses RLS.
 */

/** Request states whose decided days may reach payroll. */
const PAYABLE_LEAVE_STATES: readonly string[] = [
  'approved',
  'partially_approved',
];

export class PayrollTimeInputHelper {
  constructor(
    private readonly prisma: PrismaService,
    private readonly k: WlKernel,
  ) {}

  /** Admit an approved, current timesheet version or leave decision into a cohort. */
  async admitPayrollTimeInput(actor: WlActor, dto: PayrollTimeInputDto) {
    await this.k.admit(actor);
    return this.k.run(
      async () => {
        const subject = await this.k.subjectOf(actor, dto.staff_id);
        await this.k.assertManages(
          actor,
          subject.organization_id,
          PAYROLL_ROLES,
        );
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
        };
        const digest = requestDigest({
          op: 'payroll.input',
          ...withoutIntent(dto),
        });
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.payroll_time_inputs.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            assertSameLeaf(prior, scope.organization_id);
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return {
                id: prior.id,
                source_kind: prior.source_kind,
                replayed: true,
              };
            }
            await this.assertFrozenCohort(tx, scope, dto.cohort_id);
            const source = await this.payrollSource(tx, actor, subject, dto);
            const existing = await readWorkLeaveSet(
              'payroll inputs of the employee in the cohort',
              50,
              (take) =>
                tx.payroll_time_inputs.findMany({
                  where: {
                    ...scope,
                    cohort_id: dto.cohort_id,
                    staff_id: dto.staff_id,
                  },
                  select: {
                    id: true,
                    cohort_id: true,
                    staff_id: true,
                    source_kind: true,
                    adjusts_id: true,
                  },
                  orderBy: { id: 'asc' },
                  take,
                }),
            );
            const plan = planPayrollTimeInput({
              cohort_id: dto.cohort_id,
              staff_id: dto.staff_id,
              source,
              existing: existing.map((e) => ({
                ...e,
                source_kind: e.source_kind as 'TIMESHEET' | 'LEAVE',
              })),
              adjusts_id: dto.adjusts_id ?? null,
            });
            const row = await tx.payroll_time_inputs.create({
              data: {
                ...scope,
                staff_id: dto.staff_id,
                cohort_id: dto.cohort_id,
                source_kind: plan.source_kind,
                source_timesheet_version_id:
                  plan.source_kind === 'TIMESHEET' ? plan.source_id : null,
                source_leave_decision_id:
                  plan.source_kind === 'LEAVE' ? plan.source_id : null,
                unit: plan.unit,
                quantity: plan.quantity,
                adjusts_id: plan.adjusts_id,
                policy_ref: dto.policy_ref,
                created_by: actor.userId,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.k.audit(
              tx,
              actor,
              plan.is_adjustment
                ? 'payroll.input.adjusted'
                : 'payroll.input.admitted',
              'payroll_time_input',
              row.id,
              {
                cohort_id: dto.cohort_id,
                source_kind: plan.source_kind,
                adjusts: plan.adjusts_id,
              },
            );
            return {
              id: row.id,
              source_kind: plan.source_kind,
              source_id: plan.source_id,
              unit: plan.unit,
              quantity: plan.quantity,
              adjusts_id: plan.adjusts_id,
            };
          });
        return this.k.withReplay(attempt, async () => {
          const row = await this.prisma.payroll_time_inputs.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          assertSameLeaf(row, scope.organization_id);
          if (row) classifyReplay(row.request_digest, digest);
          return row
            ? { id: row.id, source_kind: row.source_kind, replayed: true }
            : null;
        });
      },
      {
        stale: [
          WL_CODES.PAYROLL_DUPLICATE,
          'This employee already has an input of this kind in the cohort.',
        ],
        check: [
          WL_CODES.PAYROLL_UNAPPROVED,
          'Only an approved, current source can enter payroll.',
        ],
      },
    );
  }

  /**
   * The target is an authoritative cohort of this tenant and leaf, and frozen:
   * an unknown or foreign id is not found, an open cohort is refused.
   */
  private async assertFrozenCohort(
    tx: Tx,
    scope: { tenant_id: string; organization_id: string },
    cohortId: string,
  ): Promise<void> {
    const cohort = await tx.payroll_cohorts.findFirst({
      where: { ...scope, id: cohortId },
      select: { status: true },
    });
    if (!cohort) throw this.k.notFound();
    if (cohort.status !== 'FROZEN') {
      throw new WorkLeaveException(
        WL_CODES.PAYROLL_COHORT_NOT_FROZEN,
        409,
        'Time is admitted only into a frozen payroll cohort.',
      );
    }
  }

  private async payrollSource(
    tx: Tx,
    actor: WlActor,
    subject: Subject,
    dto: PayrollTimeInputDto,
  ): Promise<PayrollSource> {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: subject.organization_id,
      staff_id: subject.id,
    };
    if (dto.source_kind === 'TIMESHEET') {
      const version = await tx.timesheet_versions.findFirst({
        where: { ...scope, id: dto.source_id },
      });
      if (!version) throw this.k.notFound();
      const head = await tx.timesheets.findFirst({
        where: {
          id: version.timesheet_id,
          tenant_id: actor.tenantId,
          organization_id: scope.organization_id,
        },
        select: { current_version: true },
      });
      // A version whose head row is missing is an integrity fault, never a
      // current version: refuse rather than admit it as unsuperseded.
      if (!head) throw this.k.notFound();
      return {
        kind: 'TIMESHEET',
        id: version.id,
        state: version.state,
        staff_id: version.staff_id,
        superseded: version.version < head.current_version,
        quantity: String(
          approvedMinutesTotal(readTimesheetEntries(version.entries)),
        ),
        unit: 'MINUTES',
      };
    }
    const decision = await tx.leave_decisions.findFirst({
      where: { ...scope, id: dto.source_id },
    });
    if (!decision) throw this.k.notFound();
    return {
      kind: 'LEAVE',
      id: decision.id,
      state: decision.decision,
      staff_id: decision.staff_id,
      superseded: await this.leaveDecisionSuperseded(
        tx,
        actor.tenantId,
        decision,
      ),
      quantity: decision.approved_days.toFixed(2),
      unit: 'DAYS',
    };
  }

  /**
   * A leave decision is payable only while the request still stands where the
   * decision left it: the head moved exactly one version (the one this decision
   * produced) and is still approved or partly approved. A later cancellation or
   * decision moves the head on, so the earlier decision can no longer be paid;
   * the correction is an attributable adjustment, not a second admission.
   */
  private async leaveDecisionSuperseded(
    tx: Tx,
    tenantId: string,
    decision: {
      leave_request_id: string;
      leave_request_version_id: string;
      organization_id: string;
    },
  ): Promise<boolean> {
    const decidedOn = await tx.leave_request_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: decision.organization_id,
        id: decision.leave_request_version_id,
      },
      select: { version: true },
    });
    const head = await tx.staff_leave_requests.findFirst({
      where: {
        id: decision.leave_request_id,
        tenant_id: tenantId,
        organization_id: decision.organization_id,
      },
      select: { version: true, status: true },
    });
    if (!decidedOn || !head || head.status === null) return true;
    return (
      head.version !== decidedOn.version + 1 ||
      !PAYABLE_LEAVE_STATES.includes(head.status)
    );
  }
}
