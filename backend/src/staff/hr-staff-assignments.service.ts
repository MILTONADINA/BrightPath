import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { lockApproverSchool } from '../approver-grants/approver-grants-clock.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  type AssignmentApproverPort,
  RefusingAssignmentApprover,
  requireAssignmentApprover,
} from '../boarding/assignment-approver.port';
import {
  type AssignmentContext,
  assignmentConflict,
  assignmentLockWait,
  assignmentRequest,
  datedBeforeStart,
  endablePriorEndings,
  liveStaffOnly,
  sameAssignmentRequest,
  validateAssignmentDecision,
} from '../boarding/assignment-lifecycle.helper';
import { cancelStaffReplacements } from '../boarding/assignment-cancellation.helper';
import { writeEmploymentAudit } from './employment-relationships.helper';
import {
  type HrAssignmentInput,
  assertHrAssignmentPeriod,
  assertHrAssignmentTarget,
  validateHrAssignmentDates,
} from './hr-staff-assignment-target.helper';

/** J164: links to authoritative relationships, never an application/academic grant. */
export class HrStaffAssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: AssignmentApproverPort = new RefusingAssignmentApprover(),
  ) {}

  async append(context: AssignmentContext, input: HrAssignmentInput) {
    validateAssignmentDecision(input);
    validateHrAssignmentDates(input);
    if (!scopeCoversOrganization(context.scope, context.schoolId)) {
      throw new NotFoundException('Assignment target not found');
    }
    const write = this.prisma.$transaction(
      async (tx) => {
        const where = {
          tenant_id: context.tenantId,
          organization_id: context.schoolId,
        };
        // School grant lock first, as every approver write takes it (FR-026).
        await lockApproverSchool(tx, context.tenantId, context.schoolId);
        const locked = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM public.hr_employments
        WHERE id = ${input.employment_id}::uuid
          AND tenant_id = ${context.tenantId}::uuid
          AND organization_id = ${context.schoolId}::uuid FOR UPDATE
      `);
        const employment = await tx.hr_employments.findFirst({
          where: { ...where, id: input.employment_id },
        });
        if (locked.length !== 1 || !employment) {
          throw new NotFoundException('Assignment target not found');
        }
        const staff = await tx.staff.findFirst({
          where: { ...where, id: employment.staff_id, ...liveStaffOnly(input) },
          select: { id: true, user_id: true },
        });
        if (!staff) throw new NotFoundException('Assignment target not found');
        await requireAssignmentApprover(
          this.approvers,
          context.schoolId,
          'employment.assignments',
          context.actorId,
          staff.user_id,
          tx,
        );
        const request = assignmentRequest(context, input, {
          employment_id: input.employment_id,
          kind: input.kind,
          target_id: input.target_id,
        });
        const intentWhere = { ...where, intent_id: input.intent_id };
        const issued = await tx.hr_staff_assignments.findFirst({
          where: intentWhere,
        });
        const ended = await tx.hr_staff_assignment_endings.findFirst({
          where: intentWhere,
        });
        // One revocation may end several rows; its receipt is the revoked one's.
        const replay =
          input.action !== 'REVOKE'
            ? issued
            : ended &&
              (await tx.hr_staff_assignment_endings.findFirst({
                where: { ...intentWhere, assignment_id: input.prior_id! },
              }));
        if (replay) {
          if (!sameAssignmentRequest(replay.decision_request, request))
            assignmentConflict();
          return replay;
        }
        if (issued || ended) assignmentConflict();
        if (input.action !== 'REVOKE') {
          await assertHrAssignmentPeriod(tx, context, input, employment);
          await assertHrAssignmentTarget(tx, context, input, staff);
        }
        if (input.prior_id) {
          const prior = await tx.hr_staff_assignments.findFirst({
            where: {
              ...where,
              id: input.prior_id,
              employment_id: input.employment_id,
              ...(input.action === 'REVOKE'
                ? { kind: input.kind, target_id: input.target_id }
                : {}),
              endings: endablePriorEndings(input),
            },
          });
          if (!prior) assignmentConflict();
          if (
            datedBeforeStart(input, prior.effective_from) ||
            (prior.effective_to && input.effective_from >= prior.effective_to)
          )
            assignmentConflict();
          const facts = {
            effective_at: input.effective_from,
            actor_id: context.actorId,
            intent_id: input.intent_id,
            decision_request: request,
          };
          const ending = await tx.hr_staff_assignment_endings.create({
            data: { ...where, ...facts, assignment_id: prior.id },
          });
          if (input.action === 'REVOKE') {
            const audit = (resourceId: string, verb: string) =>
              writeEmploymentAudit(tx, {
                tenantId: context.tenantId,
                organizationId: context.schoolId,
                actorId: context.actorId,
                action: `employment.assignment.${verb}`,
                resourceType: 'hr_staff_assignment',
                resourceId,
              });
            await audit(ending.id, 'revoke');
            await cancelStaffReplacements(tx, where, prior.id, facts, (id) =>
              audit(id, 'cancel'),
            );
            return ending;
          }
        }
        const overlap = await tx.hr_staff_assignments.findFirst({
          where: {
            ...where,
            employment_id: input.employment_id,
            kind: input.kind,
            target_id: input.target_id,
            ...(input.effective_to
              ? { effective_from: { lt: input.effective_to } }
              : {}),
            OR: [
              { effective_to: null },
              { effective_to: { gt: input.effective_from } },
            ],
            endings: { none: { effective_at: { lte: input.effective_from } } },
          },
          select: { id: true },
        });
        if (overlap) assignmentConflict();
        const row = await tx.hr_staff_assignments.create({
          data: {
            ...where,
            employment_id: input.employment_id,
            kind: input.kind,
            target_id: input.target_id,
            effective_from: input.effective_from,
            effective_to: input.effective_to,
            actor_id: context.actorId,
            prior_id: input.prior_id,
            intent_id: input.intent_id,
            decision_request: request,
          },
        });
        await writeEmploymentAudit(tx, {
          tenantId: context.tenantId,
          organizationId: context.schoolId,
          actorId: context.actorId,
          action: `employment.assignment.${input.action.toLowerCase()}`,
          resourceType: 'hr_staff_assignment',
          resourceId: row.id,
        });
        return row;
      },
      // Read committed: a revocation committed while waiting for the lock must
      // be seen (FR-026). The locks above serialize the decisions.
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return write.catch(assignmentLockWait);
  }
}
