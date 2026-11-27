import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { examClockFor } from './university-exam-clock.helper';
import { RecordInvigilatorAcknowledgmentDto } from './dto/university-exam-invigilator-lifecycle.dto';
import { currentStaffAuthorityWhere } from './university-exam-invigilator-lifecycle.helper';

/**
 * FR-011 acknowledgment record. An append-only fact that a staff member with
 * current authority acknowledged a slot; a replacement under an acknowledgment
 * policy is refused without it. Records are never edited or deleted.
 */
@Injectable()
export class UniversityExamInvigilatorAcknowledgmentService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    context: UniversityAuthorizationContext,
    dto: RecordInvigilatorAcknowledgmentDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const now = new Date();

    const replay =
      await this.prisma.university_exam_invigilator_acknowledgments.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
    if (replay) return this.sameOrConflict(replay, dto);

    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: dto.tertiary_exam_timetable_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!slot) {
      throw new NotFoundException('Exam timetable slot not found for tenant');
    }

    const staff = await this.prisma.staff.findFirst({
      where: {
        id: dto.staff_id,
        tenant_id: tenantId,
        ...currentStaffAuthorityWhere(now),
      },
      select: { id: true },
    });
    if (!staff) {
      throw new ConflictException(
        'Staff authority is not current for this tenant',
      );
    }

    const clock = await examClockFor(this.prisma, tenantId, now);
    try {
      return await this.prisma.university_exam_invigilator_acknowledgments.create(
        {
          data: {
            tenant_id: tenantId,
            tertiary_exam_timetable_id: dto.tertiary_exam_timetable_id,
            staff_id: dto.staff_id,
            acknowledged_by: userId,
            intent_id: dto.intent_id,
            local_time: clock.registered_local_time,
            clock_timezone: clock.clock_timezone,
            acknowledged_instant: clock.registered_instant,
          },
        },
      );
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const winner =
          await this.prisma.university_exam_invigilator_acknowledgments.findFirst(
            { where: { tenant_id: tenantId, intent_id: dto.intent_id } },
          );
        if (winner) return this.sameOrConflict(winner, dto);
        throw new ConflictException(
          'Staff member is already acknowledged for this slot',
        );
      }
      throw error;
    }
  }

  private sameOrConflict(
    existing: { tertiary_exam_timetable_id: string; staff_id: string },
    dto: RecordInvigilatorAcknowledgmentDto,
  ) {
    if (
      existing.tertiary_exam_timetable_id !== dto.tertiary_exam_timetable_id ||
      existing.staff_id !== dto.staff_id
    ) {
      throw new ConflictException(
        'intent_id was already used for another acknowledgment',
      );
    }
    return existing;
  }
}
