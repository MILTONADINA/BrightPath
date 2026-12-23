import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { lockApproverSchool } from '../approver-grants/approver-grants-clock.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  type AssignmentApproverPort,
  RefusingAssignmentApprover,
  requireAssignmentApprover,
} from './assignment-approver.port';
import {
  type AssignmentContext,
  type AssignmentDecisionInput,
  assignmentConflict,
  assignmentLockWait,
  assignmentRequest,
  endablePriorEndings,
  sameAssignmentRequest,
  validateAssignmentDecision,
} from './assignment-lifecycle.helper';

export interface PlacementAssignmentInput extends AssignmentDecisionInput {
  dormitory_id: string;
  staff_user_id: string;
  capability: string;
}

/** J123: A2 named approval, A3 appended corrections; no role-derived grant. */
export class BoardingPlacementAssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: AssignmentApproverPort = new RefusingAssignmentApprover(),
  ) {}

  async append(context: AssignmentContext, input: PlacementAssignmentInput) {
    validateAssignmentDecision(input);
    if (!['BOARDING_PLACE', 'BOARDING_OCCUPANCY'].includes(input.capability)) {
      assignmentConflict();
    }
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
        // Serialize all decisions on this resource, including independent intents.
        const locked = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM public.dormitories
        WHERE id = ${input.dormitory_id}::uuid
          AND tenant_id = ${context.tenantId}::uuid
          AND organization_id = ${context.schoolId}::uuid FOR UPDATE
      `);
        const subject = await tx.staff.findFirst({
          where: { ...where, user_id: input.staff_user_id, deleted_at: null },
          select: { id: true, user_id: true },
        });
        if (locked.length !== 1 || !subject) {
          throw new NotFoundException('Assignment target not found');
        }
        await requireAssignmentApprover(
          this.approvers,
          context.schoolId,
          'boarding.placement.assignments',
          context.actorId,
          // The database's value, never the request's spelling of it.
          subject.user_id,
          tx,
        );
        const request = assignmentRequest(context, input, {
          dormitory_id: input.dormitory_id,
          staff_user_id: input.staff_user_id,
          capability: input.capability,
        });
        const intentWhere = { ...where, intent_id: input.intent_id };
        const issued = await tx.boarding_placement_assignments.findFirst({
          where: intentWhere,
        });
        const ended = await tx.boarding_placement_assignment_endings.findFirst({
          where: intentWhere,
        });
        const replay = input.action === 'REVOKE' ? ended : issued;
        if (replay) {
          if (!sameAssignmentRequest(replay.decision_request, request)) {
            assignmentConflict();
          }
          return replay;
        }
        if (issued || ended) assignmentConflict();
        if (input.prior_id) {
          const prior = await tx.boarding_placement_assignments.findFirst({
            where: {
              ...where,
              id: input.prior_id,
              dormitory_id: input.dormitory_id,
              staff_user_id: input.staff_user_id,
              capability: input.capability,
              revoked_at: null,
              endings: endablePriorEndings(input),
            },
          });
          if (!prior) assignmentConflict();
          if (
            input.effective_from < prior.granted_at ||
            (prior.effective_to && input.effective_from >= prior.effective_to)
          ) {
            assignmentConflict();
          }
          const ending = await tx.boarding_placement_assignment_endings.create({
            data: {
              ...where,
              assignment_id: prior.id,
              effective_at: input.effective_from,
              actor_id: context.actorId,
              intent_id: input.intent_id,
              decision_request: request,
            },
          });
          if (input.action === 'REVOKE') {
            await this.audit(tx, context, ending.id, input.action);
            return ending;
          }
        }
        const overlap = await tx.boarding_placement_assignments.findFirst({
          where: {
            ...where,
            dormitory_id: input.dormitory_id,
            staff_user_id: input.staff_user_id,
            capability: input.capability,
            revoked_at: null,
            ...(input.effective_to
              ? { granted_at: { lt: input.effective_to } }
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
        const row = await tx.boarding_placement_assignments.create({
          data: {
            ...where,
            dormitory_id: input.dormitory_id,
            staff_user_id: input.staff_user_id,
            capability: input.capability,
            granted_by: context.actorId,
            granted_at: input.effective_from,
            effective_to: input.effective_to,
            prior_id: input.prior_id,
            intent_id: input.intent_id,
            decision_request: request,
          },
        });
        await this.audit(tx, context, row.id, input.action);
        return row;
      },
      // Read committed: a revocation committed while waiting for the lock must
      // be seen (FR-026). The locks above serialize the decisions.
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return write.catch(assignmentLockWait);
  }

  private async audit(
    tx: Prisma.TransactionClient,
    context: AssignmentContext,
    id: string,
    action: string,
  ) {
    await tx.audit_logs.create({
      data: {
        tenant_id: context.tenantId,
        school_id: context.schoolId,
        user_id: context.actorId,
        action: `boarding.placement.assignment.${action.toLowerCase()}`,
        resource_type: 'boarding_placement_assignment',
        resource_id: id,
        changes: { action },
        status: 'success',
      },
    });
  }
}
