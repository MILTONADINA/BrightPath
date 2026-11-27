import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import {
  assertCaseTransition,
  assertReviewerNotComplainant,
  currentCaseState,
  EMPLOYMENT_CASE_EVENT_KINDS,
  EMPLOYMENT_CASE_NOTICES,
} from './employment-complaint-case.rules';
import { RouteEmploymentComplaintDto } from './dto/employment-complaint-case.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 FR-010 and FR-021: route a received protected complaint to a restricted
 * reviewer. Routing records one case-state event and a value-free audit row. It
 * creates no finding, sanction or external notification (FR-003, FR-016).
 */
@Injectable()
export class EmploymentComplaintCaseService {
  constructor(private prisma: PrismaService) {}

  async route(
    complaintId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: RouteEmploymentComplaintDto,
    actorUserId: string,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const complaint = await tx.employment_complaints.findFirst({
          where: { id: complaintId, tenant_id: tenantId },
          select: {
            id: true,
            organization_id: true,
            complainant_staff_id: true,
          },
        });
        if (!complaint) {
          throw new BadRequestException('Complaint case not found');
        }
        assertScopeCoversOrganization(
          scope,
          complaint.organization_id,
          'the complaint school',
        );

        const replay = await tx.employment_complaint_events.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          if (
            replay.complaint_id === complaint.id &&
            replay.event_kind === 'routed' &&
            replay.reviewer_staff_id === dto.reviewer_staff_id
          ) {
            return { event: replay, notices: EMPLOYMENT_CASE_NOTICES };
          }
          throw new ConflictException(
            'This case intent was already used for a different routing',
          );
        }

        const recorded = await tx.employment_complaint_events.findMany({
          where: { tenant_id: tenantId, complaint_id: complaint.id },
          select: { event_kind: true },
          take: EMPLOYMENT_CASE_EVENT_KINDS.length, // unique per (tenant, complaint, kind)
        });
        assertCaseTransition(currentCaseState(recorded), 'routed');

        const reviewer = await tx.staff.findFirst({
          where: {
            id: dto.reviewer_staff_id,
            tenant_id: tenantId,
            organization_id: complaint.organization_id,
            deleted_at: null,
          },
          select: { id: true },
        });
        if (!reviewer) {
          throw new BadRequestException('Reviewer not found in this school');
        }
        assertReviewerNotComplainant(
          reviewer.id,
          complaint.complainant_staff_id,
        );

        const event = await tx.employment_complaint_events.create({
          data: {
            tenant_id: tenantId,
            organization_id: complaint.organization_id,
            complaint_id: complaint.id,
            intent_id: dto.intent_id,
            event_kind: 'routed',
            actor_user_id: actorUserId,
            reviewer_staff_id: reviewer.id,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: actorUserId,
            action: 'employment_complaint.routed',
            resource_type: 'staff',
            resource_id: complaint.complainant_staff_id,
            school_id: complaint.organization_id,
            changes: {},
            status: 'success',
          },
        });
        return { event, notices: EMPLOYMENT_CASE_NOTICES };
      }, SERIALIZABLE);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This case state was already recorded for the complaint',
        );
      }
      throw error;
    }
  }
}
