import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CheckInDto, CheckOutDto } from './dto/tertiary-accommodation.dto';
import type { HostelAllocationViewDto } from './dto/tertiary-accommodation-response.dto';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import {
  accommodationWrite,
  findAllocation,
  recordAccommodationFact,
} from './tertiary-accommodation.helper';
import { accommodationInvoices } from './tertiary-accommodation-invoice.helper';
import { allocationView, calendarDay } from './tertiary-accommodation.view';
import {
  allocationStudent,
  lockActiveLearner,
} from './tertiary-allocation-learner.helper';
import {
  asDate,
  assertNotFuture,
  recountOccupancy,
} from './tertiary-residency.helper';
import { awaitingApproval } from './tertiary-stay.helper';

type Tx = Prisma.TransactionClient;
type Allocation = Awaited<ReturnType<typeof findAllocation>>;

interface Change {
  action: string;
  data: Prisma.hostel_allocationsUncheckedUpdateInput;
  changes?: { bed_number: string | null };
}

/** Feature 06 FR-015 (J104): check-in, check-out and cancellation. */
@Injectable()
export class TertiaryResidencyService {
  constructor(private readonly prisma: PrismaService) {}

  async checkIn(
    actor: AccommodationActor,
    allocationId: string,
    dto: CheckInDto,
  ): Promise<HostelAllocationViewDto> {
    const day = dto.check_in_date;
    return this.transition(actor, allocationId, async (tx, allocation) => {
      if (allocation.status === 'checked_in') {
        if (calendarDay(allocation.check_in_date) === day) return null;
        throw new ConflictException(
          'The learner is already checked in on another date.',
        );
      }
      if (allocation.status !== 'allocated') {
        throw new ConflictException('Only an allocated bed can be checked in.');
      }
      if (awaitingApproval(allocation)) {
        throw new ConflictException('The stay is not approved yet.');
      }
      await assertNotFuture(
        tx,
        actor.tenantId,
        day,
        'The check-in date is in the future.',
      );
      const room = allocation.hostel_rooms;
      await lockActiveLearner(
        tx,
        actor.tenantId,
        room.university_hostels.organization_id,
        allocation.student_program_enrollment_id,
      );
      // Residents of any semester: an earlier occupant who has not left yet.
      const resident = {
        tenant_id: actor.tenantId,
        hostel_room_id: room.id,
        status: 'checked_in',
      };
      const inBed = await tx.hostel_allocations.findFirst({
        where: { ...resident, bed_number: allocation.bed_number },
        select: { id: true },
      });
      if (inBed) {
        throw new ConflictException('That bed is still occupied.');
      }
      const residents = await tx.hostel_allocations.count({ where: resident });
      if (residents >= room.capacity) {
        throw new ConflictException('The room is still fully occupied.');
      }
      return {
        action: 'tertiary.hostel_allocation.checked_in',
        data: { status: 'checked_in', check_in_date: asDate(day) },
      };
    });
  }

  async checkOut(
    actor: AccommodationActor,
    allocationId: string,
    dto: CheckOutDto,
  ): Promise<HostelAllocationViewDto> {
    const day = dto.check_out_date;
    return this.transition(actor, allocationId, async (tx, allocation) => {
      if (allocation.status === 'checked_out') {
        if (calendarDay(allocation.check_out_date) === day) return null;
        throw new ConflictException(
          'The learner is already checked out on another date.',
        );
      }
      if (allocation.status !== 'checked_in') {
        throw new ConflictException('Only a resident can be checked out.');
      }
      await assertNotFuture(
        tx,
        actor.tenantId,
        day,
        'The check-out date is in the future.',
      );
      const arrived = calendarDay(allocation.check_in_date);
      if (arrived && day < arrived) {
        throw new BadRequestException(
          'The check-out date is before the check-in date.',
        );
      }
      return {
        action: 'tertiary.hostel_allocation.checked_out',
        data: { status: 'checked_out', check_out_date: asDate(day) },
      };
    });
  }

  async cancel(
    actor: AccommodationActor,
    allocationId: string,
  ): Promise<HostelAllocationViewDto> {
    return this.transition(actor, allocationId, async (tx, allocation) => {
      if (allocation.status === 'cancelled') return null;
      if (allocation.status !== 'allocated') {
        throw new ConflictException(
          'Only an allocation that was never checked in can be cancelled.',
        );
      }
      const { live } = await accommodationInvoices(tx, actor.tenantId, {
        allocationId: allocation.id,
        schoolId: allocation.hostel_rooms.university_hostels.organization_id,
        studentId: await allocationStudent(
          tx,
          actor.tenantId,
          allocation.student_program_enrollment_id,
        ),
      });
      if (live) {
        throw new ConflictException(
          'The accommodation invoice is still live; finance must void it first.',
        );
      }
      // Clearing the bed number frees the (room, bed, semester) key; the
      // number stays in the audit fact.
      return {
        action: 'tertiary.hostel_allocation.cancelled',
        data: { status: 'cancelled', bed_number: null },
        changes: { bed_number: allocation.bed_number },
      };
    });
  }

  /** One serialised transition; `null` from `decide` means already done. */
  private transition(
    actor: AccommodationActor,
    allocationId: string,
    decide: (tx: Tx, allocation: Allocation) => Promise<Change | null>,
  ): Promise<HostelAllocationViewDto> {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const allocation = await findAllocation(tx, actor, allocationId);
      const room = allocation.hostel_rooms;
      const change = await decide(tx, allocation);
      if (!change) return allocationView(allocation, room.hostel_id);
      const changed = await tx.hostel_allocations.update({
        where: { id: allocation.id, tenant_id: actor.tenantId },
        data: { ...change.data, updated_at: new Date() },
      });
      await recountOccupancy(tx, actor.tenantId, room);
      await recordAccommodationFact(tx, actor, {
        schoolId: room.university_hostels.organization_id,
        action: change.action,
        resourceType: 'HostelAllocation',
        resourceId: allocation.id,
        changes: change.changes,
      });
      return allocationView(changed, room.hostel_id);
    });
  }
}
