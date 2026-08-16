import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { fetchStudentNames, SessionRow, toSessionResponse } from './counseling.helpers';

type SessionOrder = Prisma.counseling_sessionsOrderByWithRelationInput[];

/** Tenant-bound, deterministic keyset page used by all counseling lists. */
export async function counselingSessionPage(
  prisma: PrismaService,
  tenantId: string,
  where: Prisma.counseling_sessionsWhereInput,
  orderBy: SessionOrder,
  page: { cursor?: string; limit?: number },
) {
  const limit = page.limit ?? 100;
  if (page.cursor) {
    const anchor = await prisma.counseling_sessions.findFirst({
      where: { ...where, id: page.cursor },
      select: { id: true },
    });
    if (!anchor) throw new BadRequestException('Invalid counseling cursor');
  }

  const [total, fetched] = await Promise.all([
    prisma.counseling_sessions.count({ where }),
    prisma.counseling_sessions.findMany({
      where,
      orderBy,
      take: limit + 1,
      ...(page.cursor ? { cursor: { id: page.cursor }, skip: 1 } : {}),
    }),
  ]);
  const hasMore = fetched.length > limit;
  const rows = (hasMore ? fetched.slice(0, limit) : fetched) as SessionRow[];
  const names = await fetchStudentNames(
    prisma,
    tenantId,
    rows.map(({ student_id }) => student_id),
  );
  const data = rows.map((row) =>
    toSessionResponse(row, names.get(row.student_id) ?? null),
  );
  return {
    data,
    meta: {
      total,
      limit,
      hasMore,
      nextCursor: hasMore ? (rows.at(-1)?.id ?? null) : null,
    },
  };
}
