import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CancelAllocationDto,
  LibraryReservationPolicyPublishDto,
  ReserveAllocationDto,
} from './dto/library-allocation-reservation.dto';
import { reserveLibraryAllocation } from './library-allocation-reservation.helper';
import { cancelLibraryAllocation } from './library-allocation-cancel.helper';
import { publishLibraryReservationPolicy } from './library-reservation-policy.helper';

/**
 * US-23.4 / BP-LIBRARY-RESERVE-001 (FR-019). Reserve and cancel one copy or
 * licence allocation. The transaction and its capacity rules live in the helper;
 * the expiry comes from the school's published reservation policy (LB-07).
 */
@Injectable()
export class LibraryAllocationReservationsService {
  constructor(private prisma: PrismaService) {}

  async reserve(
    data: ReserveAllocationDto,
    tenantId: string,
    actorUserId: string,
  ) {
    return reserveLibraryAllocation(this.prisma, {
      tenantId,
      actorUserId,
      kind: data.resource_kind,
      resourceId: data.resource_id,
      borrowerId: data.borrower_id,
      borrowerType: data.borrower_type,
      intentId: data.intent_id,
    });
  }

  publishPolicy(
    data: LibraryReservationPolicyPublishDto,
    tenantId: string,
    actorUserId: string,
  ) {
    return publishLibraryReservationPolicy(this.prisma, {
      tenantId,
      actorUserId,
      organizationId: data.organization_id,
      holdHours: data.hold_hours,
      intentId: data.intent_id,
    });
  }

  async cancel(
    reservationId: string,
    data: CancelAllocationDto,
    tenantId: string,
    actorUserId: string,
  ) {
    return cancelLibraryAllocation(this.prisma, {
      tenantId,
      actorUserId,
      reservationId,
      intentId: data.intent_id,
    });
  }
}
