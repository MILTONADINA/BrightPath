import { Prisma } from '@prisma/client';
import {
  createdAtCursorFilter,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';

export async function listPlatformTenantsPage(
  prisma: PrismaService,
  limit = 100,
  search?: string,
  after?: string,
) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100);
  const baseWhere: Prisma.tenantsWhereInput = search
    ? { name: { contains: search, mode: 'insensitive' } }
    : {};
  const cursor = decodeCreatedAtCursor(after);
  const cursorFilter = createdAtCursorFilter(cursor, 'asc');
  const where: Prisma.tenantsWhereInput = cursor
    ? { AND: [baseWhere, cursorFilter] }
    : baseWhere;
  const [rows, total] = await Promise.all([
    prisma.tenants.findMany({
      where,
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        domain: true,
        status: true,
        subscription_tier: true,
        created_at: true,
        features: true,
        settings: true,
      },
      take: safeLimit + 1,
    }),
    prisma.tenants.count({ where: baseWhere }),
  ]);
  return toCursorPage(rows, safeLimit, total);
}
