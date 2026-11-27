import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { toCursorPage } from '../common/keyset-pagination.helper';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import type { LibraryCursorListQueryDto } from './dto/library-cursor-list.dto';
import type {
  LibraryAllocationListQueryDto,
  LibraryDeskLoanListQueryDto,
  LibraryLossListQueryDto,
} from './dto/library-reads.dto';
import {
  libraryPageCursor,
  libraryPageLimit,
} from './library-list-pages.helper';

/**
 * FR-006 read routes (custody, losses, allocations, desk loans). Every read is
 * bound to the caller's tenant and ONE leaf school derived from the verified
 * principal (ADR-006), and every Prisma query predicates both: Prisma runs as
 * service_role and bypasses RLS. An id from another school or tenant reads as
 * the uniform 404.
 */
export interface LibraryReadScope {
  tenantId: string;
  organizationId: string;
}

/** Library staff roles only derive the school; the capability is the authority. */
const LIBRARY_READ_SCOPE_ROLES = ['admin', 'librarian'] as const;

export async function resolveLibraryReadScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
): Promise<LibraryReadScope> {
  // OPEN QUESTION (FR-006): a tenant-wide actor of a multi-school tenant has no
  // school selector on these reads, so the resolver refuses rather than guess.
  const organizationId = await resolveActorCapabilityOrganizationId(
    prisma,
    tenantId,
    actorUserId,
    [...LIBRARY_READ_SCOPE_ROLES],
  );
  return { tenantId, organizationId };
}

const ORDER = [{ created_at: 'desc' as const }, { id: 'desc' as const }];
/** A loss has one record, at most one review and a bounded correction chain. */
export const MAX_VERSIONS_PER_LOSS = 50;

/** GET /library/copies/:id/custody: the copy's append-only custody transitions. */
export async function listCopyCustodyPage(
  prisma: PrismaService,
  scope: LibraryReadScope,
  copyId: string,
  query: LibraryCursorListQueryDto,
) {
  const copy = await prisma.library_copies.findFirst({
    where: {
      id: copyId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: { id: true },
  });
  if (!copy) throw new NotFoundException('Copy not found');
  const limit = libraryPageLimit(query);
  const where = {
    tenant_id: scope.tenantId,
    copy_id: copyId,
    library_copies: { is: { organization_id: scope.organizationId } },
  };
  const [rows, total] = await Promise.all([
    prisma.library_copy_custody.findMany({
      where,
      orderBy: ORDER,
      take: limit + 1,
      ...libraryPageCursor(query),
    }),
    prisma.library_copy_custody.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}

type LossFact = {
  loss_id: string;
  copy_id: string;
  version: number;
  event: string;
  kind: string;
  decision: string | null;
};

/** One loss record: its versions oldest first, its current kind and review state. */
export function toLossRecord<T extends LossFact>(versions: T[]) {
  const sorted = [...versions].sort((a, b) => a.version - b.version);
  const current = sorted[sorted.length - 1];
  const review = sorted.find((v) => v.event === 'reviewed');
  return {
    loss_id: current.loss_id,
    copy_id: current.copy_id,
    current_version: current.version,
    current_kind: current.kind,
    review_state: review?.decision ?? 'pending_review',
    versions: sorted,
  };
}

/** GET /library/losses: loss records (record, review and correction versions). */
export async function listLossesPage(
  prisma: PrismaService,
  scope: LibraryReadScope,
  query: LibraryLossListQueryDto,
) {
  const limit = libraryPageLimit(query);
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    version: 1,
    event: 'recorded',
    ...(query.copy_id ? { copy_id: query.copy_id } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.library_loss_facts.findMany({
      where,
      orderBy: ORDER,
      take: limit + 1,
      ...libraryPageCursor(query),
    }),
    prisma.library_loss_facts.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  const lossIds = page.data.map((r) => r.loss_id);
  const versions = lossIds.length
    ? await prisma.library_loss_facts.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          loss_id: { in: lossIds },
        },
        orderBy: [{ loss_id: 'asc' }, { version: 'asc' }],
        take: lossIds.length * MAX_VERSIONS_PER_LOSS,
      })
    : [];
  return {
    ...page,
    data: page.data.map((first) =>
      toLossRecord(versions.filter((v) => v.loss_id === first.loss_id)),
    ),
  };
}

/** GET /library/losses/:id: one loss with every appended version. */
export async function getLossRecord(
  prisma: PrismaService,
  scope: LibraryReadScope,
  lossId: string,
) {
  const versions = await prisma.library_loss_facts.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      loss_id: lossId,
    },
    orderBy: { version: 'asc' },
    take: MAX_VERSIONS_PER_LOSS,
  });
  if (versions.length === 0) throw new NotFoundException('Loss not found');
  return toLossRecord(versions);
}

/** GET /library/reservations/allocations: copy and licence allocation holds. */
export async function listAllocationsPage(
  prisma: PrismaService,
  scope: LibraryReadScope,
  query: LibraryAllocationListQueryDto,
) {
  const limit = libraryPageLimit(query);
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    OR: [{ copy_id: { not: null } }, { licence_id: { not: null } }],
    ...(query.status ? { status: query.status } : {}),
    ...(query.copy_id ? { copy_id: query.copy_id } : {}),
    ...(query.licence_id ? { licence_id: query.licence_id } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.library_reservations.findMany({
      where,
      orderBy: ORDER,
      take: limit + 1,
      ...libraryPageCursor(query),
    }),
    prisma.library_reservations.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}

/** GET /library/loans: copy-bound loans for the desk, optionally open only. */
export async function listDeskLoansPage(
  prisma: PrismaService,
  scope: LibraryReadScope,
  query: LibraryDeskLoanListQueryDto,
) {
  const limit = libraryPageLimit(query);
  const returned =
    query.open === true
      ? { returned_date: null }
      : query.open === false
        ? { returned_date: { not: null } }
        : {};
  const where = {
    tenant_id: scope.tenantId,
    copy_id: query.copy_id ?? { not: null },
    library_copies: { is: { organization_id: scope.organizationId } },
    ...returned,
  };
  const [rows, total] = await Promise.all([
    prisma.library_borrowings.findMany({
      where,
      select: {
        id: true,
        copy_id: true,
        book_id: true,
        borrower_id: true,
        borrower_type: true,
        borrowed_date: true,
        due_date: true,
        returned_date: true,
        created_at: true,
      },
      orderBy: ORDER,
      take: limit + 1,
      ...libraryPageCursor(query),
    }),
    prisma.library_borrowings.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
