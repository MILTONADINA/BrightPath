import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  deriveTitleAvailability,
  type LibraryCustodyState,
} from '../common/graph-library-policy-helper';
import {
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
  LibraryClient,
} from './library-core.helper';

// ---------------------------------------------------------------------------
// Availability: derived by counting, never stored.
// ---------------------------------------------------------------------------

/** Page and stop sizes of the lapsed-hold scan (see `lapsedHoldsByTitle`). */
const LAPSED_HOLD_PAGE = 500;
const LAPSED_HOLD_SCAN_CAP = 5_000;

/**
 * How many RESERVED copies of each title hold only a reservation whose time has
 * passed. Expiry releases capacity (FR-019) but the release is a write that the
 * sweep, or the next claim on that copy, performs; until then the copy is free for
 * lending, so the catalogue must not show it as reserved. This is a read: it
 * writes nothing. The scan is bounded by the page's live holds and stops at a cap,
 * beyond which the remainder stays RESERVED (it is never shown as available wrongly).
 */
function lapsedHoldsByTitle(
  client: LibraryClient,
  tenantId: string,
  scopeWhere: Prisma.library_copiesWhereInput,
  titleIds: readonly string[],
  now: Date,
): Promise<Map<string, number>> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const lapsed = new Map<string, number>();
    let after: string | undefined;
    for (let scanned = 0; scanned < LAPSED_HOLD_SCAN_CAP;) {
      const copies = await client.library_copies.findMany({
        where: {
          tenant_id: tenantId,
          ...scopeWhere,
          title_id: { in: [...titleIds] },
          custody_state: 'RESERVED',
        },
        select: { id: true, title_id: true },
        orderBy: { id: 'asc' },
        take: LAPSED_HOLD_PAGE,
        ...(after ? { cursor: { id: after }, skip: 1 } : {}),
      });
      if (copies.length === 0) break;
      const expired = await client.library_reservations.findMany({
        where: {
          tenant_id: tenantId,
          ...(scopeWhere as Prisma.library_reservationsWhereInput),
          target_kind: 'COPY',
          status: 'active',
          expiry_date: { lte: now },
          target_id: { in: copies.map((copy) => copy.id) },
        },
        select: { target_id: true },
        take: copies.length,
      });
      const lapsedCopies = new Set(expired.map((row) => row.target_id));
      for (const copy of copies) {
        if (lapsedCopies.has(copy.id)) {
          lapsed.set(copy.title_id, (lapsed.get(copy.title_id) ?? 0) + 1);
        }
      }
      scanned += copies.length;
      if (copies.length < LAPSED_HOLD_PAGE) break;
      after = copies[copies.length - 1].id;
    }
    return lapsed;
  });
}

export function readTitleAvailability(
  client: LibraryClient,
  tenantId: string,
  scopeWhere: Prisma.library_copiesWhereInput,
  titleIds: readonly string[],
  now: Date = new Date(),
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const result = new Map<
      string,
      ReturnType<typeof deriveTitleAvailability>
    >();
    if (titleIds.length === 0) return result;
    const groups = await client.library_copies.groupBy({
      by: ['title_id', 'custody_state'],
      where: {
        tenant_id: tenantId,
        ...scopeWhere,
        title_id: { in: [...titleIds] },
      },
      _count: { _all: true },
    });
    const counts = new Map<
      string,
      Partial<Record<LibraryCustodyState, number>>
    >();
    for (const group of groups) {
      const forTitle = counts.get(group.title_id) ?? {};
      forTitle[group.custody_state as LibraryCustodyState] = group._count._all;
      counts.set(group.title_id, forTitle);
    }
    const lapsed = counts.size
      ? await lapsedHoldsByTitle(client, tenantId, scopeWhere, titleIds, now)
      : new Map<string, number>();
    for (const titleId of titleIds) {
      result.set(
        titleId,
        deriveTitleAvailability(
          counts.get(titleId) ?? {},
          lapsed.get(titleId) ?? 0,
        ),
      );
    }
    return result;
  });
}

// ---------------------------------------------------------------------------
// Views: explicit projections, no internal columns (intent ids, actor ids).
// ---------------------------------------------------------------------------

const iso = (value: Date | null): string | null =>
  value === null ? null : value.toISOString();

export function viewLibraryTitle(row: {
  id: string;
  organization_id: string;
  title: string;
  author: string | null;
  isbn: string | null;
  publisher: string | null;
  publication_year: number | null;
  edition: string | null;
  category: string;
  subject: string | null;
  language: string;
  version: number;
  created_at: Date;
  updated_at: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    title: row.title,
    author: row.author,
    isbn: row.isbn,
    publisher: row.publisher,
    publication_year: row.publication_year,
    edition: row.edition,
    category: row.category,
    subject: row.subject,
    language: row.language,
    version: row.version,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

export function viewLibraryCopy(row: {
  id: string;
  organization_id: string;
  title_id: string;
  copy_identifier: string;
  condition: string;
  shelf_location: string | null;
  custody_state: string;
  version: number;
  retired_at: Date | null;
  created_at: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    title_id: row.title_id,
    copy_identifier: row.copy_identifier,
    condition: row.condition,
    shelf_location: row.shelf_location,
    custody_state: row.custody_state,
    version: row.version,
    retired_at: iso(row.retired_at),
    created_at: row.created_at.toISOString(),
  };
}

export function viewLibraryLicence(row: {
  id: string;
  organization_id: string;
  title_id: string;
  entitlement_ref: string;
  concurrency_limit: number;
  expires_at: Date;
  version: number;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    title_id: row.title_id,
    entitlement_ref: row.entitlement_ref,
    concurrency_limit: row.concurrency_limit,
    expires_at: row.expires_at.toISOString(),
    version: row.version,
  };
}
