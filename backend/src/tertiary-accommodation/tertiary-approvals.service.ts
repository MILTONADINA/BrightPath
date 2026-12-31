import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import {
  accommodationWrite,
  findAllocation,
  findHostel,
  recordAccommodationFact,
} from './tertiary-accommodation.helper';
import { allocationView, hostelView } from './tertiary-accommodation.view';
import { lockActiveLearner } from './tertiary-allocation-learner.helper';
import {
  assertReviewed,
  assertSecondPerson,
  awaitingApproval,
} from './tertiary-stay.helper';

/** Feature 06 FR-019: the second person's approval of a draft. */
@Injectable()
export class TertiaryApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  hostel(actor: AccommodationActor, hostelId: string, reviewed: number) {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const hostel = await findHostel(tx, actor, hostelId);
      if (!awaitingApproval(hostel)) return hostelView(hostel);
      assertReviewed(hostel.version, reviewed);
      const authored = await tx.hostel_authors.findFirst({
        where: {
          tenant_id: actor.tenantId,
          hostel_id: hostel.id,
          author_id: actor.actorId,
        },
      });
      assertSecondPerson(
        authored ? { drafted_by: actor.actorId } : hostel,
        actor.actorId,
      );
      const approved = await tx.university_hostels.update({
        where: { id: hostel.id, tenant_id: actor.tenantId },
        data: { approved_by: actor.actorId, approved_at: new Date() },
      });
      await recordAccommodationFact(tx, actor, {
        schoolId: hostel.organization_id,
        action: 'tertiary.hostel.approved',
        resourceType: 'Hostel',
        resourceId: hostel.id,
      });
      return hostelView(approved);
    });
  }

  allocation(
    actor: AccommodationActor,
    allocationId: string,
    reviewed: number,
  ) {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const row = await findAllocation(tx, actor, allocationId);
      const hostel = row.hostel_rooms.university_hostels;
      if (row.status !== 'allocated') {
        throw new ConflictException('Only a stay not yet started is approved.');
      }
      if (!awaitingApproval(row)) {
        return allocationView(row, hostel.id);
      }
      assertSecondPerson(row, actor.actorId);
      assertReviewed(row.version, reviewed);
      if (!hostel.is_active || row.hostel_rooms.is_available === false) {
        throw new ConflictException('The hostel or room is closed.');
      }
      await lockActiveLearner(
        tx,
        actor.tenantId,
        hostel.organization_id,
        row.student_program_enrollment_id,
      );
      const approved = await tx.hostel_allocations.update({
        where: { id: row.id, tenant_id: actor.tenantId },
        data: { approved_by: actor.actorId, approved_at: new Date() },
      });
      await recordAccommodationFact(tx, actor, {
        schoolId: hostel.organization_id,
        action: 'tertiary.hostel_allocation.approved',
        resourceType: 'HostelAllocation',
        resourceId: row.id,
      });
      return allocationView(approved, hostel.id);
    });
  }
}
