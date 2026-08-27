import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveStoreActorContext,
  storeReadScopeSql,
} from './assets-stores-scope.helper';

export async function listScopedStoreItems(
  prisma: PrismaService,
  userId: string,
  search?: string,
  limit = 50,
  page = 1,
) {
  const { tenantId, scope } = await resolveStoreActorContext(prisma, userId);
  const take = Math.min(Math.max(limit, 1), 100);
  const currentPage = Math.max(page, 1);
  const offset = (currentPage - 1) * take;
  // Escape LIKE metacharacters so user text is matched literally.
  const term = search ? `%${search.replace(/[\\%_]/g, '\\$&')}%` : null;
  const predicate = Prisma.sql`
    tenant_id = ${tenantId}::uuid ${storeReadScopeSql(scope)} AND is_active = true
      AND (${term}::text IS NULL
           OR name ILIKE ${term}::text ESCAPE '\\'
           OR sku ILIKE ${term}::text ESCAPE '\\')
  `;
  const [items, totals] = await Promise.all([
    prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      SELECT * FROM public.store_items
      WHERE ${predicate}
      ORDER BY name ASC, id ASC
      LIMIT ${take} OFFSET ${offset}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT count(*) AS total FROM public.store_items WHERE ${predicate}
    `),
  ]);
  const total = Number(totals[0]?.total ?? 0); // justified: dimensionless PostgreSQL count(*) used as pagination metadata, never asset value or money.
  return {
    items,
    meta: {
      page: currentPage,
      limit: take,
      total,
      hasMore: currentPage * take < total,
    },
  };
}
