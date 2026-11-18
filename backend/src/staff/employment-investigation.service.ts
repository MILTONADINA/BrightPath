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
import { type Tx } from './employment-appeal.helper';
import {
  assertCaseTransition,
  currentCaseState,
  EMPLOYMENT_CASE_EVENT_KINDS,
} from './employment-complaint-case.rules';
import { assertInvestigatorNotConflicted } from './employment-investigation.rules';
import { requireComplaintCaseRole } from './employment-case-effect.helper';
import { OpenEmploymentInvestigationDto } from './dto/employment-investigation.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 FR-011 and US-16.2: open an investigation on a routed complaint and record
 * attributable evidence. Opening advances the case by exactly one state
 * (investigation_opened). Nothing here writes a finding, sanction or external report.
 */
@Injectable()
export class EmploymentInvestigationService {
  constructor(private prisma: PrismaService) {}

  open(
    complaintId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: OpenEmploymentInvestigationDto,
    actorUserId: string,
  ) {
    return this.inTransaction(() =>
      this.prisma.$transaction(
        (tx) =>
          this.openInTransaction(
            tx,
            complaintId,
            tenantId,
            scope,
            dto,
            actorUserId,
          ),
        SERIALIZABLE,
      ),
    );
  }

  private async openInTransaction(
    tx: Tx,
    complaintId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: OpenEmploymentInvestigationDto,
    actorUserId: string,
  ) {
    const complaint = await tx.employment_complaints.findFirst({
      where: { id: complaintId, tenant_id: tenantId },
      select: { id: true, organization_id: true, complainant_staff_id: true },
    });
    if (!complaint) throw new BadRequestException('Complaint case not found');
    assertScopeCoversOrganization(
      scope,
      complaint.organization_id,
      'the complaint school',
    );

    const replay = await tx.employment_investigations.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (
        replay.complaint_id === complaint.id &&
        replay.staff_id === dto.subject_staff_id &&
        replay.investigator_staff_id === dto.investigator_staff_id
      ) {
        await requireComplaintCaseRole(
          tx,
          tenantId,
          complaint.organization_id,
          complaint.id,
          actorUserId,
          'investigator',
        );
        return replay;
      }
      throw new ConflictException(
        'This investigation intent was already used for a different investigation',
      );
    }

    const schoolStaff = (id: string) =>
      tx.staff.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          organization_id: complaint.organization_id,
          deleted_at: null,
        },
        select: { id: true },
      });
    const subject = await schoolStaff(dto.subject_staff_id);
    if (!subject) {
      throw new BadRequestException(
        'Subject staff member not found in this school',
      );
    }
    const investigator = await schoolStaff(dto.investigator_staff_id);
    if (!investigator) {
      throw new BadRequestException('Investigator not found in this school');
    }
    const actor = await tx.staff.findFirst({
      where: { tenant_id: tenantId, user_id: actorUserId, deleted_at: null },
      select: { id: true },
    });
    assertInvestigatorNotConflicted({
      investigatorStaffId: investigator.id,
      actorStaffId: actor?.id ?? null,
      subjectStaffId: subject.id,
      complainantStaffId: complaint.complainant_staff_id,
    });

    const recorded = await tx.employment_complaint_events.findMany({
      where: { tenant_id: tenantId, complaint_id: complaint.id },
      select: { event_kind: true },
      take: EMPLOYMENT_CASE_EVENT_KINDS.length, // unique per (tenant, complaint, kind)
    });
    assertCaseTransition(currentCaseState(recorded), 'investigation_opened');
    await requireComplaintCaseRole(
      tx,
      tenantId,
      complaint.organization_id,
      complaint.id,
      actorUserId,
      'investigator',
    );

    const investigation = await tx.employment_investigations.create({
      data: {
        tenant_id: tenantId,
        organization_id: complaint.organization_id,
        complaint_id: complaint.id,
        staff_id: subject.id,
        investigator_staff_id: investigator.id,
        intent_id: dto.intent_id,
        opened_by: actorUserId,
      },
    });
    await tx.employment_complaint_events.create({
      data: {
        tenant_id: tenantId,
        organization_id: complaint.organization_id,
        complaint_id: complaint.id,
        intent_id: dto.intent_id,
        event_kind: 'investigation_opened',
        actor_user_id: actorUserId,
      },
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorUserId,
        action: 'employment_investigation.opened',
        resource_type: 'staff',
        resource_id: subject.id,
        school_id: complaint.organization_id,
        changes: {},
        status: 'success',
      },
    });
    return investigation;
  }

  private async inTransaction<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This investigation intent or case state was already recorded',
        );
      }
      throw error;
    }
  }
}
