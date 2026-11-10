import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import { resolveLibraryActorScope } from './library-organization-scope.helper';
import { lockLicence } from './library-licence-lock.helper';

/**
 * US-23.3 / BP-LIBRARY-LICENCE-REGISTER-001 (FR-016). A digital seat is granted
 * only on an active licence with a free concurrent seat, inside a transaction
 * that locks the licence row. Release is never refused for expiry: a licence that
 * has expired or is exhausted still completes returns and reconciliations.
 */
@Injectable()
export class LibraryLicenceSeatsService {
  constructor(private prisma: PrismaService) {}

  async grantSeat(
    licenceId: string,
    holderId: string,
    tenantId: string,
    actorUserId: string,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return this.prisma.$transaction(async (tx) => {
      const licence = await lockLicence(tx, licenceId, tenantId, scope);
      if (licence.expires_at.getTime() <= Date.now()) {
        throw new ForbiddenException('Licence is not active');
      }
      const seated = await tx.library_licence_seats.count({
        where: {
          tenant_id: tenantId,
          licence_id: licenceId,
          released_at: null,
        },
      });
      if (seated >= licence.concurrency_limit) {
        throw new ForbiddenException('Licence seats are exhausted');
      }
      const seat = await tx.library_licence_seats.create({
        data: {
          tenant_id: tenantId,
          licence_id: licenceId,
          holder_id: holderId,
        },
      });
      await auditLibraryMutation(tx, {
        tenantId,
        actorUserId,
        schoolId: licence.organization_id,
        action: 'CREATE',
        resourceType: 'LibraryLicence',
        resourceId: licenceId,
        changes: { operation: 'licence.seat.grant' },
      });
      return seat;
    });
  }

  /** Release is allowed on an expired or exhausted licence; it is replay-safe. */
  async releaseSeat(seatId: string, tenantId: string, actorUserId: string) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return this.prisma.$transaction(async (tx) => {
      const seat = await tx.library_licence_seats.findFirst({
        where: {
          id: seatId,
          tenant_id: tenantId,
          library_licences: requiredOrganizationRecordScopeWhere(scope),
        },
        include: { library_licences: true },
      });
      if (!seat) throw new NotFoundException('Seat not found');
      if (seat.released_at) return seat;
      await tx.library_licence_seats.updateMany({
        where: { id: seatId, tenant_id: tenantId, released_at: null },
        data: { released_at: new Date() },
      });
      await auditLibraryMutation(tx, {
        tenantId,
        actorUserId,
        schoolId: seat.library_licences.organization_id,
        action: 'UPDATE',
        resourceType: 'LibraryLicence',
        resourceId: seat.licence_id,
        changes: { operation: 'licence.seat.release' },
      });
      return tx.library_licence_seats.findFirst({
        where: { id: seatId, tenant_id: tenantId },
      });
    });
  }
}
