import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { RecordAccommodationDecisionDto } from './dto/university-exam-accommodation.dto';
import {
  projectOperational,
  type AccommodationProjectionRow,
} from './university-exam-accommodation.helper';

/**
 * FR-019 accommodation decisions. A decision is an append-only version bound
 * to the registration; the caller's expected_version must equal the current
 * latest version (stale writers are refused). A replayed intent returns the
 * original decision. Projection exposes operational fields only.
 */
@Injectable()
export class UniversityExamAccommodationService {
  constructor(private readonly prisma: PrismaService) {}

  async recordDecision(
    context: UniversityAuthorizationContext,
    registrationId: string,
    dto: RecordAccommodationDecisionDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;

    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameOrConflict(replay, registrationId, dto);

    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: registrationId, tenant_id: tenantId },
        select: { id: true },
      });
    if (!registration) {
      throw new NotFoundException('Exam registration not found for tenant');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest =
          await tx.university_exam_accommodation_decisions.findFirst({
            where: { tenant_id: tenantId, registration_id: registrationId },
            orderBy: { decision_version: 'desc' },
            select: { decision_version: true },
          });
        const current = latest?.decision_version ?? 0;
        if (current !== dto.expected_version) {
          throw new ConflictException(
            'Accommodation decision changed; re-read the latest version',
          );
        }
        return tx.university_exam_accommodation_decisions.create({
          data: {
            tenant_id: tenantId,
            registration_id: registrationId,
            decision_version: current + 1,
            decision_status: dto.decision_status,
            operational_adjustments: [...dto.operational_adjustments],
            reason: dto.reason.trim(),
            recorded_by: userId,
            intent_id: dto.intent_id,
          },
        });
      });
    } catch (error) {
      // A racing writer of the same intent or version: the other transaction
      // won. A replay of the same intent returns the winner.
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.sameOrConflict(winner, registrationId, dto);
        throw new ConflictException(
          'Accommodation decision changed; re-read the latest version',
        );
      }
      throw error;
    }
  }

  /**
   * Operational projection for a timetable slot: each seated registration with
   * its latest decision's operational adjustments. No reason, actor or basis.
   */
  async projectForTimetable(
    context: UniversityAuthorizationContext,
    slotId: string,
  ): Promise<AccommodationProjectionRow[]> {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: slotId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!slot) {
      throw new NotFoundException('Exam timetable slot not found for tenant');
    }
    const seats = await this.prisma.university_exam_seat_reservations.findMany({
      where: { tenant_id: tenantId, timetable_id: slotId },
      orderBy: { seat_number: 'asc' },
      select: { registration_id: true, seat_number: true },
      take: 100,
    });
    const registrationIds = seats.map((s) => s.registration_id);
    const decisions =
      registrationIds.length === 0
        ? []
        : await this.prisma.university_exam_accommodation_decisions.findMany({
            // prisma-scan-allow-unbounded: bounded by the registration_id IN (...)
            // set taken from the already-capped (take:100) seat rows above.
            where: {
              tenant_id: tenantId,
              registration_id: { in: registrationIds },
            },
            orderBy: { decision_version: 'desc' },
            distinct: ['registration_id'],
            select: {
              registration_id: true,
              decision_status: true,
              operational_adjustments: true,
              decision_version: true,
            },
            take: 100,
          });
    const latest = new Map(decisions.map((d) => [d.registration_id, d]));
    return seats.map((seat) =>
      projectOperational(seat, latest.get(seat.registration_id)),
    );
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_accommodation_decisions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict(
    existing: { registration_id: string; decision_status: string },
    registrationId: string,
    dto: RecordAccommodationDecisionDto,
  ) {
    if (
      existing.registration_id !== registrationId ||
      existing.decision_status !== dto.decision_status
    ) {
      throw new ConflictException(
        'intent_id was already used for another accommodation decision',
      );
    }
    return existing;
  }
}
