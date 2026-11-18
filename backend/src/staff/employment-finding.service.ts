import { requireReplayCaseRole } from './employment-case-effect.helper';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadScopedStaff, type Tx } from './employment-appeal.helper';
import { assertFindingOfficerNotConflicted } from './employment-finding.rules';
import { requireComplaintCaseRole } from './employment-case-effect.helper';
import { CreateEmploymentFindingDto } from './dto/employment-finding.dto';

/**
 * feature-16 FR-009: a finding is recorded only by a human finding officer, citing an
 * evidence version and a notice. It is a separate append-only row; the staff record,
 * salary and payroll are never written. The audit row carries no evidence or notice text.
 */
@Injectable()
export class EmploymentFindingService {
  constructor(private prisma: PrismaService) {}

  async record(
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CreateEmploymentFindingDto,
    actorUserId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) =>
          this.recordInTransaction(
            tx,
            staffId,
            tenantId,
            scope,
            dto,
            actorUserId,
          ),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('This finding intent was already recorded');
      }
      throw error;
    }
  }

  private async recordInTransaction(
    tx: Tx,
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CreateEmploymentFindingDto,
    actorUserId: string,
  ) {
    const staff = await loadScopedStaff(tx, tenantId, scope, staffId);
    if (!staff) throw new BadRequestException('Staff member not found');

    const replay = await tx.employment_findings.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (
        replay.staff_id === staff.id &&
        replay.outcome === dto.outcome &&
        replay.evidence_version_ref === dto.evidence_version_ref &&
        replay.notice_ref === dto.notice_ref
      ) {
        await requireReplayCaseRole(
          tx,
          tenantId,
          staff.organization_id,
          replay.complaint_id,
          actorUserId,
          'finding_officer',
        );
        return replay;
      }
      throw new ConflictException(
        'This finding intent was already used for a different finding',
      );
    }

    const actorStaff = await tx.staff.findFirst({
      where: { tenant_id: tenantId, user_id: actorUserId, deleted_at: null },
      select: { id: true },
    });
    const complaint = dto.complaint_id
      ? await tx.employment_complaints.findFirst({
          where: { id: dto.complaint_id, tenant_id: tenantId },
          select: { id: true, complainant_staff_id: true },
        })
      : null;
    if (dto.complaint_id && !complaint) {
      throw new BadRequestException('Complaint case not found');
    }
    assertFindingOfficerNotConflicted({
      actorStaffId: actorStaff?.id ?? null,
      subjectStaffId: staff.id,
      complainantStaffId: complaint?.complainant_staff_id ?? null,
    });
    if (complaint) {
      await requireComplaintCaseRole(
        tx,
        tenantId,
        staff.organization_id,
        complaint.id,
        actorUserId,
        'finding_officer',
      );
    }

    if (dto.supersedes_finding_id) {
      const earlier = await tx.employment_findings.findFirst({
        where: {
          id: dto.supersedes_finding_id,
          tenant_id: tenantId,
          staff_id: staff.id,
        },
        select: { id: true },
      });
      if (!earlier) {
        throw new UnprocessableEntityException({
          code: 'FINDING_LINEAGE_NOT_FOUND',
          message:
            'A correction must supersede an earlier finding for the same staff member',
        });
      }
    }

    const finding = await tx.employment_findings.create({
      data: {
        tenant_id: tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
        complaint_id: complaint?.id ?? null,
        intent_id: dto.intent_id,
        outcome: dto.outcome,
        evidence_version_ref: dto.evidence_version_ref,
        notice_ref: dto.notice_ref,
        finding_officer_id: actorUserId,
        supersedes_finding_id: dto.supersedes_finding_id ?? null,
      },
    });

    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorUserId,
        action: 'employment_finding.recorded',
        resource_type: 'staff',
        resource_id: staff.id,
        school_id: staff.organization_id,
        changes: {
          outcome: dto.outcome,
          corrects_earlier_finding: dto.supersedes_finding_id !== undefined,
        },
        status: 'success',
      },
    });

    return finding;
  }
}
