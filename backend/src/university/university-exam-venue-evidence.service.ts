import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { RecordVenueEvidenceDto } from './dto/university-exam-venue-evidence.dto';

/**
 * FR-009 venue safety evidence: append-only records with an intent-keyed
 * replay and an explicit withdrawal. Evidence is never deleted, so a past
 * session's basis remains auditable.
 */
@Injectable()
export class UniversityExamVenueEvidenceService {
  constructor(private readonly prisma: PrismaService) {}

  async recordEvidence(
    context: UniversityAuthorizationContext,
    venueId: string,
    dto: RecordVenueEvidenceDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const validFrom = new Date(dto.valid_from);
    const validUntil = new Date(dto.valid_until);
    if (validUntil.getTime() <= validFrom.getTime()) {
      throw new BadRequestException('valid_until must be after valid_from');
    }
    const venue = await this.prisma.university_exam_venues.findFirst({
      where: { id: venueId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!venue) {
      throw new NotFoundException('Exam venue not found for this tenant');
    }
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameOrConflict(replay, venueId, dto);
    try {
      return await this.prisma.university_exam_venue_evidence.create({
        data: {
          tenant_id: tenantId,
          exam_venue_id: venueId,
          evidence_kind: dto.evidence_kind,
          evidence_ref: dto.evidence_ref.trim(),
          valid_from: validFrom,
          valid_until: validUntil,
          recorded_by: userId,
          intent_id: dto.intent_id,
        },
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.sameOrConflict(winner, venueId, dto);
      }
      throw error;
    }
  }

  /** Withdrawal is recorded, not deleted; a withdrawn record stops covering sessions. */
  async withdrawEvidence(
    context: UniversityAuthorizationContext,
    evidenceId: string,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    const result = await this.prisma.university_exam_venue_evidence.updateMany({
      where: { id: evidenceId, tenant_id: tenantId, withdrawn_at: null },
      data: { withdrawn_at: new Date() },
    });
    if (result.count !== 1) {
      throw new ConflictException(
        'Evidence was not found or is already withdrawn',
      );
    }
    return { id: evidenceId, withdrawn: true };
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_venue_evidence.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict(
    existing: {
      exam_venue_id: string;
      evidence_kind: string;
      evidence_ref: string;
    },
    venueId: string,
    dto: RecordVenueEvidenceDto,
  ) {
    if (
      existing.exam_venue_id !== venueId ||
      existing.evidence_kind !== dto.evidence_kind ||
      existing.evidence_ref !== dto.evidence_ref.trim()
    ) {
      throw new ConflictException(
        'intent_id was already used for other evidence',
      );
    }
    return existing;
  }
}
