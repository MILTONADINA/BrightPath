import type { PrismaService } from '../prisma/prisma.service';

/** Manifest projection: never the raw bytes or signatures. */
export const MANIFEST_VIEW_SELECT = {
  id: true,
  environment: true,
  sequence: true,
  manifest_digest: true,
  predecessor_digest: true,
  cohort_key: true,
  profile_key: true,
  profile_version: true,
  state: true,
  request_digest: true,
  created_at: true,
  state_changed_at: true,
} as const;

const { request_digest: _omit, ...MANIFEST_LIST_FIELDS } = MANIFEST_VIEW_SELECT;
void _omit;
/** List projection: the view without the request digest. */
export const MANIFEST_LIST_SELECT = MANIFEST_LIST_FIELDS;

export const CONTROL_PAGE_DEFAULT = 25;
export const CONTROL_PAGE_MAX = 100;

export interface ControlPageQuery {
  cursor?: string;
  limit?: number;
}

function pageSize(limit: number | undefined): number {
  return Math.min(Math.max(limit ?? CONTROL_PAGE_DEFAULT, 1), CONTROL_PAGE_MAX);
}

/**
 * Control-plane reads (feature 08 FR-009): platform scope only, keyset pages of
 * at most 100, newest first. The runtime environment predicate is server-derived.
 */
export async function listManifests(
  prisma: PrismaService,
  environment: string,
  query: ControlPageQuery,
) {
  const take = pageSize(query.limit);
  const rows = await prisma.release_manifests.findMany({
    where: { environment },
    select: MANIFEST_LIST_SELECT,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: take + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });
  const items = rows.slice(0, take);
  return {
    items,
    next_cursor: rows.length > take ? items[items.length - 1].id : null,
  };
}

export async function listCohortMembers(
  prisma: PrismaService,
  query: ControlPageQuery,
) {
  const take = pageSize(query.limit);
  const rows = await prisma.cohort_members.findMany({
    select: {
      id: true,
      cohort_key: true,
      tenant_id: true,
      status: true,
      created_at: true,
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: take + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });
  const items = rows.slice(0, take);
  return {
    items,
    next_cursor: rows.length > take ? items[items.length - 1].id : null,
  };
}
