import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-008 (BP-LIBRARY-CUSTODY-001) / Catalogue view of features/feature-23-library.md:
 * a title's availability is DERIVED from its copies, their open loans and active
 * reservations, never read from a typed counter. A copy counts as available when
 * it is registered and not retired, its custody status is `available`, it has no
 * open loan and no unexpired active reservation.
 */
export interface LibraryTitleAvailability {
  copies_total: number;
  copies_available: number;
}

interface AvailabilityRow {
  title_id: string;
  copies_total: number;
  copies_available: number;
}

const NO_COPIES: LibraryTitleAvailability = {
  copies_total: 0,
  copies_available: 0,
};

/**
 * The one definition of an available copy (alias `c`): registered, custody
 * status `available`, no open loan and no unexpired active reservation. Every
 * availability figure (title page, legacy book list, dashboard stats) uses it.
 */
const AVAILABLE_COPY = Prisma.sql`c.status = 'available'
               AND NOT EXISTS (
                 SELECT 1 FROM public.library_borrowings b
                 WHERE b.copy_id = c.id
                   AND b.tenant_id = c.tenant_id
                   AND b.returned_date IS NULL
               )
               AND NOT EXISTS (
                 SELECT 1 FROM public.library_reservations r
                 WHERE r.copy_id = c.id
                   AND r.tenant_id = c.tenant_id
                   AND r.status = 'active'
                   AND r.expiry_date > now()
               )`;

/** Bounded IN-list size for one availability read. */
const TITLE_CHUNK = 500;

async function readAvailabilityByTitle(
  prisma: PrismaService,
  tenantId: string,
  titleIds: string[],
): Promise<AvailabilityRow[]> {
  const out: AvailabilityRow[] = [];
  for (let i = 0; i < titleIds.length; i += TITLE_CHUNK) {
    const chunk = titleIds.slice(i, i + TITLE_CHUNK);
    const rows = await prisma.$queryRaw<AvailabilityRow[]>(Prisma.sql`
    SELECT c.title_id::text AS title_id,
           count(*)::int AS copies_total,
           count(*) FILTER (
             WHERE ${AVAILABLE_COPY}
           )::int AS copies_available
    FROM public.library_copies c
    JOIN public.library_titles t
      ON t.id = c.title_id
     AND t.tenant_id = c.tenant_id
     AND t.organization_id = c.organization_id
    WHERE c.tenant_id = ${tenantId}::uuid
      AND c.retired_at IS NULL
      AND c.title_id IN (${Prisma.join(chunk.map((id) => Prisma.sql`${id}::uuid`))})
    GROUP BY c.title_id
  `);
    out.push(...rows);
  }
  return out;
}

/**
 * Adds `copies_total` and `copies_available` to each title. The title ids come
 * from an already tenant- and school-scoped page (at most 100), and the copy
 * read repeats the tenant predicate and the title's own school.
 */
export async function withDerivedAvailability<
  T extends { id: string; organization_id: string },
>(
  prisma: PrismaService,
  tenantId: string,
  titles: T[],
): Promise<Array<T & LibraryTitleAvailability>> {
  if (titles.length === 0) return [];
  const rows = await readAvailabilityByTitle(
    prisma,
    tenantId,
    titles.map((t) => t.id),
  );
  const byTitle = new Map(rows.map((r) => [r.title_id, r]));
  return titles.map((title) => {
    const hit = byTitle.get(title.id);
    return {
      ...title,
      ...(hit
        ? {
            copies_total: hit.copies_total,
            copies_available: hit.copies_available,
          }
        : NO_COPIES),
    };
  });
}

type CounterColumns = { total_copies?: unknown; available_copies?: unknown };

/**
 * FR-008: a legacy `library_books` row reports the availability of the
 * catalogue title it is linked to (`title_id`), derived from copies. The stale
 * `total_copies`/`available_copies` counter columns are dropped from the
 * response; a book with no linked title has no registered copy (0 of 0).
 */
export async function withBookDerivedAvailability<
  T extends CounterColumns & { title_id?: string | null },
>(
  prisma: PrismaService,
  tenantId: string,
  books: T[],
): Promise<Array<Omit<T, keyof CounterColumns> & LibraryTitleAvailability>> {
  const titleIds = [
    ...new Set(
      books.map((b) => b.title_id).filter((id): id is string => !!id),
    ),
  ];
  const rows = titleIds.length
    ? await readAvailabilityByTitle(prisma, tenantId, titleIds)
    : [];
  const byTitle = new Map(rows.map((r) => [r.title_id, r]));
  return books.map((book) => {
    const { total_copies, available_copies, ...rest } = book;
    void total_copies;
    void available_copies;
    const hit = book.title_id ? byTitle.get(book.title_id) : undefined;
    return {
      ...rest,
      copies_total: hit?.copies_total ?? 0,
      copies_available: hit?.copies_available ?? 0,
    };
  });
}

/**
 * FR-008: school-scoped copy totals for the dashboard. `organizationIds` null
 * means the actor is tenant-wide; an empty list reads nothing.
 */
export async function readScopedCopyAvailability(
  prisma: PrismaService,
  tenantId: string,
  organizationIds: readonly string[] | null,
): Promise<LibraryTitleAvailability> {
  if (organizationIds && organizationIds.length === 0) return NO_COPIES;
  const schoolPredicate = organizationIds
    ? Prisma.sql`AND c.organization_id IN (${Prisma.join(
        organizationIds.map((id) => Prisma.sql`${id}::uuid`),
      )})`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<LibraryTitleAvailability[]>(Prisma.sql`
    SELECT count(*)::int AS copies_total,
           count(*) FILTER (WHERE ${AVAILABLE_COPY})::int AS copies_available
    FROM public.library_copies c
    WHERE c.tenant_id = ${tenantId}::uuid
      AND c.retired_at IS NULL
      ${schoolPredicate}
  `);
  return rows[0] ?? NO_COPIES;
}
