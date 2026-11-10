import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CancelAllocationDto,
  ReserveAllocationDto,
} from './dto/library-allocation-reservation.dto';
import { reserveLibraryAllocation } from './library-allocation-reservation.helper';
import { cancelLibraryAllocation } from './library-allocation-cancel.helper';

/**
 * US-23.4 / BP-LIBRARY-RESERVE-001 (FR-019). Reserve and cancel one copy or
 * licence allocation. The transaction and its capacity rules live in the helper;
 * this service only checks the caller-supplied expiry against the clock.
 */
@Injectable()
export class LibraryAllocationReservationsService {
  constructor(private prisma: PrismaService) {}

  async reserve(
    data: ReserveAllocationDto,
    tenantId: string,
    actorUserId: string,
  ) {
    const expiresAt = new Date(data.expires_at);
    if (expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Reservation expiry must be in the future');
    }
    return reserveLibraryAllocation(this.prisma, {
      tenantId,
      actorUserId,
      kind: data.resource_kind,
      resourceId: data.resource_id,
      borrowerId: data.borrower_id,
      borrowerType: data.borrower_type,
      expiresAt,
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
