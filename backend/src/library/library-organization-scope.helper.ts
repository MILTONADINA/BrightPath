import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActorOrganizationScope,
  assertScopeCoversOrganization,
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import {
  assertOrganizationAccessibleToActor,
  resolveActorCapabilityOrganizationId,
} from '../common/organization-tenant-guard';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import type { LibraryCapability } from '../common/graph-library-policy-helper';
import { logLibraryDenial } from './library-observability.helper';

/**
 * INV-TENANCY-002 — a tenant may contain several schools. Library catalogue
 * rows carry the canonical school key; circulation rows inherit it through
 * their required book relation. Prisma's backend role bypasses RLS, so these
 * relation predicates are the isolation boundary for every library query.
 *
 * `library_books.organization_id` is NOT NULL (as is every BPA-LIBRARY table's),
 * so the predicate is the school list alone: see `libraryRecordScopeWhere`.
 */
/**
 * The SQL twin of `libraryRecordScopeWhere` for a `SELECT ... FOR UPDATE`: a
 * lock is taken only on a row in the caller's schools, so locking never holds,
 * nor by its wait distinguishes, another school's book from a missing one.
 */
export function libraryLockSchoolPredicate(
  scope: ActorOrganizationScope,
): Prisma.Sql {
  return scope.tenantWide
    ? Prisma.empty
    : Prisma.sql`AND organization_id = ANY(${scope.organizationIds}::uuid[])`;
}

export function libraryBookOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.library_booksWhereInput {
  return libraryRecordScopeWhere<Prisma.library_booksWhereInput>(scope);
}

export function libraryBorrowingOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.library_borrowingsWhereInput {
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
  /** The BPA-LIBRARY operation, when the miss is to be counted as a denial. */
  operation?: string,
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
  if (!borrower) {
    if (operation) {
      logLibraryDenial(operation, 'SCOPE_MISS', tenantId, organizationId);
    }
    throw new NotFoundException('Borrower not found');
  }
}

/**
 * BPA-LIBRARY capability -> role-row map (cross-spec convention 20: the dotted
 * names are working labels and no label creates authority by itself).
 *
 * Authority is the caller's school-scoped `user_roles` row for the role set of
 * the capability, resolved through the same ADR-006 primitive every other
 * module uses. Until feature 30 delivers capability grants this is the only
 * grant store: the decide-appeal set deliberately excludes the librarian and
 * the plain administrator, so no desk role label can decide an appeal, and the
 * review sets are separate from the record sets.
 */
export const LIBRARY_CAPABILITY_ROLES: Readonly<
  Record<LibraryCapability, readonly AppRole[]>
> = {
  'library.catalogue.write': [APP_ROLES.ADMIN, APP_ROLES.LIBRARIAN],
  'library.copy.write': [APP_ROLES.ADMIN, APP_ROLES.LIBRARIAN],
  'library.licence.write': [APP_ROLES.ADMIN, APP_ROLES.LIBRARIAN],
  'library.reserve': [
    APP_ROLES.ADMIN,
    APP_ROLES.LIBRARIAN,
    APP_ROLES.TEACHER,
    APP_ROLES.STUDENT,
  ],
  'library.loan.commit': [APP_ROLES.ADMIN, APP_ROLES.LIBRARIAN],
  'library.return.record': [APP_ROLES.ADMIN, APP_ROLES.LIBRARIAN],
  'library.loss.record': [APP_ROLES.ADMIN, APP_ROLES.LIBRARIAN],
  'library.loss.review': [
    APP_ROLES.ADMIN,
    APP_ROLES.PRINCIPAL,
    APP_ROLES.SCHOOL_OWNER,
    APP_ROLES.OWNER,
    APP_ROLES.ORG_ADMIN,
  ],
  'library.fine.assess': [APP_ROLES.ADMIN, APP_ROLES.LIBRARIAN],
  'library.fine.decide-appeal': [
    APP_ROLES.PRINCIPAL,
    APP_ROLES.SCHOOL_OWNER,
    APP_ROLES.OWNER,
    APP_ROLES.ORG_ADMIN,
  ],
};

