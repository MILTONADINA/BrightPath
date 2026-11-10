import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  libraryBorrowingOrganizationWhere,
  libraryBorrowingSchoolId,
  libraryFineOrganizationWhere,
} from './library-organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';

/**
 * Pay a pending fine and synchronize the linked borrowing in one transaction.
 *
 * library_borrowings.fine_paid is what borrowing/self-service reads expose.
 * Updating only library_fines.status left a successfully paid charge marked
 * unpaid on that loan. The guarded fine transition and the borrowing flag must
 * commit together so a partial failure cannot recreate that disagreement.
 */
export async function markLibraryFinePaid(
  prisma: PrismaService,
  fineId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  actorUserId: string,
) {
  // paid_date is @db.Date, so persist the tenant-local calendar day.
  const paidDate = new Date(await resolveTenantLocalDate(prisma, tenantId));
  return prisma.$transaction(async (tx) => {
    const fine = await tx.library_fines.findFirst({
      where: {
        id: fineId,
        tenant_id: tenantId,
        ...libraryFineOrganizationWhere(scope),
      },
      select: {
        id: true,
        borrowing_id: true,
        library_borrowings: {
          select: {
            library_books: { select: { organization_id: true } },
            library_copies: { select: { organization_id: true } },
          },
        },
      },
    });
    if (!fine) throw new NotFoundException('Fine not found');

    // Status guard (mirrors waiveFine): only a PENDING fine may be paid.
    // The bare findFirst-then-update had a TOCTOU race — two concurrent pay
    // requests (double-click / retry) could both pass the check and double-mark
    // the fine paid. Use an atomic guarded write; count===0 means the fine is no
    // longer pending (already paid/waived by the racing request).
    // paid_date is @db.Date: write the tenant-local calendar day (UTC-midnight).
    const now = new Date();
    const { count } = await tx.library_fines.updateMany({
      where: {
        id: fineId,
        tenant_id: tenantId,
        status: 'pending',
        ...libraryFineOrganizationWhere(scope),
      },
      data: { status: 'paid', paid_date: paidDate, updated_at: now },
    });
    if (count === 0) throw new BadRequestException('Fine is not pending');

    const borrowing = await tx.library_borrowings.updateMany({
      where: {
        id: fine.borrowing_id,
        tenant_id: tenantId,
        ...libraryBorrowingOrganizationWhere(scope),
      },
      data: { fine_paid: true, updated_at: now },
    });
    if (borrowing.count === 0) {
      throw new NotFoundException('Borrowing record not found');
    }
    await auditLibraryMutation(tx, {
      tenantId,
      actorUserId,
      schoolId: libraryBorrowingSchoolId(fine.library_borrowings),
      action: 'UPDATE',
      resourceType: 'LibraryFine',
      resourceId: fineId,
      changes: { operation: 'pay', status: 'paid' },
    });

    return tx.library_fines.findFirst({
      where: {
        id: fineId,
        tenant_id: tenantId,
        ...libraryFineOrganizationWhere(scope),
      },
    });
  });
}

/**
 * Waive only a pending fine and persist the authenticated decision-maker in
 * the same compare-and-set write. Without waived_by every authorised write-off
 * was indistinguishable, defeating the schema's waiver audit trail.
 */
export async function markLibraryFineWaived(
  prisma: PrismaService,
  fineId: string,
  tenantId: string,
  reason: string,
  waivedBy: string,
  scope: ActorOrganizationScope,
) {
  const fine = await prisma.library_fines.findFirst({
    where: {
      id: fineId,
      tenant_id: tenantId,
      ...libraryFineOrganizationWhere(scope),
    },
    select: {
      id: true,
      library_borrowings: {
        select: {
          library_books: { select: { organization_id: true } },
          library_copies: { select: { organization_id: true } },
        },
      },
    },
  });
  if (!fine) throw new NotFoundException('Fine not found');

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.library_fines.updateMany({
      where: {
        id: fineId,
        tenant_id: tenantId,
        status: 'pending',
        ...libraryFineOrganizationWhere(scope),
      },
      data: {
        status: 'waived',
        waived_by: waivedBy,
        waived_reason: reason,
        updated_at: new Date(),
      },
    });
    if (count === 0) throw new BadRequestException('Fine is not pending');
    await auditLibraryMutation(tx, {
      tenantId,
      actorUserId: waivedBy,
      schoolId: libraryBorrowingSchoolId(fine.library_borrowings),
      action: 'UPDATE',
      resourceType: 'LibraryFine',
      resourceId: fineId,
      changes: { operation: 'waive', status: 'waived' },
    });
    return tx.library_fines.findFirst({
      where: {
        id: fineId,
        tenant_id: tenantId,
        ...libraryFineOrganizationWhere(scope),
      },
    });
  });
}
