import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { ReserveExamSeatDto } from './dto/university-exam-seat.dto';

/**
 * FR-010 seat reservations. Each candidate holds at most one seat per slot and
 * each seat number is held once per slot (database unique indexes). A replayed
 * intent returns the original reservation. The aggregate seat count returned by
 * the list is a projection of the exact reservations, never the capacity truth.
 */
@Injectable()
export class UniversityExamSeatsService {
  constructor(private readonly prisma: PrismaService) {}

  async listSeats(context: UniversityAuthorizationContext, slotId: string) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: slotId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!slot) {
      throw new NotFoundException('Exam timetable slot not found for tenant');
    }
    const [seats, allocated] = await Promise.all([
      this.prisma.university_exam_seat_reservations.findMany({
        where: { tenant_id: tenantId, timetable_id: slotId },
        orderBy: { seat_number: 'asc' },
        take: 100,
      }),
      this.prisma.university_exam_seat_reservations.count({
        where: { tenant_id: tenantId, timetable_id: slotId },
      }),
    ]);
    return { seats, students_allocated: allocated };
  }

  async reserveSeat(
    context: UniversityAuthorizationContext,
    slotId: string,
    dto: ReserveExamSeatDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;

    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameOrConflict(replay, slotId, dto);

    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: slotId, tenant_id: tenantId },
      select: {
        id: true,
        exam_period_id: true,
        exam_venue_id: true,
        published_at: true,
      },
    });
    if (!slot) {
      throw new NotFoundException('Exam timetable slot not found for tenant');
    }
    if (!slot.published_at) {
      throw new ConflictException(
        'Slot must be published before seats are reserved',
      );
    }
    if (!slot.exam_venue_id) {
      throw new ConflictException('Slot has no venue to seat candidates in');
    }
    await this.assertSeatInVenue(tenantId, slot.exam_venue_id, dto.seat_number);
    await this.assertCandidateSeatable(tenantId, slot.exam_period_id, dto);

    try {
      return await this.prisma.university_exam_seat_reservations.create({
        data: {
          tenant_id: tenantId,
          timetable_id: slotId,
          registration_id: dto.registration_id,
          seat_number: dto.seat_number,
          recorded_by: userId,
          intent_id: dto.intent_id,
        },
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.sameOrConflict(winner, slotId, dto);
        throw new ConflictException(
          'Candidate or seat is already reserved for this session',
        );
      }
      throw error;
    }
  }

  /** The seat must exist within the venue's active capacity (1..capacity). */
  private async assertSeatInVenue(
    tenantId: string,
    venueId: string,
    seatNumber: number,
  ): Promise<void> {
    const venue = await this.prisma.university_exam_venues.findFirst({
      where: { id: venueId, tenant_id: tenantId },
      select: { capacity: true, is_active: true },
    });
    if (!venue) {
      throw new NotFoundException('Exam venue not found for this tenant');
    }
    if (!venue.is_active || !venue.capacity || seatNumber > venue.capacity) {
      throw new ConflictException('Seat is outside the venue capacity');
    }
  }

  /** The candidate must hold an approved registration for this exam period. */
  private async assertCandidateSeatable(
    tenantId: string,
    examPeriodId: string | null,
    dto: ReserveExamSeatDto,
  ): Promise<void> {
    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: dto.registration_id, tenant_id: tenantId },
        select: { exam_period_id: true, status: true },
      });
    if (!registration) {
      throw new NotFoundException(
        'Exam registration not found for this tenant',
      );
    }
    if (registration.exam_period_id !== examPeriodId) {
      throw new ConflictException(
        'Candidate is not registered for this exam period',
      );
    }
    if (registration.status !== 'approved') {
      throw new ConflictException('Candidate registration is not approved');
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_seat_reservations.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict(
    existing: {
      timetable_id: string;
      registration_id: string;
      seat_number: number;
    },
    slotId: string,
    dto: ReserveExamSeatDto,
  ) {
    if (
      existing.timetable_id !== slotId ||
      existing.registration_id !== dto.registration_id ||
      existing.seat_number !== dto.seat_number
    ) {
      throw new ConflictException(
        'intent_id was already used for another seat',
      );
    }
    return existing;
  }
}
