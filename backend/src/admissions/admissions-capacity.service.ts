import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { inForce } from './admissions-effective-window.helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { isUniqueViolation } from './admissions-write-error.helper';
import {
  capacityExhausted,
  lowestFreeSlot,
  offerNotFound,
  reservationReplayOrConflict,
  ReservationView,
  toReservationView,
} from './admissions-capacity-helper';
import { ReserveCapacityDto } from './dto/reserve-capacity.dto';

const ATTEMPTS = 3;

/**
 * BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005). Reserves one exact place for an
 * ISSUED offer from authoritative reservations, never a counter: each active
 * reservation holds one slot in 1..capacity of the school's latest published
 * capacity version, and the database refuses a second holder of a slot. The slot
 * is chosen, written and audited in one transaction; a race lost on the unique
 * index re-reads and ends in CAPACITY_EXHAUSTED. Reserving creates no acceptance,
 * enrolment, payment or guardian link.
 */
@Injectable()
export class AdmissionsCapacityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async reserve(
    tenantId: string,
    offerId: string,
    dto: ReserveCapacityDto,
    actorId: string,
  ): Promise<ReservationView> {
    await this.scope.assert(
      tenantId,
      actorId,
      dto.organization_id,
      'admissions.capacity_reserve',
      'Offer not found.',
    );
    for (let attempt = 1; ; attempt += 1) {
      const replay = await this.findReplay(tenantId, dto);
      if (replay) return reservationReplayOrConflict(replay, offerId, dto);
      try {
        return await this.reserveOnce(tenantId, offerId, dto, actorId);
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        if (attempt >= ATTEMPTS) throw this.contended();
      }
    }
  }

  private async reserveOnce(
    tenantId: string,
    offerId: string,
    dto: ReserveCapacityDto,
    actorId: string,
  ): Promise<ReservationView> {
    const offer = await this.prisma.admission_offers.findFirst({
      where: {
        id: offerId,
        tenant_id: tenantId,
        organization_id: dto.organization_id,
      },
      select: {
        id: true,
        application_id: true,
        offer_state: true,
        expires_at: true,
      },
    });
    if (!offer) throw offerNotFound();
    if (offer.offer_state !== 'ISSUED') {
      throw new DomainException(
        ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
        'Only a current offer can hold a place.',
      );
    }
    const place = {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      programme_id: dto.programme_id,
      period_id: dto.period_id,
    };
    const reserve = async (tx: Prisma.TransactionClient) => {
      // Match publication/reservation INSERT guards before selecting a version.
      // A policy committed while this lock waits must govern this reservation.
      const school = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.organizations
        WHERE tenant_id = ${tenantId}::uuid AND id = ${dto.organization_id}::uuid
          AND type = 'school' AND is_active IS NOT FALSE AND archived_at IS NULL
        FOR UPDATE`;
      if (school.length !== 1) throw offerNotFound();
      const version = inForce(
        await tx.admission_capacity_versions.findFirst({
          where: place,
          orderBy: { version: 'desc' },
        }),
      );
      if (!version) {
        throw new DomainException(
          ErrorCode.ADMISSIONS_CAPACITY_NOT_CONFIGURED,
          'No capacity is published for this programme and period.',
        );
      }
      const mine = await tx.admission_capacity_reservations.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          offer_id: offerId,
          state: 'RESERVED',
        },
        select: { id: true },
      });
      if (mine) {
        throw new DomainException(
          ErrorCode.ADMISSIONS_CAPACITY_ALREADY_RESERVED,
          'This offer already holds a place.',
        );
      }
      const held = await tx.admission_capacity_reservations.findMany({
        where: { ...place, state: 'RESERVED' },
        select: { slot_no: true },
        orderBy: { slot_no: 'asc' },
        take: version.capacity,
      });
      const slot = lowestFreeSlot(
        held.map((row) => row.slot_no),
        version.capacity,
      );
      if (slot === null) throw capacityExhausted();
      const row = await tx.admission_capacity_reservations.create({
        data: {
          ...place,
          offer_id: offerId,
          application_id: offer.application_id,
          capacity_version_id: version.id,
          slot_no: slot,
          expires_at: offer.expires_at,
          reserved_by: actorId,
          intent_id: dto.intent_id,
        },
      });
      await recordAdmissionFact(
        tx,
        this.audit,
        {
          tenantId,
          userId: actorId,
          action: 'CREATE',
          resourceType: 'AdmissionCapacityReservation',
          resourceId: row.id,
          schoolId: dto.organization_id,
          changes: { slot_no: slot, capacity_version: version.version },
        },
        'ADMISSION_CAPACITY_RESERVED',
      );
      return toReservationView(row);
    };
    return this.prisma.$transaction(reserve, {
      isolationLevel: 'ReadCommitted',
    });
  }

  private findReplay(tenantId: string, dto: ReserveCapacityDto) {
    return this.prisma.admission_capacity_reservations.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        intent_id: dto.intent_id,
      },
    });
  }

  private contended(): DomainException {
    return new DomainException(
      ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
      'Capacity changed concurrently; retry the request.',
    );
  }
}
