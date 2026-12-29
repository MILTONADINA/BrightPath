import { PrismaService } from '../prisma/prisma.service';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

export const MAX_SESSION_PAGE_SIZE = 100;

export interface SessionPageQuery {
  cursor?: string;
  limit?: number;
}

export interface SessionPage<T> {
  items: T[];
  pageInfo: { hasMore: boolean; nextCursor: string | null };
}

const emptyPage = (): SessionPage<never> => ({
  items: [],
  pageInfo: { hasMore: false, nextCursor: null },
});

/** Tenant-preserving keyset page; session_token is never selected. */
export async function fetchActiveSessionPage(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  query: SessionPageQuery = {},
) {
  if (!tenantId) return emptyPage();
  const target = await prisma.profiles.findFirst({
    where: { id: userId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!target) return emptyPage();

  const limit = Math.min(
    Math.max(query.limit ?? MAX_SESSION_PAGE_SIZE, 1),
    MAX_SESSION_PAGE_SIZE,
  );
  const rows = await prisma.user_sessions.findMany({
    where: {
      user_id: userId,
      tenant_id: tenantId,
      is_active: true,
      ended_at: null,
    },
    orderBy: [{ last_active_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...callerCursorArgs(query.cursor, ['ended_at']),
    select: {
      id: true,
      user_id: true,
      tenant_id: true,
      ip_address: true,
      user_agent: true,
      device_info: true,
      started_at: true,
      last_active_at: true,
      expires_at: true,
      ended_at: true,
      is_active: true,
    },
  });
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  return {
    items,
    pageInfo: {
      hasMore,
      nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null,
    },
  };
}
