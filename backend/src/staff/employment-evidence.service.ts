import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadScopedStaff } from './employment-appeal.helper';
import { requireComplaintCaseRole } from './employment-case-effect.helper';
import { RecordEvidenceItemDto } from './dto/employment-investigation.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 FR-011: record one attributable evidence, response or accommodation item
 * in an investigation. Only the assigned investigator may record (minimum evidence
 * access). Items are append-only and carry opaque references only (FR-023).
 */
@Injectable()
export class EmploymentEvidenceService {
  constructor(private prisma: PrismaService) {}

  record(
    investigationId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: RecordEvidenceItemDto,
    actorUserId: string,
  ) {
    return this.inTransaction(() =>
      this.prisma.$transaction(async (tx) => {
        const investigation = await tx.employment_investigations.findFirst({
          where: { id: investigationId, tenant_id: tenantId },
        });
        if (!investigation) {
          throw new BadRequestException('Investigation not found');
        }
        const inScope = await loadScopedStaff(
          tx,
          tenantId,
          scope,
          investigation.staff_id,
        );
        if (!inScope) throw new BadRequestException('Investigation not found');
        if (typeof investigation.complaint_id === 'string') {
          await requireComplaintCaseRole(
            tx,
            tenantId,
            investigation.organization_id,
            investigation.complaint_id,
            actorUserId,
            'investigator',
          );
        }

        const replay = await tx.employment_evidence_items.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          if (
            replay.investigation_id === investigation.id &&
            replay.item_kind === dto.item_kind &&
            replay.evidence_version_ref === dto.evidence_version_ref &&
            replay.provenance_ref === dto.provenance_ref
          ) {
            return replay;
          }
          throw new ConflictException(
            'This evidence intent was already used for a different item',
          );
        }

        const actor = await tx.staff.findFirst({
          where: {
            tenant_id: tenantId,
            user_id: actorUserId,
            deleted_at: null,
          },
          select: { id: true },
        });
        // Only the assigned investigator records items: minimum evidence access (FR-011).
        if (!actor || actor.id !== investigation.investigator_staff_id) {
          throw new ForbiddenException(
            'Only the assigned investigator may record items for this investigation',
          );
        }

        const item = await tx.employment_evidence_items.create({
          data: {
            tenant_id: tenantId,
            organization_id: investigation.organization_id,
            investigation_id: investigation.id,
            intent_id: dto.intent_id,
            item_kind: dto.item_kind,
            evidence_version_ref: dto.evidence_version_ref,
            provenance_ref: dto.provenance_ref,
            recorded_by: actorUserId,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: actorUserId,
            action: 'employment_investigation.item_recorded',
            resource_type: 'staff',
            resource_id: investigation.staff_id,
            school_id: investigation.organization_id,
            changes: { item_kind: dto.item_kind },
            status: 'success',
          },
        });
        return item;
      }, SERIALIZABLE),
    );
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
          'This evidence intent was already recorded',
        );
      }
      throw error;
    }
  }
}
