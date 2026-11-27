import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { RecordSittingAttendanceDto } from './dto/university-exam-sitting-attendance.dto';

/**
 * FR-020 sitting attendance: the source the sitting-attendance report reads.
 * One immutable row per candidate and published slot; the candidate must hold
 * an exact seat reservation for that slot. A replayed intent returns the first
 * row; a second status for the same candidate is a conflict, never an overwrite.
 */
@Injectable()
export class UniversityExamSittingAttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    context: UniversityAuthorizationContext,
    slotId: string,
    dto: RecordSittingAttendanceDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameOrConflict(replay, slotId, dto);
    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: slotId, tenant_id: tenantId },
      select: { id: true, published_at: true },
    });
    if (!slot) {
      throw new NotFoundException('Exam timetable slot not found for tenant');
    }
    if (!slot.published_at) {
      throw new ConflictException('Attendance needs a published slot');
    }
    const seat = await this.prisma.university_exam_seat_reservations.findFirst({
      where: {
        tenant_id: tenantId,
        timetable_id: slotId,
        registration_id: dto.registration_id,
      },
      select: { id: true },
    });
    if (!seat) {
      throw new ConflictException(
        'Candidate holds no seat reservation for this slot',
      );
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.university_exam_sitting_attendance.create({
          data: {
            tenant_id: tenantId,
            timetable_id: slotId,
            registration_id: dto.registration_id,
            attendance_status: dto.attendance_status,
            recorded_by: userId,
            intent_id: dto.intent_id,
          },
        });
        await tx.security_audit_log.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            event_type: 'university.exam_sitting.attendance_recorded',
            severity: 'info',
            description: 'Exam sitting attendance recorded',
            metadata: { attendance_status: dto.attendance_status },
          },
        });
        return row;
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code !== 'P2002') throw error;
      const winner = await this.findReplay(tenantId, dto.intent_id);
      if (winner) return this.sameOrConflict(winner, slotId, dto);
      throw new ConflictException(
        'Attendance for this candidate and slot is already recorded',
      );
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_sitting_attendance.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict<
    T extends {
      timetable_id: string;
      registration_id: string;
      attendance_status: string;
    },
  >(row: T, slotId: string, dto: RecordSittingAttendanceDto): T {
    const same =
      row.timetable_id === slotId &&
      row.registration_id === dto.registration_id &&
      row.attendance_status === dto.attendance_status;
    if (!same) {
      throw new ConflictException(
        'This intent was already used for a different attendance record',
      );
    }
    return row;
  }
}