/**
 * The schools in which the caller's role rows grant `capability`. A caller with
 * no role row for it is denied and the denial is counted (`library.access.denied`,
 * the capability as the operation, no request id).
 */
export async function resolveLibraryCapabilityScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capability: LibraryCapability,
): Promise<ActorOrganizationScope> {
  try {
    return await resolveActorCapabilityOrganizationScope(
      prisma,
      tenantId,
      actorUserId,
      LIBRARY_CAPABILITY_ROLES[capability],
    );
  } catch (error) {
    if (error instanceof ForbiddenException) {
      logLibraryDenial(capability, 'CAPABILITY_MISS', tenantId);
    }
    throw error;
  }
}

/**
 * The school a NEW record is filed under: a named school only when the
 * caller's role row covers it, otherwise the one school the caller's authority
 * unambiguously names. A client-supplied school is a request, never authority.
 */
export async function resolveLibraryWriteOrganization(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capability: LibraryCapability,
  requestedOrganizationId?: string | null,
): Promise<string> {
  const roles = LIBRARY_CAPABILITY_ROLES[capability];
  if (
    requestedOrganizationId !== undefined &&
    requestedOrganizationId !== null
  ) {
    try {
      await assertOrganizationAccessibleToActor(
        prisma,
        tenantId,
        actorUserId,
        requestedOrganizationId,
        roles,
      );
    } catch (error) {
      // A named school the caller's role rows do not cover; the id is not logged.
      if (error instanceof ForbiddenException) {
        logLibraryDenial(capability, 'SCOPE_MISS', tenantId);
      }
      throw error;
    }
    return requestedOrganizationId;
  }
  // No school named: the caller must hold the capability somewhere (a miss is
  // counted here) before the one unambiguous school is chosen from their rows.
  await resolveLibraryCapabilityScope(
    prisma,
    tenantId,
    actorUserId,
    capability,
  );
  return resolveActorCapabilityOrganizationId(
    prisma,
    tenantId,
    actorUserId,
    roles,
  );
}

/**
 * Scope predicate for the library tables, which all carry `organization_id`
 * directly. The type argument is the table's Prisma where input.
 *
 * A tenant-wide caller adds no school predicate; a school-bound caller sees
 * exactly the schools its capability rows name. There is deliberately NO
 * `{ organization_id: null }` arm: a NULL school is never a wildcard
 * (ADR-006 decision 5), and these columns are NOT NULL, where Prisma rejects a
 * `null` filter with a PrismaClientValidationError (answered as a misleading
 * HTTP 400, so the failure never reached Sentry). The common
 * `organizationRecordScopeWhere()` carries that null arm for nullable legacy
 * columns and must not be reused for the library tables. The one nullable
 * column, `library_reservations.organization_id` (the legacy hold rows), is
 * likewise never matched by a school-bound caller.
 */
export function libraryRecordScopeWhere<T = Record<string, unknown>>(
  scope: ActorOrganizationScope,
): T {
  // Delegates to the shared required-column predicate (no NULL branch).
  return requiredOrganizationRecordScopeWhere(scope) as T;
}

/** Provisional planning values (SECURITY_SPEC 1.2); LB-34 calibrates them. */
export const LIBRARY_THROTTLE = {
  DESK: { long: { ttl: 60_000, limit: 60 } },
  FINE: { long: { ttl: 60_000, limit: 20 } },
} as const;

/** Short names for the capability vocabulary, used by route declarations. */
export const LIB_CAP = {
  title: 'library.catalogue.write',
  copy: 'library.copy.write',
  licence: 'library.licence.write',
  reserve: 'library.reserve',
  loan: 'library.loan.commit',
  ret: 'library.return.record',
  lossRecord: 'library.loss.record',
  lossReview: 'library.loss.review',
  assess: 'library.fine.assess',
  decide: 'library.fine.decide-appeal',
} as const satisfies Record<string, LibraryCapability>;

/** Roles that can hold a borrower record; standing itself is checked by the service. */
export const LIBRARY_BORROWER_ROLES: readonly AppRole[] = [
  APP_ROLES.STUDENT,
  APP_ROLES.TEACHER,
  APP_ROLES.CLASS_TEACHER,
  APP_ROLES.HOD,
  APP_ROLES.LIBRARIAN,
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
];
