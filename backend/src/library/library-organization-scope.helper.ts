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

export function libraryBorrowingOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.library_borrowingsWhereInput {
  return { library_books: libraryBookOrganizationWhere(scope) };
}

export function libraryReservationOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.library_reservationsWhereInput {
  return { library_books: libraryBookOrganizationWhere(scope) };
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
