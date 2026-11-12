import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { Tx } from './employment-appeal.helper';
import { assertInvestigatorNotConflicted } from './employment-investigation.rules';
import {
  auditInvestigationCompleted,
  countInvestigationItems,
  investigationNotFound,
  loadScopedInvestigation,
  requireAssignedInvestigator,
} from './employment-investigation-completion.helper';
import { CompleteEmploymentInvestigationDto } from './dto/employment-investigation.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 US-16.2 (FR-011, FR-009): the assigned, conflict-checked investigator marks
 * an investigation complete. Completion is its own append-only fact with an audit row in
 * the same transaction. It creates NO finding, sanction or decision and advances no
 * other protected state (SC-002): a finding stays the separate act of a finding officer
 * with current authority (EmploymentFindingService). Replays of the same intent return
 * the stored completion.
 */
@Injectable()
export class EmploymentInvestigationCompletionService {
  constructor(private prisma: PrismaService) {}

  async complete(
    investigationId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CompleteEmploymentInvestigationDto,
    actorUserId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) =>
          this.completeInTransaction(
            tx,
            investigationId,
            tenantId,
            scope,
            dto,
            actorUserId,
          ),
        SERIALIZABLE,
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
          'This investigation was already completed',
        );
      }
      throw error;
    }
  }

  private async completeInTransaction(
    tx: Tx,
    investigationId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CompleteEmploymentInvestigationDto,
    actorUserId: string,
  ) {
    const investigation = await loadScopedInvestigation(
      tx,
      investigationId,
      tenantId,
      scope,
    );
    const actor = await requireAssignedInvestigator(
      tx,
      tenantId,
      investigation,
      actorUserId,
    );

    const replay = await tx.employment_investigation_completions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.investigation_id === investigation.id) return replay;
      throw new DomainException(
        ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
        'This intent id was already used for a different investigation',
      );
    }
    const done = await tx.employment_investigation_completions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: investigation.organization_id,
        investigation_id: investigation.id,
      },
      select: { id: true },
    });
    if (done) {
      throw new DomainException(
        ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
        'This investigation was already completed',
      );
    }

    // Effect-time conflict check (FR-011, FR-020): re-run against the case parties now.
    const complaint = await tx.employment_complaints.findFirst({
      where: {
        id: investigation.complaint_id,
        tenant_id: tenantId,
        organization_id: investigation.organization_id,
      },
      select: { complainant_staff_id: true },
    });
    if (!complaint) throw investigationNotFound();
    assertInvestigatorNotConflicted({
      investigatorStaffId: investigation.investigator_staff_id,
      actorStaffId: actor.id,
      subjectStaffId: investigation.staff_id,
      complainantStaffId: complaint.complainant_staff_id,
    });

    const counts = await countInvestigationItems(tx, tenantId, investigation);
    const completion = await tx.employment_investigation_completions.create({
      data: {
        tenant_id: tenantId,
        organization_id: investigation.organization_id,
        investigation_id: investigation.id,
        intent_id: dto.intent_id,
        status: 'completed',
        investigator_staff_id: investigation.investigator_staff_id,
        completed_by: actorUserId,
        ...counts,
      },
    });
    await auditInvestigationCompleted(
      tx,
      tenantId,
      actorUserId,
      investigation,
      counts,
    );
    return completion;
  }
}
