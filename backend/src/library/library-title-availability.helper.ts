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
  const rows = await prisma.$queryRaw<AvailabilityRow[]>(Prisma.sql`
    SELECT c.title_id::text AS title_id,
           count(*)::int AS copies_total,
           count(*) FILTER (
             WHERE c.status = 'available'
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
               )
           )::int AS copies_available
    FROM public.library_copies c
    JOIN public.library_titles t
      ON t.id = c.title_id
     AND t.tenant_id = c.tenant_id
     AND t.organization_id = c.organization_id
    WHERE c.tenant_id = ${tenantId}::uuid
      AND c.retired_at IS NULL
      AND c.title_id IN (${Prisma.join(titles.map((t) => Prisma.sql`${t.id}::uuid`))})
    GROUP BY c.title_id
  `);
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
