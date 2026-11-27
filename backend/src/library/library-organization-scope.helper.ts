import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActorOrganizationScope,
  assertScopeCoversOrganization,
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';

/**
 * INV-TENANCY-002 — a tenant may contain several schools. Library catalogue
 * rows carry the canonical school key; circulation rows inherit it through
 * their required book relation. Prisma's backend role bypasses RLS, so these
 * relation predicates are the isolation boundary for every library query.
 */
export function libraryBookOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.library_booksWhereInput {
  // library_books.organization_id is REQUIRED: no NULL branch.
  return requiredOrganizationRecordScopeWhere(scope);
}

/**
 * A legacy loan or reservation reaches the school through its book. A copy-bound
 * one with no legacy book (BP-LIBRARY-LOAN-DUAL-READ-001) reaches it through its
 * own organization column, so every branch carries an explicit school predicate.
 */
export function libraryBorrowingOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.library_borrowingsWhereInput {
  return {
    OR: [
      { library_books: libraryBookOrganizationWhere(scope) },
      {
        book_id: null,
        library_copies: {
          is: requiredOrganizationRecordScopeWhere(
            scope,
          ) as Prisma.library_copiesWhereInput,
        },
      },
    ],
  };
}

/**
 * The school of a borrowing row: its legacy book's school, or for a copy-bound
 * loan with no book (dual-read) the copy's school. Scope already selected the row.
 */
export function libraryBorrowingSchoolId(borrowing: {
  library_books?: { organization_id: string } | null;
  library_copies?: { organization_id: string } | null;
}): string {
  const school =
    borrowing.library_books?.organization_id ??
    borrowing.library_copies?.organization_id;
  if (!school) throw new NotFoundException('Borrowing record not found');
  return school;
}

export function libraryReservationOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.library_reservationsWhereInput {
  return {
    OR: [
      { library_books: libraryBookOrganizationWhere(scope) },
      {
        book_id: null,
        ...requiredOrganizationRecordScopeWhere(scope),
      } as Prisma.library_reservationsWhereInput,
    ],
  };
}

export function libraryFineOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.library_finesWhereInput {
  return {
    library_borrowings: libraryBorrowingOrganizationWhere(scope),
  };
}

export async function resolveLibraryActorScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
}

export function assertLibraryBookOrganization(
  scope: ActorOrganizationScope,
  organizationId: string | null | undefined,
): void {
  assertScopeCoversOrganization(scope, organizationId, "this book's school");
}

/** A loan/hold may not connect a school-A book to a school-B borrower. */
export async function assertBorrowerInBookOrganization(
  client: Pick<Prisma.TransactionClient, 'students' | 'staff'>,
  borrowerId: string,
  tenantId: string,
  borrowerType: 'student' | 'staff',
  organizationId: string,
): Promise<void> {
  if (!organizationId) {
    throw new ForbiddenException('Book organization scope is required');
  }
  const where = {
    id: borrowerId,
    tenant_id: tenantId,
    organization_id: organizationId,
    deleted_at: null,
  };
  const borrower =
    borrowerType === 'staff'
      ? await client.staff.findFirst({ where, select: { id: true } })
      : await client.students.findFirst({ where, select: { id: true } });
  if (!borrower) throw new NotFoundException('Borrower not found');
}
