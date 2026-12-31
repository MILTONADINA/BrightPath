import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import { resolveLibraryActorScope } from './library-organization-scope.helper';
import { lockLicence } from './library-licence-lock.helper';
import { requireTenantPerson } from '../common/tenant-target.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';

/**
 * US-23.3 / BP-LIBRARY-LICENCE-REGISTER-001 (FR-016). A digital seat is granted
 * only on an active licence with a free concurrent seat, inside a transaction
 * that locks the licence row. Release is never refused for expiry: a licence that
 * has expired or is exhausted still completes returns and reconciliations.
 * FR-003: grant and release each take an intent_id; a replay returns the seat the
 * first intent produced and changes nothing again.
 */
@Injectable()
export class LibraryLicenceSeatsService {
  constructor(private prisma: PrismaService) {}

  async grantSeat(
    licenceId: string,
    holderId: string,
    tenantId: string,
    actorUserId: string,
    intentId: string,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return this.prisma.$transaction(async (tx) => {
      const licence = await lockLicence(tx, licenceId, tenantId, scope);
      return runLibraryIntent(
        tx,
        {
          tenantId,
          organizationId: licence.organization_id,
          operation: 'licence.seat.grant',
          intentId,
        },
        libraryIntentDigest('licence.seat.grant', {
          licence_id: licenceId,
          holder_id: holderId,
        }),
        async () => {
          // INV-TENANCY-100: the holder is a user of the licence's school.
          await requireTenantPerson(
            tx,
            tenantId,
            holderId,
            'Seat holder not found',
            licence.organization_id,
          );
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
        },
        (resourceId) =>
          tx.library_licence_seats.findFirst({
            where: { id: resourceId, tenant_id: tenantId },
          }),
      );
    });
  }

  /** Release is allowed on an expired or exhausted licence; it is replay-safe. */
  async releaseSeat(
    seatId: string,
    tenantId: string,
    actorUserId: string,
    intentId: string,
  ) {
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
      return runLibraryIntent(
        tx,
        {
          tenantId,
          organizationId: seat.library_licences.organization_id,
          operation: 'licence.seat.release',
          intentId,
        },
        libraryIntentDigest('licence.seat.release', { seat_id: seatId }),
        async () => {
          if (!seat.released_at) {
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
          }
          return readSeat(tx, seatId, tenantId);
        },
        (resourceId) => readSeat(tx, resourceId, tenantId),
      );
    });
  }
}

/** Reads a seat in its tenant; the row shape is the one the routes return. */
async function readSeat(
  tx: Prisma.TransactionClient,
  seatId: string,
  tenantId: string,
) {
  const row = await tx.library_licence_seats.findFirst({
    where: { id: seatId, tenant_id: tenantId },
  });
  if (!row) throw new NotFoundException('Seat not found');
  return row;
}
