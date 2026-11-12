import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { RecordCustodyGapDto } from './dto/university-exam-integrity.dto';

/**
 * FR-018 custody gaps. An interrupted paper or digital handover is recorded as
 * an attributable, append-only gap between two named actors. The gap is kept
 * for authorised reconciliation and never reconstructs the missing custody.
 */
@Injectable()
export class UniversityExamCustodyService {
  constructor(private readonly prisma: PrismaService) {}

  async recordGap(
    context: UniversityAuthorizationContext,
    timetableId: string,
    dto: RecordCustodyGapDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    if (dto.gap_from_actor.trim() === dto.gap_to_actor.trim()) {
      throw new BadRequestException('A custody gap needs two different actors');
    }
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameOrConflict(replay, timetableId);

    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: timetableId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!slot)
      throw new NotFoundException('Exam timetable slot not found for tenant');
    try {
      return await this.prisma.university_exam_custody_gaps.create({
        data: {
          tenant_id: tenantId,
          timetable_id: timetableId,
          handover_kind: dto.handover_kind,
          gap_from_actor: dto.gap_from_actor.trim(),
          gap_to_actor: dto.gap_to_actor.trim(),
          gap_reason: dto.gap_reason.trim(),
          recorded_by: userId,
          intent_id: dto.intent_id,
        },
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.sameOrConflict(winner, timetableId);
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_custody_gaps.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict(
    existing: { timetable_id: string },
    timetableId: string,
  ) {
    if (existing.timetable_id !== timetableId) {
      throw new ConflictException(
        'intent_id was already used for another custody gap',
      );
    }
    return existing;
  }
}
